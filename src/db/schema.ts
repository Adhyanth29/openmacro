import type { SQLiteDatabase } from 'expo-sqlite';

const VERSION = 1;

/** Migrations by PRAGMA user_version. Add a new `if (v === n)` block per schema change; never edit an old one. */
export async function migrate(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA foreign_keys = ON');
  let v = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (v >= VERSION) return;
  if (v === 0) {
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE foods (
        id INTEGER PRIMARY KEY,
        source TEXT NOT NULL,
        source_id TEXT NOT NULL,
        barcode TEXT,
        name TEXT NOT NULL,
        brand TEXT,
        per100g TEXT NOT NULL,
        servings TEXT NOT NULL,
        UNIQUE (source, source_id)
      );
      CREATE INDEX foods_barcode ON foods (barcode);
      CREATE TABLE log_entries (
        id INTEGER PRIMARY KEY,
        date TEXT NOT NULL,
        meal TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        food_id INTEGER REFERENCES foods (id),
        name TEXT NOT NULL,
        grams REAL NOT NULL,
        nutrients TEXT NOT NULL
      );
      CREATE INDEX log_entries_date ON log_entries (date);
      CREATE TABLE weights (date TEXT PRIMARY KEY, kg REAL NOT NULL);
      CREATE TABLE day_status (date TEXT PRIMARY KEY, complete INTEGER NOT NULL);
      CREATE TABLE checkins (week_start TEXT PRIMARY KEY, expenditure REAL NOT NULL, target TEXT NOT NULL);
      CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
    v = 1;
  }
  await db.execAsync(`PRAGMA user_version = ${VERSION}`);
}

/** Tables and columns, in dependency order. Export/import only touches these. */
export const TABLES = {
  foods: ['id', 'source', 'source_id', 'barcode', 'name', 'brand', 'per100g', 'servings'],
  log_entries: ['id', 'date', 'meal', 'created_at', 'food_id', 'name', 'grams', 'nutrients'],
  weights: ['date', 'kg'],
  day_status: ['date', 'complete'],
  checkins: ['week_start', 'expenditure', 'target'],
  settings: ['key', 'value'],
} as const;
