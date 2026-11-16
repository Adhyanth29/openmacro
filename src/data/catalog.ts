import type { SQLiteDatabase } from 'expo-sqlite';
import * as SecureStore from 'expo-secure-store';

import type { Food } from '@/core/food';
import { foodByBarcode, saveFood, searchLocalFoods, type StoredFood } from '@/db/repo';
import { lookupBarcode, searchFoods } from './providers';

const USDA_KEY = 'usda_api_key';
// USDA's shared demo key works without sign-up but is rate-limited per IP; users can add their own free key.
const USDA_DEMO_KEY = 'DEMO_KEY';

export async function getUsdaKey(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(USDA_KEY);
  } catch {
    return null; // secure store is unavailable on web
  }
}

export async function setUsdaKey(key: string) {
  if (key.trim()) await SecureStore.setItemAsync(USDA_KEY, key.trim());
  else await SecureStore.deleteItemAsync(USDA_KEY);
}

const deps = async () => ({ usdaKey: (await getUsdaKey()) ?? USDA_DEMO_KEY });

/** Barcode lookup: this device first, then Open Food Facts, then USDA. Hits are cached on the device. */
export async function findBarcode(db: SQLiteDatabase, code: string): Promise<StoredFood | null> {
  const local = await foodByBarcode(db, code);
  if (local) return local;
  const food = await lookupBarcode(code, await deps());
  return food ? { ...food, id: await saveFood(db, food) } : null;
}

export async function searchAll(db: SQLiteDatabase, q: string): Promise<{ local: StoredFood[]; remote: Food[] }> {
  const [local, remote] = await Promise.all([searchLocalFoods(db, q), searchFoods(q, await deps())]);
  const seen = new Set(local.map((f) => `${f.source}:${f.sourceId}`));
  return { local, remote: remote.filter((f) => !seen.has(`${f.source}:${f.sourceId}`)) };
}
