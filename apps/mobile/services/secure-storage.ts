import * as SecureStore from 'expo-secure-store';

// Sessions are kept in the Keychain / Keystore. Some devices refuse values over 2 KB, so they are stored in pieces.
const SIZE = 1800;
const countKey = (key: string) => `${key}.count`;

async function getItem(key: string): Promise<string | null> {
  const count = Number(await SecureStore.getItemAsync(countKey(key)));
  if (!count) return null;
  const parts = await Promise.all(Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(`${key}.${i}`)));
  return parts.every((p) => p !== null) ? parts.join('') : null;
}

async function removeItem(key: string): Promise<void> {
  const count = Number(await SecureStore.getItemAsync(countKey(key)));
  await SecureStore.deleteItemAsync(countKey(key));
  await Promise.all(Array.from({ length: count }, (_, i) => SecureStore.deleteItemAsync(`${key}.${i}`)));
}

async function setItem(key: string, value: string): Promise<void> {
  await removeItem(key);
  const parts = value.match(new RegExp(`[\\s\\S]{1,${SIZE}}`, 'g')) ?? [];
  await Promise.all(parts.map((part, i) => SecureStore.setItemAsync(`${key}.${i}`, part)));
  await SecureStore.setItemAsync(countKey(key), String(parts.length)); // Written last: a half-saved session reads as none.
}

export const secureStorage = { getItem, setItem, removeItem };
