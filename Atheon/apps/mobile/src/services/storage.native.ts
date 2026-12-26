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

  async removeItem(key: string): Promise<void> {
    try {
      const db = await getDb();
      await db.runAsync('DELETE FROM kv_store WHERE key = ?', [key]);
    } catch {
      // Ignore
    }
  },

  async clearAll(): Promise<void> {
    try {
      const db = await getDb();
      await db.execAsync('DELETE FROM kv_store;');
    } catch {
      // Ignore
    }
  },
};
