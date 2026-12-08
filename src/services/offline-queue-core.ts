export type OfflineEntityType = 'EXPENSE' | 'CONTRIBUTION_PAYMENT' | 'SETTLEMENT';

export type QueuedOperationStatus = 'PENDING' | 'SYNCING' | 'FAILED';

export interface PendingReceiptFile {
  uri: string;
  name?: string;
  mimeType?: string;
}

export interface QueuedOperation {
  operationId: string;
  operationType: 'CREATE';
  entityType: OfflineEntityType;
  payload: Record<string, unknown>;
  pendingReceiptFile?: PendingReceiptFile;
  label: string;
  amountMinor: number;
  currency: string;
  createdAt: string;
  attempts: number;
  status: QueuedOperationStatus;
  lastError?: string;
}

export interface EnqueueOperationInput {
  operationId?: string;
  entityType: OfflineEntityType;
  payload: Record<string, unknown>;
  pendingReceiptFile?: PendingReceiptFile;
  label: string;
  amountMinor: number;
  currency: string;
}

export interface QueueStorageAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface SyncReplayTransport {
  uploadReceipt(file: PendingReceiptFile): Promise<{ url: string }>;
  syncBatch(
    operations: Array<{
      operationId: string;
      operationType: 'CREATE' | 'UPDATE' | 'DELETE';
      entityType: OfflineEntityType;
      payload: Record<string, unknown>;
    }>,
  ): Promise<{
    syncedAt: string;
    processedCount: number;
    successCount: number;
    failedCount: number;
    operations: Array<{
      operationId: string;
      status: 'COMPLETED' | 'FAILED';
      entityId?: string;
      error?: string;
      data?: unknown;
    }>;
  }>;
}

export interface ReplayResult {
  syncedCount: number;
  failedCount: number;
  remainingCount: number;
  syncedAt: string | null;
  offlineAborted: boolean;
  authRequired: boolean;
  queue: QueuedOperation[];
}

export function sanitizeStorageScope(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return cleaned.length > 0 ? cleaned : 'anonymous';
}

export function isOfflineNetworkError(err: unknown): boolean {
  if (!err || typeof err !== 'object') {
    return false;
  }

  const candidate = err as { name?: unknown; status?: unknown; message?: unknown };
  if (candidate.name === 'ApiError') {
    return candidate.status === 0 || candidate.status === 408;
  }

  if (err instanceof Error && err.name === 'AbortError') {
    return true;
  }

  if (
    err instanceof TypeError &&
    typeof err.message === 'string' &&
    /network|fetch|offline|internet|connection|timeout/i.test(err.message)
  ) {
    return true;
  }

  return false;
}

export function isAuthError(err: unknown): boolean {
  if (!err || typeof err !== 'object') {
    return false;
  }
  const candidate = err as { name?: unknown; status?: unknown };
  return candidate.name === 'ApiError' && candidate.status === 401;
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message.trim();
  }
  if (
    err &&
    typeof err !== 'object' &&
    String(err).trim().length > 0
  ) {
    return String(err).trim();
  }
  if (err && typeof err === 'object') {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim().length > 0) {
      return msg.trim();
    }
  }
  return fallback;
}

function isValidQueuedOperation(value: unknown): value is QueuedOperation {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  const validEntity =
    item.entityType === 'EXPENSE' ||
    item.entityType === 'CONTRIBUTION_PAYMENT' ||
    item.entityType === 'SETTLEMENT';
  const validStatus =
    item.status === 'PENDING' || item.status === 'SYNCING' || item.status === 'FAILED';
  return (
    typeof item.operationId === 'string' &&
    item.operationId.length > 0 &&
    item.operationType === 'CREATE' &&
    validEntity &&
    !!item.payload &&
    typeof item.payload === 'object' &&
    typeof item.label === 'string' &&
    typeof item.amountMinor === 'number' &&
    typeof item.currency === 'string' &&
    typeof item.createdAt === 'string' &&
    typeof item.attempts === 'number' &&
    validStatus
  );
}

export function createOfflineQueueEngine(deps: {
  storage: QueueStorageAdapter;
  transport: SyncReplayTransport;
}) {
  const { storage, transport } = deps;
  const inFlightByUser = new Map<string, Promise<ReplayResult>>();
  const storageLockByUser = new Map<string, Promise<void>>();

  const queueKey = (userId: string) =>
    `hayo_offline_queue_${sanitizeStorageScope(userId)}`;

  async function withStorageLock<T>(userId: string, task: () => Promise<T>): Promise<T> {
    const scope = sanitizeStorageScope(userId);
    const previous = storageLockByUser.get(scope) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const nextChain = previous.then(() => gate);
    storageLockByUser.set(scope, nextChain);

    await previous;
    try {
      return await task();
    } finally {
      release();
      if (storageLockByUser.get(scope) === nextChain) {
        storageLockByUser.delete(scope);
      }
    }
  }

  async function readRawQueue(userId: string): Promise<QueuedOperation[]> {
    try {
      const raw = await storage.getItem(queueKey(userId));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(isValidQueuedOperation);
    } catch {
      return [];
    }
  }

  async function writeRawQueue(userId: string, queue: QueuedOperation[]): Promise<void> {
    const key = queueKey(userId);
    if (queue.length === 0) {
      await storage.removeItem(key);
      return;
    }
    await storage.setItem(key, JSON.stringify(queue));
  }

  async function load(userId: string): Promise<QueuedOperation[]> {
    return withStorageLock(userId, async () => {
      const parsed = await readRawQueue(userId);
      let repaired = false;
      const normalized = parsed.map((op) => {
        if (op.status === 'SYNCING') {
          repaired = true;
          return { ...op, status: 'PENDING' as const };
        }
        return op;
      });
      if (repaired) {
        await writeRawQueue(userId, normalized);
      }
      return normalized;
    });
  }

  async function enqueue(
    userId: string,
    input: EnqueueOperationInput,
  ): Promise<{ operation: QueuedOperation; queue: QueuedOperation[] }> {
    return withStorageLock(userId, async () => {
      const current = await readRawQueue(userId);
      const rawIdemKey =
        typeof input.payload.idempotencyKey === 'string' &&
        input.payload.idempotencyKey.trim().length > 0
          ? input.payload.idempotencyKey.trim()
          : '';

      const operationId =
        input.operationId && input.operationId.trim().length > 0
          ? input.operationId.trim()
          : rawIdemKey
            ? `sync_${rawIdemKey}`
            : `sync_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      const duplicate = current.find((existing) => {
        if (existing.operationId === operationId) return true;
        if (
          rawIdemKey &&
          typeof existing.payload.idempotencyKey === 'string' &&
          existing.payload.idempotencyKey === rawIdemKey
        ) {
          return true;
        }
        return false;
      });

      if (duplicate) {
        return { operation: duplicate, queue: current };
      }

      const operation: QueuedOperation = {
        operationId,
        operationType: 'CREATE',
        entityType: input.entityType,
        payload: { ...input.payload },
        ...(input.pendingReceiptFile
          ? { pendingReceiptFile: { ...input.pendingReceiptFile } }
          : {}),
        label: input.label,
        amountMinor: input.amountMinor,
        currency: input.currency,
        createdAt: new Date().toISOString(),
        attempts: 0,
        status: 'PENDING',
      };

      const nextQueue = [...current, operation];
      await writeRawQueue(userId, nextQueue);
      return { operation, queue: nextQueue };
    });
  }

  async function remove(userId: string, operationId: string): Promise<QueuedOperation[]> {
    return withStorageLock(userId, async () => {
      const current = await readRawQueue(userId);
      const nextQueue = current.filter((op) => op.operationId !== operationId);
      await writeRawQueue(userId, nextQueue);
      return nextQueue;
    });
  }

  async function retryOperation(
    userId: string,
    operationId: string,
  ): Promise<QueuedOperation[]> {
    return withStorageLock(userId, async () => {
      const current = await readRawQueue(userId);
      const nextQueue = current.map((op) => {
        if (op.operationId === operationId && op.status === 'FAILED') {
          const { lastError: _dropped, ...rest } = op;
          return { ...rest, status: 'PENDING' as const };
        }
        return op;
      });
      await writeRawQueue(userId, nextQueue);
      return nextQueue;
    });
  }

  async function retryAllFailed(userId: string): Promise<QueuedOperation[]> {
    return withStorageLock(userId, async () => {
      const current = await readRawQueue(userId);
      const nextQueue = current.map((op) => {
        if (op.status === 'FAILED') {
          const { lastError: _dropped, ...rest } = op;
          return { ...rest, status: 'PENDING' as const };
        }
        return op;
      });
      await writeRawQueue(userId, nextQueue);
      return nextQueue;
    });
  }

  async function clearFailed(userId: string): Promise<QueuedOperation[]> {
    return withStorageLock(userId, async () => {
      const current = await readRawQueue(userId);
      const nextQueue = current.filter((op) => op.status !== 'FAILED');
      await writeRawQueue(userId, nextQueue);
      return nextQueue;
    });
  }

  async function executeReplay(
    userId: string,
    options?: { includeFailed?: boolean },
  ): Promise<ReplayResult> {
    const includeFailed = options?.includeFailed ?? false;

    const { startedOps, currentQueue } = await withStorageLock(userId, async () => {
      const current = await readRawQueue(userId);
      const selected: QueuedOperation[] = [];
      const updated = current.map((op) => {
        const eligible =
          op.status === 'PENDING' || (includeFailed && op.status === 'FAILED');
        if (!eligible) {
          return op;
        }
        const { lastError: _dropped, ...rest } = op;
        const syncingOp: QueuedOperation = { ...rest, status: 'SYNCING' };
        selected.push(syncingOp);
        return syncingOp;
      });

      if (selected.length > 0) {
        await writeRawQueue(userId, updated);
      }

      return { startedOps: selected, currentQueue: updated };
    });

    if (startedOps.length === 0) {
      return {
        syncedCount: 0,
        failedCount: 0,
        remainingCount: currentQueue.length,
        syncedAt: null,
        offlineAborted: false,
        authRequired: false,
        queue: currentQueue,
      };
    }

    const activeIds = new Set(startedOps.map((op) => op.operationId));
    const orderedStarted = [...startedOps].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt),
    );

    const revertActiveToPending = async (): Promise<QueuedOperation[]> =>
      withStorageLock(userId, async () => {
        const latest = await readRawQueue(userId);
        const reverted = latest.map((op) =>
          activeIds.has(op.operationId) && op.status === 'SYNCING'
            ? { ...op, status: 'PENDING' as const }
            : op,
        );
        await writeRawQueue(userId, reverted);
        return reverted;
      });

    let receiptFailedCount = 0;

    // Phase 1: Upload pending local receipt files prior to submitting /sync batch
    for (const candidate of orderedStarted) {
      if (
        candidate.entityType !== 'EXPENSE' ||
        !candidate.pendingReceiptFile ||
        typeof candidate.payload.receiptUrl === 'string'
      ) {
        continue;
      }

      try {
        const uploaded = await transport.uploadReceipt(candidate.pendingReceiptFile);
        await withStorageLock(userId, async () => {
          const latest = await readRawQueue(userId);
          const updated = latest.map((op) => {
            if (op.operationId !== candidate.operationId) return op;
            const { pendingReceiptFile: _removedFile, ...rest } = op;
            return {
              ...rest,
              payload: {
                ...op.payload,
                receiptUrl: uploaded.url,
              },
            };
          });
          await writeRawQueue(userId, updated);
        });
      } catch (err) {
        if (isOfflineNetworkError(err)) {
          const reverted = await revertActiveToPending();
          return {
            syncedCount: 0,
            failedCount: receiptFailedCount,
            remainingCount: reverted.length,
            syncedAt: null,
            offlineAborted: true,
            authRequired: false,
            queue: reverted,
          };
        }

        if (isAuthError(err)) {
          const reverted = await revertActiveToPending();
          return {
            syncedCount: 0,
            failedCount: receiptFailedCount,
            remainingCount: reverted.length,
            syncedAt: null,
            offlineAborted: false,
            authRequired: true,
            queue: reverted,
          };
        }

        receiptFailedCount += 1;
        const message = extractErrorMessage(
          err,
          'Receipt upload failed before sync.',
        );
        await withStorageLock(userId, async () => {
          const latest = await readRawQueue(userId);
          const updated = latest.map((op) =>
            op.operationId === candidate.operationId
              ? {
                  ...op,
                  status: 'FAILED' as const,
                  attempts: op.attempts + 1,
                  lastError: message,
                }
              : op,
          );
          await writeRawQueue(userId, updated);
        });
      }
    }

    // Phase 2: Submit ready FIFO operations to POST /api/v1/sync
    const readyOps = await withStorageLock(userId, async () => {
      const latest = await readRawQueue(userId);
      return latest
        .filter((op) => activeIds.has(op.operationId) && op.status === 'SYNCING')
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    });

    if (readyOps.length === 0) {
      const latest = await readRawQueue(userId);
      return {
        syncedCount: 0,
        failedCount: receiptFailedCount,
        remainingCount: latest.length,
        syncedAt: null,
        offlineAborted: false,
        authRequired: false,
        queue: latest,
      };
    }

    const readyIds = new Set(readyOps.map((op) => op.operationId));

    try {
      const response = await transport.syncBatch(
        readyOps.map((op) => ({
          operationId: op.operationId,
          operationType: op.operationType,
          entityType: op.entityType,
          payload: op.payload,
        })),
      );

      const resultMap = new Map(
        (response.operations || []).map((r) => [r.operationId, r]),
      );

      let syncedCount = 0;
      let batchFailedCount = 0;

      const nextQueue = await withStorageLock(userId, async () => {
        const latest = await readRawQueue(userId);
        const reconciled: QueuedOperation[] = [];

        for (const op of latest) {
          if (!readyIds.has(op.operationId) || op.status !== 'SYNCING') {
            reconciled.push(op);
            continue;
          }

          const res = resultMap.get(op.operationId);
          if (!res) {
            reconciled.push({ ...op, status: 'PENDING' });
            continue;
          }

          if (res.status === 'COMPLETED') {
            syncedCount += 1;
            continue;
          }

          batchFailedCount += 1;
          reconciled.push({
            ...op,
            status: 'FAILED',
            attempts: op.attempts + 1,
            lastError: res.error || 'Sync replay failed.',
          });
        }

        await writeRawQueue(userId, reconciled);
        return reconciled;
      });

      return {
        syncedCount,
        failedCount: receiptFailedCount + batchFailedCount,
        remainingCount: nextQueue.length,
        syncedAt: response.syncedAt || new Date().toISOString(),
        offlineAborted: false,
        authRequired: false,
        queue: nextQueue,
      };
    } catch (err) {
      if (isOfflineNetworkError(err)) {
        const reverted = await revertActiveToPending();
        return {
          syncedCount: 0,
          failedCount: receiptFailedCount,
          remainingCount: reverted.length,
          syncedAt: null,
          offlineAborted: true,
          authRequired: false,
          queue: reverted,
        };
      }

      if (isAuthError(err)) {
        const reverted = await revertActiveToPending();
        return {
          syncedCount: 0,
          failedCount: receiptFailedCount,
          remainingCount: reverted.length,
          syncedAt: null,
          offlineAborted: false,
          authRequired: true,
          queue: reverted,
        };
      }

      const errorText = extractErrorMessage(err, 'Sync replay failed.');
      const nextQueue = await withStorageLock(userId, async () => {
        const latest = await readRawQueue(userId);
        const failed = latest.map((op) =>
          readyIds.has(op.operationId) && op.status === 'SYNCING'
            ? {
                ...op,
                status: 'FAILED' as const,
                attempts: op.attempts + 1,
                lastError: errorText,
              }
            : op,
        );
        await writeRawQueue(userId, failed);
        return failed;
      });

      return {
        syncedCount: 0,
        failedCount: receiptFailedCount + readyOps.length,
        remainingCount: nextQueue.length,
        syncedAt: null,
        offlineAborted: false,
        authRequired: false,
        queue: nextQueue,
      };
    }
  }

  async function replay(
    userId: string,
    options?: { includeFailed?: boolean },
  ): Promise<ReplayResult> {
    const scope = sanitizeStorageScope(userId);
    const active = inFlightByUser.get(scope);
    if (active) {
      return active;
    }

    const promise = executeReplay(userId, options).finally(() => {
      if (inFlightByUser.get(scope) === promise) {
        inFlightByUser.delete(scope);
      }
    });

    inFlightByUser.set(scope, promise);
    return promise;
  }

  return {
    load,
    enqueue,
    remove,
    retryOperation,
    retryAllFailed,
    clearFailed,
    replay,
  };
}

export function createOfflineCacheHelper(storage: QueueStorageAdapter) {
  const buildKey = (userId: string, cacheKey: string) =>
    `hayo_offline_cache_${sanitizeStorageScope(userId)}_${sanitizeStorageScope(cacheKey)}`;

  return {
    async readCache<T>(userId: string, cacheKey: string): Promise<T | null> {
      try {
        const raw = await storage.getItem(buildKey(userId, cacheKey));
        if (!raw) return null;
        return JSON.parse(raw) as T;
      } catch {
        return null;
      }
    },

    async writeCache<T>(userId: string, cacheKey: string, data: T): Promise<void> {
      try {
        await storage.setItem(buildKey(userId, cacheKey), JSON.stringify(data));
      } catch {
        // Non-fatal cache write failure
      }
    },
  };
}
