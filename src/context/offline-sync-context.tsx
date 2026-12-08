import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Platform } from 'react-native';
import { useAuth } from '@clerk/expo';

import {
  checkBackendReachable,
  type EnqueueOperationInput,
  offlineQueue,
  type QueuedOperation,
  type ReplayResult,
} from '@/services/offline-queue';

interface OfflineSyncContextValue {
  operations: QueuedOperation[];
  pendingCount: number;
  failedCount: number;
  totalQueuedCount: number;
  isSyncing: boolean;
  isOnline: boolean;
  lastSyncedAt: string | null;
  syncVersion: number;
  enqueueOperation: (input: EnqueueOperationInput) => Promise<QueuedOperation | null>;
  syncNow: (options?: { includeFailed?: boolean }) => Promise<ReplayResult | null>;
  retryOperation: (operationId: string) => Promise<ReplayResult | null>;
  discardOperation: (operationId: string) => Promise<void>;
  clearFailed: () => Promise<void>;
  markOffline: () => void;
  markOnline: () => void;
}

const OfflineSyncContext = createContext<OfflineSyncContextValue | undefined>(
  undefined,
);

const RECONNECT_POLL_INTERVAL_MS = 20000;

export function OfflineSyncProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isLoaded, isSignedIn, userId } = useAuth();

  const [operations, setOperations] = useState<QueuedOperation[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncVersion, setSyncVersion] = useState(0);

  const activeUserRef = useRef<string | null>(null);
  const pendingCountRef = useRef(0);
  const isOnlineRef = useRef(true);

  const pendingCount = useMemo(
    () =>
      operations.filter(
        (op) => op.status === 'PENDING' || op.status === 'SYNCING',
      ).length,
    [operations],
  );

  const failedCount = useMemo(
    () => operations.filter((op) => op.status === 'FAILED').length,
    [operations],
  );

  const totalQueuedCount = operations.length;

  useEffect(() => {
    pendingCountRef.current = pendingCount;
  }, [pendingCount]);

  useEffect(() => {
    isOnlineRef.current = isOnline;
  }, [isOnline]);

  const markOffline = useCallback(() => {
    setIsOnline(false);
  }, []);

  const markOnline = useCallback(() => {
    setIsOnline(true);
  }, []);

  const syncNow = useCallback(
    async (options?: { includeFailed?: boolean }): Promise<ReplayResult | null> => {
      const uid = activeUserRef.current;
      if (!uid) return null;

      setIsSyncing(true);
      try {
        const result = await offlineQueue.replay(uid, options);
        if (activeUserRef.current !== uid) {
          return result;
        }

        setOperations(result.queue);

        if (result.offlineAborted) {
          setIsOnline(false);
        } else if (
          !result.authRequired &&
          (result.syncedCount > 0 || result.failedCount > 0 || result.syncedAt)
        ) {
          setIsOnline(true);
        }

        if (result.syncedAt) {
          setLastSyncedAt(result.syncedAt);
        }

        if (result.syncedCount > 0) {
          setSyncVersion((prev) => prev + 1);
        }

        return result;
      } finally {
        if (activeUserRef.current === uid) {
          setIsSyncing(false);
        }
      }
    },
    [],
  );

  const enqueueOperation = useCallback(
    async (input: EnqueueOperationInput): Promise<QueuedOperation | null> => {
      const uid = activeUserRef.current;
      if (!uid) return null;

      const { operation, queue } = await offlineQueue.enqueue(uid, input);
      if (activeUserRef.current === uid) {
        setOperations(queue);
        setIsOnline(false);
      }
      return operation;
    },
    [],
  );

  const retryOperation = useCallback(
    async (operationId: string): Promise<ReplayResult | null> => {
      const uid = activeUserRef.current;
      if (!uid) return null;

      const updated = await offlineQueue.retryOperation(uid, operationId);
      if (activeUserRef.current === uid) {
        setOperations(updated);
      }
      return syncNow();
    },
    [syncNow],
  );

  const discardOperation = useCallback(async (operationId: string) => {
    const uid = activeUserRef.current;
    if (!uid) return;

    const updated = await offlineQueue.remove(uid, operationId);
    if (activeUserRef.current === uid) {
      setOperations(updated);
    }
  }, []);

  const clearFailed = useCallback(async () => {
    const uid = activeUserRef.current;
    if (!uid) return;

    const updated = await offlineQueue.clearFailed(uid);
    if (activeUserRef.current === uid) {
      setOperations(updated);
    }
  }, []);

  // Load user-scoped queue on auth ready and replay pending items if reachable
  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn || !userId) {
      activeUserRef.current = null;
      setOperations([]);
      setIsSyncing(false);
      setLastSyncedAt(null);
      return;
    }

    activeUserRef.current = userId;
    let cancelled = false;
    let startupTimer: ReturnType<typeof setTimeout> | null = null;

    offlineQueue
      .load(userId)
      .then((loaded) => {
        if (cancelled || activeUserRef.current !== userId) return;
        setOperations(loaded);

        const hasPending = loaded.some(
          (op) => op.status === 'PENDING' || op.status === 'SYNCING',
        );
        if (hasPending) {
          startupTimer = setTimeout(async () => {
            if (cancelled || activeUserRef.current !== userId) return;
            const reachable = await checkBackendReachable();
            if (cancelled || activeUserRef.current !== userId) return;
            setIsOnline(reachable);
            if (reachable) {
              void syncNow();
            }
          }, 1200);
        }
      })
      .catch(() => {
        // Keep empty in-memory queue if storage fails
      });

    return () => {
      cancelled = true;
      if (startupTimer) {
        clearTimeout(startupTimer);
      }
    };
  }, [isLoaded, isSignedIn, userId, syncNow]);

  // Trigger check & replay on foreground activation
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !userId) return;

    let currentState: string | null | undefined = AppState.currentState;
    const subscription = AppState.addEventListener('change', (nextState) => {
      const movedToActive =
        currentState !== 'active' && nextState === 'active';
      currentState = nextState;

      if (!movedToActive) return;
      if (pendingCountRef.current === 0 && isOnlineRef.current) return;

      void checkBackendReachable().then((reachable) => {
        if (activeUserRef.current !== userId) return;
        setIsOnline(reachable);
        if (reachable && pendingCountRef.current > 0) {
          void syncNow();
        }
      });
    });

    return () => {
      subscription.remove();
    };
  }, [isLoaded, isSignedIn, userId, syncNow]);

  // Listen to browser connectivity events on Web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (!isLoaded || !isSignedIn || !userId) return;

    const handleOffline = () => {
      setIsOnline(false);
    };

    const handleOnline = () => {
      setIsOnline(true);
      if (pendingCountRef.current > 0) {
        void syncNow();
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [isLoaded, isSignedIn, userId, syncNow]);

  // Periodic reachability check only while offline or pending operations exist
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !userId) return;
    if (pendingCount === 0 && isOnline) return;

    const interval = setInterval(() => {
      void checkBackendReachable().then((reachable) => {
        if (activeUserRef.current !== userId) return;
        setIsOnline(reachable);
        if (reachable && pendingCountRef.current > 0) {
          void syncNow();
        }
      });
    }, RECONNECT_POLL_INTERVAL_MS);

    return () => {
      clearInterval(interval);
    };
  }, [isLoaded, isSignedIn, userId, pendingCount, isOnline, syncNow]);

  const value = useMemo<OfflineSyncContextValue>(
    () => ({
      operations,
      pendingCount,
      failedCount,
      totalQueuedCount,
      isSyncing,
      isOnline,
      lastSyncedAt,
      syncVersion,
      enqueueOperation,
      syncNow,
      retryOperation,
      discardOperation,
      clearFailed,
      markOffline,
      markOnline,
    }),
    [
      operations,
      pendingCount,
      failedCount,
      totalQueuedCount,
      isSyncing,
      isOnline,
      lastSyncedAt,
      syncVersion,
      enqueueOperation,
      syncNow,
      retryOperation,
      discardOperation,
      clearFailed,
      markOffline,
      markOnline,
    ],
  );

  return (
    <OfflineSyncContext.Provider value={value}>
      {children}
    </OfflineSyncContext.Provider>
  );
}

export function useOfflineSync(): OfflineSyncContextValue {
  const ctx = useContext(OfflineSyncContext);
  if (!ctx) {
    throw new Error('useOfflineSync must be used within an OfflineSyncProvider');
  }
  return ctx;
}
