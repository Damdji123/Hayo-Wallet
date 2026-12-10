export const IDLE_TIMEOUT_MS = 15 * 60 * 1000;

export function isSessionIdleExpired(
  lastActivityMs: number,
  nowMs: number,
  timeoutMs = IDLE_TIMEOUT_MS,
): boolean {
  if (!Number.isFinite(lastActivityMs) || !Number.isFinite(nowMs)) {
    return false;
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return true;
  }
  return nowMs - lastActivityMs >= timeoutMs;
}

export function computeRemainingIdleMs(
  lastActivityMs: number,
  nowMs: number,
  timeoutMs = IDLE_TIMEOUT_MS,
): number {
  if (!Number.isFinite(lastActivityMs) || !Number.isFinite(nowMs)) {
    return Math.max(0, timeoutMs);
  }
  return Math.max(0, timeoutMs - Math.max(0, nowMs - lastActivityMs));
}
