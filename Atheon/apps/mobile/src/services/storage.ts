const STORAGE_PREFIX = 'atehon_kv_';

/**
 * Web offline storage backed by localStorage.
 * Native iOS/Android uses storage.native.ts (expo-sqlite) so Metro never bundles wa-sqlite.wasm on web.
 */
export const offlineStorage = {
  async getItem<T>(key: string, fallback: T): Promise<T> {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return fallback;
      const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  },

  async setItem<T>(key: string, value: T): Promise<void> {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(value));
    } catch {
      // Non-fatal
    }
  },

  async removeItem(key: string): Promise<void> {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.removeItem(`${STORAGE_PREFIX}${key}`);
    } catch {
      // Ignore
    }
  },

  async clearAll(): Promise<void> {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      const keys: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k?.startsWith(STORAGE_PREFIX)) keys.push(k);
      }
      keys.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore
    }
  },
};
