import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import {
  type QueueStorageAdapter,
  sanitizeStorageScope,
} from './offline-queue-core';

const memoryFallback = new Map<string, string>();

function getWebStorage(): Storage | null {
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore restricted WebView/SSR storage access
  }
  return null;
}

function getNativeStorageFile(key: string): File {
  const safeKey = sanitizeStorageScope(key);
  return new File(Paths.document, `${safeKey}.json`);
}

export const offlineStorage: QueueStorageAdapter = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      const storage = getWebStorage();
      if (storage) {
        try {
          return storage.getItem(key);
        } catch {
          return memoryFallback.get(key) ?? null;
        }
      }
      return memoryFallback.get(key) ?? null;
    }

    try {
      const file = getNativeStorageFile(key);
      if (!file.exists) {
        return memoryFallback.get(key) ?? null;
      }
      const text = await file.text();
      memoryFallback.set(key, text);
      return text;
    } catch {
      return memoryFallback.get(key) ?? null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    memoryFallback.set(key, value);

    if (Platform.OS === 'web') {
      const storage = getWebStorage();
      if (storage) {
        try {
          storage.setItem(key, value);
          return;
        } catch {
          return;
        }
      }
      return;
    }

    try {
      const file = getNativeStorageFile(key);
      if (!file.exists) {
        file.create({ intermediates: true, overwrite: true });
      }
      await file.write(value);
    } catch {
      // Keep memory fallback on transient filesystem errors
    }
  },

  async removeItem(key: string): Promise<void> {
    memoryFallback.delete(key);

    if (Platform.OS === 'web') {
      const storage = getWebStorage();
      if (storage) {
        try {
          storage.removeItem(key);
          return;
        } catch {
          return;
        }
      }
      return;
    }

    try {
      const file = getNativeStorageFile(key);
      if (file.exists) {
        file.delete();
      }
    } catch {
      // Non-fatal removal error
    }
  },
};
