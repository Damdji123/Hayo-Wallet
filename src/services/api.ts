import Constants from 'expo-constants';
import { Platform } from 'react-native';

export type TokenGetter = () => Promise<string | null>;

let authTokenGetter: TokenGetter | null = null;
let apiActivityListener: (() => void) | null = null;

export function setAuthTokenGetter(getter: TokenGetter | null): void {
  authTokenGetter = getter;
}

export function setApiActivityListener(listener: (() => void) | null): void {
  apiActivityListener = listener;
}

export async function getAuthToken(): Promise<string | null> {
  if (!authTokenGetter) return null;
  try {
    return await authTokenGetter();
  } catch {
    return null;
  }
}

export function resolveApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }

  if (Platform.OS === 'web') {
    return 'http://localhost:3000';
  }

  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
      .manifest2?.extra?.expoGo?.debuggerHost ||
    (Constants as unknown as { manifest?: { debuggerHost?: string } }).manifest?.debuggerHost;

  if (hostUri && typeof hostUri === 'string') {
    const host = hostUri.split(':')[0]?.trim();
    if (host) {
      return `http://${host}:3000`;
    }
  }

  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:3000';
  }

  return 'http://localhost:3000';
}

export const API_BASE_URL = resolveApiBaseUrl();

export function resolveMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^(https?:|file:|content:|data:|blob:)/i.test(trimmed)) {
    return trimmed;
  }
  const normalized = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${API_BASE_URL}${normalized}`;
}

export interface UploadFileInput {
  uri: string;
  name?: string;
  mimeType?: string;
}

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export function generateIdempotencyKey(prefix: string): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${randomPart}`;
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  requireAuth?: boolean;
  skipIdleActivity?: boolean;
  timeoutMs?: number;
  headers?: Record<string, string>;
}

function extractErrorMessage(payload: unknown, fallbackStatus: number): string {
  if (payload && typeof payload === 'object') {
    const rawMsg = (payload as { message?: unknown; error?: unknown }).message;
    if (Array.isArray(rawMsg)) {
      return rawMsg.map((m) => String(m)).join(', ');
    }
    if (typeof rawMsg === 'string' && rawMsg.trim().length > 0) {
      return rawMsg;
    }
    const rawErr = (payload as { error?: unknown }).error;
    if (typeof rawErr === 'string' && rawErr.trim().length > 0) {
      return rawErr;
    }
  }
  return `Request failed with status ${fallbackStatus}`;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const {
    method = 'GET',
    body,
    requireAuth = true,
    skipIdleActivity = false,
    timeoutMs = 15000,
    headers: customHeaders = {},
  } = options;

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...customHeaders,
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (requireAuth) {
    if (!skipIdleActivity) {
      apiActivityListener?.();
    }
    const token = await getAuthToken();
    if (!token) {
      throw new ApiError(401, 'Authentication session unavailable.');
    }
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const text = await response.text();
    let payload: unknown = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = { message: text };
      }
    }

    if (!response.ok) {
      throw new ApiError(
        response.status,
        extractErrorMessage(payload, response.status),
        payload,
      );
    }

    return payload as T;
  } catch (err: unknown) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError(408, 'Request timed out. Please check your connection.');
    }
    const msg =
      err instanceof Error ? err.message : 'Network error. Could not reach server.';
    throw new ApiError(0, msg);
  } finally {
    clearTimeout(timeoutHandle);
  }
}

export const api = {
  get: <T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'GET' }),
  post: <T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ) => apiRequest<T>(path, { ...options, method: 'POST', body }),
  patch: <T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ) => apiRequest<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T>(path: string, options?: Omit<ApiRequestOptions, 'method'>) =>
    apiRequest<T>(path, { ...options, method: 'DELETE' }),
};

function inferUploadMimeAndName(file: UploadFileInput): {
  fileName: string;
  mimeType: string;
} {
  const rawName = (file.name || '').trim();
  const rawMime = (file.mimeType || '').toLowerCase().trim();
  const sourceRef = (rawName || file.uri || '').toLowerCase();

  let mimeType = 'image/jpeg';
  let ext = 'jpg';

  if (rawMime === 'image/png' || (!rawMime && sourceRef.includes('.png'))) {
    mimeType = 'image/png';
    ext = 'png';
  } else if (
    rawMime === 'image/webp' ||
    (!rawMime && sourceRef.includes('.webp'))
  ) {
    mimeType = 'image/webp';
    ext = 'webp';
  } else if (rawMime.startsWith('image/')) {
    mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  }

  const sanitizedName = rawName
    ? rawName.replace(/[^a-zA-Z0-9._-]/g, '_')
    : `upload_${Date.now()}.${ext}`;

  return { fileName: sanitizedName, mimeType };
}

export async function apiUploadFile<T>(
  path: string,
  file: UploadFileInput,
  options: { timeoutMs?: number } = {},
): Promise<T> {
  const { timeoutMs = 30000 } = options;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;

  const token = await getAuthToken();
  if (!token) {
    throw new ApiError(401, 'Authentication session unavailable.');
  }
  apiActivityListener?.();

  const { fileName, mimeType } = inferUploadMimeAndName(file);
  const formData = new FormData();

  if (Platform.OS === 'web') {
    const blobResponse = await fetch(file.uri);
    const blob = await blobResponse.blob();
    formData.append('file', blob, fileName);
  } else {
    formData.append('file', {
      uri: file.uri,
      name: fileName,
      type: mimeType,
    } as unknown as Blob);
  }

  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: formData,
      signal: controller.signal,
    });

    const text = await response.text();
    let payload: unknown = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = { message: text };
      }
    }

    if (!response.ok) {
      throw new ApiError(
        response.status,
        extractErrorMessage(payload, response.status),
        payload,
      );
    }

    return payload as T;
  } catch (err: unknown) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError(408, 'Upload timed out. Please check your connection.');
    }
    const msg =
      err instanceof Error ? err.message : 'Network error. Could not upload file.';
    throw new ApiError(0, msg);
  } finally {
    clearTimeout(timeoutHandle);
  }
}
