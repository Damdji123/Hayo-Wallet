const {
  createOfflineCacheHelper,
  createOfflineQueueEngine,
  isAuthError,
  isOfflineNetworkError,
  sanitizeStorageScope,
} = require('../src/services/offline-queue-core');

function createMemoryStorage() {
  const store = new Map();
  return {
    store,
    async getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    async setItem(key, value) {
      store.set(key, value);
    },
    async removeItem(key) {
      store.delete(key);
    },
  };
}

class MockApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function runTests() {
  console.log('Starting Offline-First Queue & Replay Test Suite...\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  PASS: ${message}`);
      passed++;
    } else {
      console.error(`  FAIL: ${message}`);
      failed++;
    }
  }

  // 1. Error classification
  console.log('--- 1. Error & Scope Classification ---');
  assert(isOfflineNetworkError(new MockApiError(0, 'Network failed')) === true, 'ApiError(0) detected as offline');
  assert(isOfflineNetworkError(new MockApiError(408, 'Timed out')) === true, 'ApiError(408) detected as offline');
  assert(isOfflineNetworkError(new MockApiError(400, 'Bad Request')) === false, 'ApiError(400) is not offline');
  assert(isOfflineNetworkError(new MockApiError(401, 'Unauthorized')) === false, 'ApiError(401) is not offline');
  assert(isOfflineNetworkError(new MockApiError(500, 'Server Error')) === false, 'ApiError(500) is not offline');

  const abortErr = new Error('The operation was aborted.');
  abortErr.name = 'AbortError';
  assert(isOfflineNetworkError(abortErr) === true, 'AbortError detected as offline');
  assert(isOfflineNetworkError(new TypeError('Network request failed')) === true, 'Network TypeError detected as offline');
  assert(isOfflineNetworkError(new TypeError('Cannot read properties of null')) === false, 'Non-network TypeError is not offline');

  assert(isAuthError(new MockApiError(401, 'Expired token')) === true, 'ApiError(401) detected as auth error');
  assert(isAuthError(new MockApiError(403, 'Forbidden')) === false, 'ApiError(403) is not auth error');
  assert(sanitizeStorageScope('user:abc/123!@#') === 'user_abc_123___', 'sanitizeStorageScope normalizes unsafe characters');

  // 2. Enqueue & Persistence Round-Trip across all 3 entity types (FIFO)
  console.log('\n--- 2. Enqueue & Persistence Round-Trip ---');
  {
    const storage = createMemoryStorage();
    const engine = createOfflineQueueEngine({
      storage,
      transport: {
        uploadReceipt: async () => ({ url: '/uploads/receipts/unused.jpg' }),
        syncBatch: async () => ({
          syncedAt: new Date().toISOString(),
          processedCount: 0,
          successCount: 0,
          failedCount: 0,
          operations: [],
        }),
      },
    });

    await engine.enqueue('user_1', {
      entityType: 'EXPENSE',
      label: 'Market groceries',
      amountMinor: 4500,
      currency: 'XAF',
      payload: { categoryId: 'cat_food', amount: 4500, idempotencyKey: 'idem_exp_1' },
    });
    await new Promise((r) => setTimeout(r, 5));
    await engine.enqueue('user_1', {
      entityType: 'CONTRIBUTION_PAYMENT',
      label: 'Amina Dialo',
      amountMinor: 10000,
      currency: 'XAF',
      payload: { contributionId: 'contrib_1', amount: 10000, idempotencyKey: 'idem_pay_1' },
    });
    await new Promise((r) => setTimeout(r, 5));
    await engine.enqueue('user_1', {
      entityType: 'SETTLEMENT',
      label: 'Paul Biya',
      amountMinor: 2500,
      currency: 'XAF',
      payload: { groupId: 'grp_1', toUserId: 'usr_2', amount: 2500, idempotencyKey: 'idem_set_1' },
    });

    const reloaded = await engine.load('user_1');
    assert(reloaded.length === 3, 'Persists all 3 entity types to storage');
    assert(reloaded[0].entityType === 'EXPENSE' && reloaded[1].entityType === 'CONTRIBUTION_PAYMENT' && reloaded[2].entityType === 'SETTLEMENT', 'Preserves FIFO enqueue order');
    assert(reloaded.every((op) => op.status === 'PENDING' && op.operationType === 'CREATE'), 'All queued ops default to CREATE/PENDING');
  }

  // 3. Idempotency deduplication
  console.log('\n--- 3. Idempotency Deduplication ---');
  {
    const storage = createMemoryStorage();
    const engine = createOfflineQueueEngine({
      storage,
      transport: {
        uploadReceipt: async () => ({ url: '/uploads/receipts/a.jpg' }),
        syncBatch: async () => ({ syncedAt: '', processedCount: 0, successCount: 0, failedCount: 0, operations: [] }),
      },
    });

    const first = await engine.enqueue('user_1', {
      operationId: 'sync_same_op',
      entityType: 'EXPENSE',
      label: 'Lunch',
      amountMinor: 1200,
      currency: 'XAF',
      payload: { categoryId: 'cat_1', amount: 1200, idempotencyKey: 'idem_dup_1' },
    });
    const dupByOp = await engine.enqueue('user_1', {
      operationId: 'sync_same_op',
      entityType: 'EXPENSE',
      label: 'Lunch',
      amountMinor: 1200,
      currency: 'XAF',
      payload: { categoryId: 'cat_1', amount: 1200, idempotencyKey: 'idem_other' },
    });
    const dupByIdem = await engine.enqueue('user_1', {
      operationId: 'sync_different_op',
      entityType: 'EXPENSE',
      label: 'Lunch',
      amountMinor: 1200,
      currency: 'XAF',
      payload: { categoryId: 'cat_1', amount: 1200, idempotencyKey: 'idem_dup_1' },
    });

    assert(first.queue.length === 1 && dupByOp.queue.length === 1 && dupByIdem.queue.length === 1, 'Deduplicates by operationId and payload.idempotencyKey');
  }

  // 4. Per-user queue isolation
  console.log('\n--- 4. User Isolation ---');
  {
    const storage = createMemoryStorage();
    const engine = createOfflineQueueEngine({
      storage,
      transport: {
        uploadReceipt: async () => ({ url: '/uploads/receipts/a.jpg' }),
        syncBatch: async () => ({ syncedAt: '', processedCount: 0, successCount: 0, failedCount: 0, operations: [] }),
      },
    });

    await engine.enqueue('user_A', {
      entityType: 'EXPENSE',
      label: 'User A item',
      amountMinor: 500,
      currency: 'USD',
      payload: { amount: 500, idempotencyKey: 'idem_a' },
    });
    await engine.enqueue('user_B', {
      entityType: 'SETTLEMENT',
      label: 'User B item',
      amountMinor: 900,
      currency: 'EUR',
      payload: { groupId: 'g1', toUserId: 'u2', amount: 900, idempotencyKey: 'idem_b' },
    });

    const queueA = await engine.load('user_A');
    const queueB = await engine.load('user_B');
    assert(queueA.length === 1 && queueA[0].label === 'User A item', 'User A queue isolated');
    assert(queueB.length === 1 && queueB[0].label === 'User B item', 'User B queue isolated');
  }

  // 5. Crash recovery (SYNCING -> PENDING)
  console.log('\n--- 5. Crash Recovery ---');
  {
    const storage = createMemoryStorage();
    await storage.setItem(
      'hayo_offline_queue_user_crash',
      JSON.stringify([
        {
          operationId: 'sync_1',
          operationType: 'CREATE',
          entityType: 'EXPENSE',
          payload: { amount: 1000, idempotencyKey: 'idem_crash' },
          label: 'Interrupted',
          amountMinor: 1000,
          currency: 'XAF',
          createdAt: '2026-12-08T10:00:00.000Z',
          attempts: 0,
          status: 'SYNCING',
        },
      ]),
    );
    const engine = createOfflineQueueEngine({
      storage,
      transport: {
        uploadReceipt: async () => ({ url: '/uploads/receipts/a.jpg' }),
        syncBatch: async () => ({ syncedAt: '', processedCount: 0, successCount: 0, failedCount: 0, operations: [] }),
      },
    });
    const recovered = await engine.load('user_crash');
    assert(recovered.length === 1 && recovered[0].status === 'PENDING', 'Restores stale SYNCING operation back to PENDING on load');
  }

  // 6 & 7. Deferred Receipt Upload + Mid-Sync Network Drop
  console.log('\n--- 6 & 7. Deferred Receipt Upload & Mid-Sync Drop ---');
  {
    const storage = createMemoryStorage();
    let uploadCalls = 0;
    let syncAttempt = 0;
    let receivedPayloads = [];

    const engine = createOfflineQueueEngine({
      storage,
      transport: {
        uploadReceipt: async () => {
          uploadCalls++;
          return { url: '/uploads/receipts/uploaded_receipt_123.jpg' };
        },
        syncBatch: async (ops) => {
          syncAttempt++;
          receivedPayloads = ops.map((o) => o.payload);
          if (syncAttempt === 1) {
            throw new MockApiError(0, 'Connection lost mid-sync');
          }
          return {
            syncedAt: '2026-12-08T23:45:00.000Z',
            processedCount: ops.length,
            successCount: ops.length,
            failedCount: 0,
            operations: ops.map((o) => ({ operationId: o.operationId, status: 'COMPLETED', entityId: 'exp_99' })),
          };
        },
      },
    });

    await engine.enqueue('user_receipt', {
      entityType: 'EXPENSE',
      label: 'Taxi with photo',
      amountMinor: 3000,
      currency: 'XAF',
      payload: { categoryId: 'cat_tr', amount: 3000, idempotencyKey: 'idem_rec_1' },
      pendingReceiptFile: { uri: 'file:///cache/photo.jpg', name: 'receipt.jpg', mimeType: 'image/jpeg' },
    });

    const firstReplay = await engine.replay('user_receipt');
    assert(uploadCalls === 1, 'Uploads pending local receipt once during replay');
    assert(firstReplay.offlineAborted === true && firstReplay.remainingCount === 1, 'Aborts cleanly when syncBatch drops offline');
    assert(firstReplay.queue[0].status === 'PENDING', 'Reverts SYNCING op to PENDING on offline drop');
    assert(firstReplay.queue[0].payload.receiptUrl === '/uploads/receipts/uploaded_receipt_123.jpg', 'Persists uploaded server receipt URL in payload');
    assert(firstReplay.queue[0].pendingReceiptFile === undefined, 'Clears pendingReceiptFile after upload succeeds');

    const secondReplay = await engine.replay('user_receipt');
    assert(uploadCalls === 1, 'Skips duplicate receipt upload on retry when receiptUrl already exists');
    assert(secondReplay.syncedCount === 1 && secondReplay.remainingCount === 0, 'Completes replay on second attempt');
    assert(receivedPayloads[0].receiptUrl === '/uploads/receipts/uploaded_receipt_123.jpg', 'Sends clean server URL to /sync');
  }

  // 8 & 9. Partial Batch Reconciliation + Retry / Remove / Clear Failed
  console.log('\n--- 8 & 9. Partial Batch Reconciliation, Retry & Clear Failed ---');
  {
    const storage = createMemoryStorage();
    let batchCount = 0;

    const engine = createOfflineQueueEngine({
      storage,
      transport: {
        uploadReceipt: async () => ({ url: '/uploads/receipts/x.jpg' }),
        syncBatch: async (ops) => {
          batchCount++;
          return {
            syncedAt: '2026-12-08T23:50:00.000Z',
            processedCount: ops.length,
            successCount: batchCount === 1 ? 1 : ops.length,
            failedCount: batchCount === 1 ? 1 : 0,
            operations: ops.map((o) =>
              batchCount === 1 && o.operationId.startsWith('sync_fail')
                ? { operationId: o.operationId, status: 'FAILED', error: 'Invalid payload' }
                : { operationId: o.operationId, status: 'COMPLETED', entityId: 'ent_ok' },
            ),
          };
        },
      },
    });

    await engine.enqueue('user_partial', {
      operationId: 'sync_ok_1',
      entityType: 'SETTLEMENT',
      label: 'Settle ok',
      amountMinor: 1500,
      currency: 'XAF',
      payload: { groupId: 'g1', toUserId: 'u2', amount: 1500, idempotencyKey: 'idem_ok' },
    });
    await engine.enqueue('user_partial', {
      operationId: 'sync_fail_me',
      entityType: 'EXPENSE',
      label: 'Broken item',
      amountMinor: 2000,
      currency: 'XAF',
      payload: { categoryId: 'bad', amount: 2000, idempotencyKey: 'idem_bad' },
    });

    const res1 = await engine.replay('user_partial');
    assert(res1.syncedCount === 1 && res1.failedCount === 1 && res1.remainingCount === 1, 'Removes COMPLETED item and keeps FAILED item');
    assert(res1.queue[0].status === 'FAILED' && res1.queue[0].attempts === 1 && res1.queue[0].lastError === 'Invalid payload', 'Increments attempts and records server error');

    const retried = await engine.retryOperation('user_partial', 'sync_fail_me');
    assert(retried[0].status === 'PENDING' && retried[0].lastError === undefined, 'retryOperation resets FAILED item to PENDING');

    const res2 = await engine.replay('user_partial');
    assert(res2.syncedCount === 1 && res2.remainingCount === 0, 'Retried item syncs cleanly');

    await engine.enqueue('user_partial', {
      operationId: 'sync_fail_clear_1',
      entityType: 'EXPENSE',
      label: 'Will fail then clear 1',
      amountMinor: 100,
      currency: 'XAF',
      payload: { amount: 100, idempotencyKey: 'idem_fc1' },
    });
    batchCount = 0; // force failure on next batch
    await engine.enqueue('user_partial', {
      operationId: 'sync_fail_clear_2',
      entityType: 'EXPENSE',
      label: 'Will fail then clear 2',
      amountMinor: 200,
      currency: 'XAF',
      payload: { amount: 200, idempotencyKey: 'idem_fc2' },
    });
    const resFail = await engine.replay('user_partial');
    assert(resFail.failedCount === 2, 'Marks both failed operations as FAILED');
    const afterClear = await engine.clearFailed('user_partial');
    assert(afterClear.length === 0, 'clearFailed removes all failed entries');
  }

  // 10. Concurrency Lock & Concurrent Enqueue Safety
  console.log('\n--- 10. Concurrency Lock & Concurrent Enqueue Safety ---');
  {
    const storage = createMemoryStorage();
    let batchCalls = 0;

    const engine = createOfflineQueueEngine({
      storage,
      transport: {
        uploadReceipt: async () => ({ url: '/uploads/receipts/x.jpg' }),
        syncBatch: async (ops) => {
          batchCalls++;
          await new Promise((r) => setTimeout(r, 40));
          return {
            syncedAt: '2026-12-08T23:55:00.000Z',
            processedCount: ops.length,
            successCount: ops.length,
            failedCount: 0,
            operations: ops.map((o) => ({ operationId: o.operationId, status: 'COMPLETED', entityId: 'e1' })),
          };
        },
      },
    });

    await engine.enqueue('user_lock', {
      operationId: 'sync_first',
      entityType: 'EXPENSE',
      label: 'First',
      amountMinor: 500,
      currency: 'USD',
      payload: { amount: 500, idempotencyKey: 'idem_l1' },
    });

    const p1 = engine.replay('user_lock');
    const p2 = engine.replay('user_lock');
    // Enqueue another item while p1/p2 are in flight
    await new Promise((r) => setTimeout(r, 10));
    await engine.enqueue('user_lock', {
      operationId: 'sync_during_replay',
      entityType: 'SETTLEMENT',
      label: 'Added mid-flight',
      amountMinor: 800,
      currency: 'USD',
      payload: { groupId: 'g', toUserId: 'u', amount: 800, idempotencyKey: 'idem_l2' },
    });

    const [r1, r2] = await Promise.all([p1, p2]);
    assert(batchCalls === 1, 'Parallel replay() calls share single execution lock');
    assert(r1 === r2 && r1.syncedCount === 1, 'Parallel callers receive identical ReplayResult');
    const remaining = await engine.load('user_lock');
    assert(remaining.length === 1 && remaining[0].operationId === 'sync_during_replay', 'Preserves item enqueued concurrently while replay awaited network');
  }

  // 11. Transient 401 safety
  console.log('\n--- 11. Transient 401 Auth Handling ---');
  {
    const storage = createMemoryStorage();
    const engine = createOfflineQueueEngine({
      storage,
      transport: {
        uploadReceipt: async () => ({ url: '/uploads/receipts/x.jpg' }),
        syncBatch: async () => {
          throw new MockApiError(401, 'Session expired');
        },
      },
    });

    await engine.enqueue('user_auth', {
      entityType: 'EXPENSE',
      label: 'Auth guarded item',
      amountMinor: 1000,
      currency: 'USD',
      payload: { amount: 1000, idempotencyKey: 'idem_auth' },
    });

    const res = await engine.replay('user_auth');
    assert(res.authRequired === true && res.offlineAborted === false, 'Flags authRequired on 401 without permanent failure');
    assert(res.queue.length === 1 && res.queue[0].status === 'PENDING', 'Reverts operation back to PENDING when session token is missing/expired');
  }

  // 12. Offline read-cache helper
  console.log('\n--- 12. Offline Read-Cache Helper ---');
  {
    const storage = createMemoryStorage();
    const cache = createOfflineCacheHelper(storage);
    await cache.writeCache('user_cache', 'dashboard_snapshot', { total: 4200, currency: 'XAF' });
    const hit = await cache.readCache('user_cache', 'dashboard_snapshot');
    const missOtherUser = await cache.readCache('other_user', 'dashboard_snapshot');
    await storage.setItem('hayo_offline_cache_user_cache_broken', '{not-json');
    const corrupt = await cache.readCache('user_cache', 'broken');

    assert(hit && hit.total === 4200 && hit.currency === 'XAF', 'Reads written JSON cache accurately');
    assert(missOtherUser === null, 'Cache entries are user-isolated');
    assert(corrupt === null, 'Corrupt cached JSON fails safely to null');
  }

  console.log('\n======================================================');
  console.log(`Offline Queue Tests Summary: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
