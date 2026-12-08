import { healthApi, syncApi, uploadsApi } from './backend';
import {
  createOfflineCacheHelper,
  createOfflineQueueEngine,
  type EnqueueOperationInput,
  isAuthError,
  isOfflineNetworkError,
  type OfflineEntityType,
  type PendingReceiptFile,
  type QueuedOperation,
  type QueuedOperationStatus,
  type ReplayResult,
} from './offline-queue-core';
import { offlineStorage } from './offline-storage';

export type {
  EnqueueOperationInput,
  OfflineEntityType,
  PendingReceiptFile,
  QueuedOperation,
  QueuedOperationStatus,
  ReplayResult,
};

export { isAuthError, isOfflineNetworkError };

export const offlineQueue = createOfflineQueueEngine({
  storage: offlineStorage,
  transport: {
    uploadReceipt: (file) => uploadsApi.uploadReceipt(file),
    syncBatch: (operations) => syncApi.syncBatch(operations),
  },
});

export const offlineCache = createOfflineCacheHelper(offlineStorage);

export async function checkBackendReachable(timeoutMs = 4000): Promise<boolean> {
  try {
    await healthApi.check(timeoutMs);
    return true;
  } catch {
    return false;
  }
}
