import { Platform } from 'react-native';
import type { AuthUser, AuthTokens } from './api-hooks';

export type Session = { user: AuthUser; tokens: AuthTokens };

const TOKEN_KEY = 'atehon_auth_session_v1';
let lastWrite = Promise.resolve();
function enqueue(write: () => Promise<void>) {
  lastWrite = lastWrite.then(write, write);
  return lastWrite;
}

/**
 * Stores auth tokens in expo-secure-store on iOS/Android and sessionStorage on Web.
 */
export const secureAuthStorage = {
  async saveSession(rawJson: string): Promise<void> {
    return enqueue(async () => {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.setItem(TOKEN_KEY, rawJson);
        }
        return;
      }
      const SecureStore = await import('expo-secure-store');
      await SecureStore.setItemAsync(TOKEN_KEY, rawJson);
    });
  },

  async loadSession(): Promise<string | null> {
    try {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          return window.sessionStorage.getItem(TOKEN_KEY);
        }
        return null;
      }
      const SecureStore = await import('expo-secure-store');
      return await SecureStore.getItemAsync(TOKEN_KEY);
    } catch {
      return null;
    }
  },

  async clearSession(): Promise<void> {
    return enqueue(async () => {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.removeItem(TOKEN_KEY);
        }
        return;
      }
      const SecureStore = await import('expo-secure-store');
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    });
  },
};
