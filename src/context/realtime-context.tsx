import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@clerk/expo';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useLanguage } from '@/context/language-context';
import { API_BASE_URL, getAuthToken } from '@/services/api';
import { realtimeApi } from '@/services/backend';
import {
  computeReconnectDelayMs,
  formatRealtimeBannerText,
  parseSseChunk,
  type RealtimeServerEvent,
} from '@/services/realtime-core';

type RealtimeConnectionMode = 'sse' | 'polling' | 'idle';

interface RealtimeContextValue {
  connectionMode: RealtimeConnectionMode;
  isConnected: boolean;
  unreadNotificationsCount: number | null;
  pendingApprovalsCount: number | null;
  realtimeVersion: number;
  lastEvent: RealtimeServerEvent | null;
  dismissBanner: () => void;
}

const RealtimeContext = createContext<RealtimeContextValue | undefined>(
  undefined,
);

const FOREGROUND_POLL_MS = 12000;
const BANNER_TIMEOUT_MS = 5000;
const MAX_SEEN_EVENT_IDS = 150;

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const { lang } = useLanguage();
  const router = useRouter();

  const [connectionMode, setConnectionMode] =
    useState<RealtimeConnectionMode>('idle');
  const [isConnected, setIsConnected] = useState(false);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState<
    number | null
  >(null);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState<
    number | null
  >(null);
  const [realtimeVersion, setRealtimeVersion] = useState(0);
  const [lastEvent, setLastEvent] = useState<RealtimeServerEvent | null>(null);
  const [bannerEvent, setBannerEvent] = useState<RealtimeServerEvent | null>(
    null,
  );

  const activeUserRef = useRef<string | null>(null);
  const cursorRef = useRef<string | undefined>(undefined);
  const seenEventIdsRef = useRef<Set<string>>(new Set());
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissBanner = useCallback(() => {
    if (bannerTimerRef.current) {
      clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
    setBannerEvent(null);
  }, []);

  const recordAndDispatchEvent = useCallback((event: RealtimeServerEvent) => {
    const seen = seenEventIdsRef.current;
    if (seen.has(event.id)) {
      return;
    }
    seen.add(event.id);
    if (seen.size > MAX_SEEN_EVENT_IDS) {
      const oldest = seen.values().next().value;
      if (oldest) {
        seen.delete(oldest);
      }
    }

    setLastEvent(event);

    if (event.type === 'CONNECTED' || event.type === 'HEARTBEAT') {
      return;
    }

    setRealtimeVersion((prev) => prev + 1);

    if (event.type === 'NOTIFICATION_CREATED') {
      setUnreadNotificationsCount((prev) => (prev ?? 0) + 1);
      setBannerEvent(event);
      if (bannerTimerRef.current) {
        clearTimeout(bannerTimerRef.current);
      }
      bannerTimerRef.current = setTimeout(() => {
        setBannerEvent(null);
        bannerTimerRef.current = null;
      }, BANNER_TIMEOUT_MS);
    }
  }, []);

  const pollDelta = useCallback(async () => {
    const uid = activeUserRef.current;
    if (!uid) return;

    try {
      const res = await realtimeApi.getEvents(cursorRef.current);
      if (activeUserRef.current !== uid) return;

      cursorRef.current = res.serverTime;
      setIsConnected(true);
      setUnreadNotificationsCount(res.unreadNotificationsCount);
      setPendingApprovalsCount(res.pendingApprovalsCount);

      for (const ev of res.events) {
        recordAndDispatchEvent(ev);
      }
    } catch {
      if (activeUserRef.current === uid) {
        setIsConnected(false);
      }
    }
  }, [recordAndDispatchEvent]);

  // Reset state cleanly on sign-out or account switch
  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn || !userId) {
      activeUserRef.current = null;
      cursorRef.current = undefined;
      seenEventIdsRef.current.clear();
      setConnectionMode('idle');
      setIsConnected(false);
      setUnreadNotificationsCount(null);
      setPendingApprovalsCount(null);
      setLastEvent(null);
      dismissBanner();
      return;
    }

    activeUserRef.current = userId;
    cursorRef.current = new Date().toISOString();
  }, [dismissBanner, isLoaded, isSignedIn, userId]);

  // Web SSE stream (with automatic delta polling fallback) OR native foreground polling
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !userId) return;

    let cancelled = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let startupTimer: ReturnType<typeof setTimeout> | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let activeController: AbortController | null = null;
    let appStateCurrent: string | null | undefined = AppState.currentState;
    let attempt = 0;

    const startPolling = () => {
      if (cancelled || pollTimer) return;
      setConnectionMode('polling');
      pollTimer = setInterval(() => {
        if (cancelled) return;
        if (Platform.OS !== 'web' && appStateCurrent !== 'active') return;
        void pollDelta();
      }, FOREGROUND_POLL_MS);
    };

    const connectWebSse = async () => {
      if (cancelled || activeUserRef.current !== userId) return;
      const token = await getAuthToken();
      if (cancelled || !token) {
        reconnectTimer = setTimeout(
          () => void connectWebSse(),
          computeReconnectDelayMs(attempt++),
        );
        return;
      }

      const controller = new AbortController();
      activeController = controller;

      try {
        const response = await fetch(`${API_BASE_URL}/api/v1/realtime/stream`, {
          method: 'GET',
          headers: {
            Accept: 'text/event-stream',
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });

        const reader = response.body?.getReader?.();
        const DecoderCtor =
          typeof globalThis !== 'undefined' ? globalThis.TextDecoder : undefined;

        if (!response.ok || !reader || !DecoderCtor) {
          if (!response.ok) {
            throw new Error(`SSE status ${response.status}`);
          }
          startPolling();
          return;
        }

        const decoder = new DecoderCtor('utf-8');
        let sseBuffer = '';
        attempt = 0;
        setConnectionMode('sse');
        setIsConnected(true);

        while (!cancelled) {
          const { done, value } = await reader.read();
          if (done) break;
          sseBuffer += decoder.decode(value, { stream: true });
          const parsed = parseSseChunk(sseBuffer);
          sseBuffer = parsed.remainder;

          for (const ev of parsed.events) {
            if (cancelled) break;
            if (ev.type === 'NOTIFICATION_CREATED' || ev.type === 'EXPENSE_CHANGED') {
              void pollDelta();
            }
            recordAndDispatchEvent(ev);
          }
        }

        if (!cancelled) {
          setIsConnected(false);
          reconnectTimer = setTimeout(
            () => void connectWebSse(),
            computeReconnectDelayMs(attempt++),
          );
        }
      } catch {
        if (!cancelled) {
          setIsConnected(false);
          reconnectTimer = setTimeout(
            () => void connectWebSse(),
            computeReconnectDelayMs(attempt++),
          );
        }
      }
    };

    startupTimer = setTimeout(() => {
      if (cancelled) return;
      void pollDelta();
      if (Platform.OS === 'web') {
        void connectWebSse();
      } else {
        startPolling();
      }
    }, 900);

    const appSub = AppState.addEventListener('change', (nextState) => {
      const movedActive =
        appStateCurrent !== 'active' && nextState === 'active';
      appStateCurrent = nextState;
      if (movedActive && !cancelled) {
        void pollDelta();
      }
    });

    return () => {
      cancelled = true;
      appSub.remove();
      if (startupTimer) clearTimeout(startupTimer);
      if (pollTimer) clearInterval(pollTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (activeController) activeController.abort();
    };
  }, [isLoaded, isSignedIn, userId, pollDelta, recordAndDispatchEvent]);

  const bannerCopy = bannerEvent
    ? formatRealtimeBannerText(bannerEvent, lang)
    : null;

  const value = useMemo<RealtimeContextValue>(
    () => ({
      connectionMode,
      isConnected,
      unreadNotificationsCount,
      pendingApprovalsCount,
      realtimeVersion,
      lastEvent,
      dismissBanner,
    }),
    [
      connectionMode,
      isConnected,
      unreadNotificationsCount,
      pendingApprovalsCount,
      realtimeVersion,
      lastEvent,
      dismissBanner,
    ],
  );

  return (
    <RealtimeContext.Provider value={value}>
      <View style={styles.rootWrap}>
        {children}

        {bannerCopy && (
          <View style={styles.bannerHost} pointerEvents="box-none">
            <Pressable
              style={[styles.liveBanner, Shadows.lg]}
              onPress={() => {
                dismissBanner();
                router.push('/(main)/notifications' as any);
              }}
              accessibilityRole="button"
              accessibilityLabel={bannerCopy.title}
            >
              <View style={styles.liveDot} />
              <View style={styles.bannerBody}>
                <Text style={styles.bannerTitle} numberOfLines={1}>
                  {bannerCopy.title}
                </Text>
                <Text style={styles.bannerMsg} numberOfLines={2}>
                  {bannerCopy.message}
                </Text>
              </View>
              <Pressable
                style={styles.dismissBtn}
                onPress={(e) => {
                  e.stopPropagation?.();
                  dismissBanner();
                }}
              >
                <Text style={styles.dismissText}>
                  {lang === 'fr' ? 'OK' : 'OK'}
                </Text>
              </Pressable>
            </Pressable>
          </View>
        )}
      </View>
    </RealtimeContext.Provider>
  );
}

export function useRealtime(): RealtimeContextValue {
  const ctx = useContext(RealtimeContext);
  if (!ctx) {
    throw new Error('useRealtime must be used within a RealtimeProvider');
  }
  return ctx;
}

const styles = StyleSheet.create({
  rootWrap: {
    flex: 1,
  },
  bannerHost: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 52 : 16,
    left: Spacing.md,
    right: Spacing.md,
    zIndex: 999,
    alignItems: 'center',
  },
  liveBanner: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: Colors.INVERSE_SURFACE,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.SECONDARY_CONTAINER,
  },
  bannerBody: {
    flex: 1,
    gap: 2,
  },
  bannerTitle: {
    ...Typography.labelMd,
    color: Colors.INVERSE_ON_SURFACE,
    fontWeight: '700',
  },
  bannerMsg: {
    ...Typography.bodySm,
    color: Colors.INVERSE_ON_SURFACE,
    opacity: 0.9,
  },
  dismissBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  dismissText: {
    ...Typography.labelSm,
    color: Colors.INVERSE_ON_SURFACE,
    fontWeight: '700',
  },
});
