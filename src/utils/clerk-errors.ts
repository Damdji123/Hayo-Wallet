/**
 * Extracts a human-readable message from any Clerk error shape.
 *
 * Clerk Core 3 (Future API) returns `ClerkError` objects with `longMessage`,
 * the legacy API throws `{ errors: [{ longMessage, message, code }] }`, and
 * runtime errors are plain `Error`s. This helper normalises all of them and
 * never leaks raw objects / stack traces to the UI.
 */
export function getClerkErrorMessage(err: unknown, fallback: string): string {
  if (!err) return fallback;
  const e = err as any;

  const first = Array.isArray(e?.errors) ? e.errors[0] : undefined;
  const candidates = [
    first?.longMessage,
    first?.message,
    e?.longMessage,
    e?.message,
  ];

  for (const c of candidates) {
    if (typeof c === 'string' && c.trim().length > 0) {
      // Cap length so a malicious / huge server message can't flood the UI.
      return c.trim().slice(0, 240);
    }
  }
  return fallback;
}

/** Returns the Clerk error code (e.g. `form_password_pwned`) when available. */
export function getClerkErrorCode(err: unknown): string | undefined {
  const e = err as any;
  return (Array.isArray(e?.errors) ? e.errors[0]?.code : undefined) ?? e?.code;
}
