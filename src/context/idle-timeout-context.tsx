import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from 'react';
import { AppState, AppStateStatus, Platform, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useAuth } from '@clerk/expo';
import { setApiActivityListener } from '@/services/api';
import {
  IDLE_TIMEOUT_MS,
  isSessionIdleExpired,
} from '@/services/idle-timeout-core';
import { validateInternalRedirect } from '@/utils/security-validation';

interface IdleTimeoutContextValue {
  recordActivity: () => void;
}

const IdleTimeoutContext = createContext<IdleTimeoutContextValue>({
  recordActivity: () => undefined,
});

const IDLE_CHECK_INTERVAL_MS = 30_000;

export function IdleTimeoutProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isLoaded, isSignedIn, signOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const lastActivityRef = useRef<number>(Date.now());
  const signingOutRef = useRef<boolean>(false);

  const recordActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
  }, []);

  const checkIdleExpiry = useCallback(async () => {
    if (!isLoaded || !isSignedIn || signingOutRef.current) {
      return;
    }

    if (!isSessionIdleExpired(lastActivityRef.current, Date.now(), IDLE_TIMEOUT_MS)) {
      return;
    }

    signingOutRef.current = true;
    try {
      await signOut();
    } catch {
      // Ignore signOut transport errors while clearing local session state
    } finally {
      lastActivityRef.current = Date.now();
      router.replace(validateInternalRedirect('/(auth)/sign-in') as any);
      signingOutRef.current = false;
    }
  }, [isLoaded, isSignedIn, router, signOut]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) {
      signingOutRef.current = false;
      setApiActivityListener(null);
      return;
    }

    lastActivityRef.current = Date.now();
    setApiActivityListener(recordActivity);

    const intervalId = setInterval(() => {
      void checkIdleExpiry();
    }, IDLE_CHECK_INTERVAL_MS);

    const appStateSub = AppState.addEventListener(
      'change',
      (nextState: AppStateStatus) => {
        if (nextState === 'active') {
          void checkIdleExpiry();
        }
      },
    );

    let removeWebListeners: (() => void) | undefined;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const onWebActivity = () => recordActivity();
      window.addEventListener('pointerdown', onWebActivity, { passive: true });
      window.addEventListener('keydown', onWebActivity, { passive: true });
      removeWebListeners = () => {
        window.removeEventListener('pointerdown', onWebActivity);
        window.removeEventListener('keydown', onWebActivity);
      };
    }

    return () => {
      clearInterval(intervalId);
      appStateSub.remove();
      removeWebListeners?.();
      setApiActivityListener(null);
    };
  }, [checkIdleExpiry, isLoaded, isSignedIn, recordActivity]);

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      recordActivity();
    }
  }, [isLoaded, isSignedIn, pathname, recordActivity]);

  return (
    <IdleTimeoutContext.Provider value={{ recordActivity }}>
      <View style={{ flex: 1 }} onTouchStart={recordActivity}>
        {children}
      </View>
    </IdleTimeoutContext.Provider>
  );
}

export function useIdleTimeout(): IdleTimeoutContextValue {
  return useContext(IdleTimeoutContext);
}
