import type { SQLiteDatabase } from 'expo-sqlite';

let dbPromise: Promise<SQLiteDatabase> | null = null;

async function getDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const SQLite = await import('expo-sqlite');
      const db = await SQLite.openDatabaseAsync('atehon_offline.db');
      await db.execAsync(
        'CREATE TABLE IF NOT EXISTS kv_store (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);',
      );
      return db;
    })();
  }
  return dbPromise;
}

async function clearAllStrict(): Promise<void> {
  const db = await getDb();
  await db.execAsync('DELETE FROM kv_store;');
}

/**
 * Native iOS/Android offline persistence backed by expo-sqlite.
 */
export const offlineStorage = {
  async getItem<T>(key: string, fallback: T): Promise<T> {
    try {
      const db = await getDb();
      const row = await db.getFirstAsync<{ value: string }>(
        'SELECT value FROM kv_store WHERE key = ?',
        [key],
      );
      return row?.value ? (JSON.parse(row.value) as T) : fallback;
    } catch {
      return fallback;
    }
  },

  async setItem<T>(key: string, value: T): Promise<void> {
    try {
      const db = await getDb();
      await db.runAsync(
        'INSERT INTO kv_store (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        [key, JSON.stringify(value)],
      );
    } catch {
      // Non-fatal
    }
  },

  async setItemStrict<T>(key: string, value: T): Promise<void> {
    try {
      const db = await getDb();
      await db.runAsync(
        'INSERT INTO kv_store (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        [key, JSON.stringify(value)],
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/full|space|quota/i.test(msg)) {
        throw new Error('Device storage is full. Free some space and try again.');
      }
      throw new Error('Could not save to device storage.');
    }
  },

  async removeItem(key: string): Promise<void> {
    try {
      const db = await getDb();
      await db.runAsync('DELETE FROM kv_store WHERE key = ?', [key]);
    } catch {
      // Ignore
    }
  },

  async removeItemStrict(key: string): Promise<void> {
    const db = await getDb();
    await db.runAsync('DELETE FROM kv_store WHERE key = ?', [key]);
  },

  clearAllStrict,
  async clearAll(): Promise<void> {
    try {
      await clearAllStrict();
    } catch {
      // Ignore
    }
  },
};
