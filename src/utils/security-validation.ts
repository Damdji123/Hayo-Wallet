const ALLOWED_REDIRECT_PREFIXES = ['/(main)/', '/(auth)/'] as const;
const ALLOWED_EXACT_REDIRECTS = new Set<string>(['/sso-callback']);

function decodeRedirectIteratively(raw: string): string | null {
  let current = raw;
  for (let i = 0; i < 3; i++) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      return null;
    }
    if (decoded === current) {
      break;
    }
    current = decoded;
  }
  return current;
}

export function isValidRedirectPath(target: string | null | undefined): boolean {
  if (typeof target !== 'string') {
    return false;
  }

  const trimmed = target.trim();
  if (!trimmed || trimmed.length > 256) {
    return false;
  }

  if (/[\0\r\n\t\\]/.test(trimmed)) {
    return false;
  }

  const decoded = decodeRedirectIteratively(trimmed);
  if (decoded === null) {
    return false;
  }

  if (/[\0\r\n\t\\]/.test(decoded)) {
    return false;
  }

  const withoutQuery = decoded.split('?')[0].split('#')[0];
  if (
    !withoutQuery.startsWith('/') ||
    withoutQuery.startsWith('//') ||
    decoded.startsWith('//') ||
    withoutQuery.includes('..') ||
    decoded.includes('://') ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(decoded)
  ) {
    return false;
  }

  if (ALLOWED_EXACT_REDIRECTS.has(withoutQuery)) {
    return true;
  }

  return ALLOWED_REDIRECT_PREFIXES.some((prefix) =>
    withoutQuery.startsWith(prefix),
  );
}

export function validateInternalRedirect(
  target: string | null | undefined,
  fallback = '/(main)/dashboard',
): string {
  const safeFallback = isValidRedirectPath(fallback)
    ? fallback
    : '/(main)/dashboard';
  if (!isValidRedirectPath(target)) {
    return safeFallback;
  }
  return (target as string).trim();
}

export function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = formulaSafe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function stripUnsafeTextInput(value: string, maxLength = 500): string {
  if (typeof value !== 'string') {
    return '';
  }
  return value
    .replace(/[\0\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}
