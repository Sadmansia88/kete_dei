import { beforeEach, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
vi.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => store.get(k) ?? null,
  deleteItemAsync: async (k: string) => void store.delete(k),
  setItemAsync: async (k: string, v: string) => {
    if (v.length > 2048) throw new Error('value too large');
    store.set(k, v);
  },
}));
const { secureStorage } = await import('./secure-storage');
beforeEach(() => store.clear());

it('stores a long session in pieces and reads it back whole', async () => {
  const session = 'x'.repeat(5000) + 'end';
  await secureStorage.setItem('s', session);
  expect(await secureStorage.getItem('s')).toBe(session);
});
it('leaves nothing behind when a session shrinks or is removed', async () => {
  await secureStorage.setItem('s', 'y'.repeat(5000));
  await secureStorage.setItem('s', 'short');
  expect(await secureStorage.getItem('s')).toBe('short');
  expect(store.size).toBe(2);
  await secureStorage.removeItem('s');
  expect(store.size).toBe(0);
  expect(await secureStorage.getItem('s')).toBeNull();
});
