import type { SQLiteDatabase } from 'expo-sqlite';
import { DatabaseSync } from 'node:sqlite';

import { copyEntries, deleteEntries, entriesFor, moveEntries, quickAdd } from './repo';
import { migrate } from './schema';

const nutrients = { kcal: 100, proteinG: 1, fatG: 2, carbG: 3 };

/** The few expo-sqlite calls the repo uses, backed by Node's SQLite. */
async function openDb() {
  const raw = new DatabaseSync(':memory:');
  const db = {
    execAsync: async (sql: string) => raw.exec(sql),
    runAsync: async (sql: string, ...p: never[]) => raw.prepare(sql).run(...p),
    getAllAsync: async (sql: string, ...p: never[]) => raw.prepare(sql).all(...p),
    getFirstAsync: async (sql: string, ...p: never[]) => raw.prepare(sql).get(...p) ?? null,
  } as unknown as SQLiteDatabase;
  await migrate(db);
  await quickAdd(db, { date: '2026-01-01', meal: 'breakfast', nutrients });
  await quickAdd(db, { date: '2026-01-01', meal: 'lunch', nutrients });
  await quickAdd(db, { date: '2026-01-01', meal: 'dinner', nutrients });
  return db;
}
const meals = async (db: SQLiteDatabase, date: string) => (await entriesFor(db, date)).map((e) => e.meal);

describe('selected entries', () => {
  it('copies only the selected ones to another day, keeping their meals and the originals', async () => {
    const db = await openDb();
    await copyEntries(db, [1, 3], '2026-01-02', null);
    expect(await meals(db, '2026-01-02')).toEqual(['breakfast', 'dinner']);
    expect(await meals(db, '2026-01-01')).toEqual(['breakfast', 'lunch', 'dinner']);
    expect((await entriesFor(db, '2026-01-02'))[0].nutrients).toEqual(nutrients);
  });

  it('moves the selected ones into one meal on another day', async () => {
    const db = await openDb();
    await moveEntries(db, [1, 2], '2026-01-02', 'snacks');
    expect(await meals(db, '2026-01-02')).toEqual(['snacks', 'snacks']);
    expect(await meals(db, '2026-01-01')).toEqual(['dinner']);
  });

  it('removes only the selected ones', async () => {
    const db = await openDb();
    await deleteEntries(db, [1, 2]);
    expect(await meals(db, '2026-01-01')).toEqual(['dinner']);
  });
});
