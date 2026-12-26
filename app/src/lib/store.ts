import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * Keychain / Keystore on phones: readable only while unlocked, never copied to another device or a backup.
 * The web build exists for development; it uses sessionStorage, which ends with the tab.
 */
const web = Platform.OS === 'web';
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export const store = {
  async get(key: string): Promise<string | null> {
    if (web) return sessionStorage.getItem(key);
    // A key can become unreadable (restored phone, reset lock screen). Treat that as signed out.
    try { return await SecureStore.getItemAsync(key, options); } catch { return null; }
  },
  async set(key: string, value: string) {
    if (web) sessionStorage.setItem(key, value); else await SecureStore.setItemAsync(key, value, options);
  },
  async remove(key: string) {
    if (web) sessionStorage.removeItem(key); else await SecureStore.deleteItemAsync(key, options);
  },
};
