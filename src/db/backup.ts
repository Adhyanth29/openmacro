import type { SQLiteDatabase } from 'expo-sqlite';

import { TABLES } from './schema';

type TableName = keyof typeof TABLES;
type Cell = string | number | null;
export type Backup = Record<TableName, Record<string, Cell>[]>;

const APP = 'openmacro';
const VERSION = 1;
const names = Object.keys(TABLES) as TableName[];
// Columns that must hold numbers or JSON text; everything else is plain text. Mirrors src/db/schema.ts.
const NUMBER = new Set(['id', 'created_at', 'food_id', 'grams', 'kg', 'complete', 'expenditure']);
const JSON_TEXT = new Set(['per100g', 'servings', 'nutrients', 'target', 'value']);

export async function exportBackup(db: SQLiteDatabase): Promise<string> {
  const tables: Partial<Backup> = {};
  for (const t of names) tables[t] = await db.getAllAsync(`SELECT ${TABLES[t].join(', ')} FROM ${t}`);
  return JSON.stringify({ app: APP, version: VERSION, exportedAt: new Date().toISOString(), tables });
}

/** Validate an untrusted backup file. Keeps only known tables/columns with plain values; throws on anything else. */
export function parseBackup(text: string): Backup {
  const data = JSON.parse(text);
  if (data?.app !== APP || data.version !== VERSION || !data.tables || typeof data.tables !== 'object') {
    throw new Error('This is not an OpenMacro backup (or it is from a newer version).');
  }
  const out = {} as Backup;
  for (const t of names) {
    const rows = data.tables[t] ?? [];
    if (!Array.isArray(rows)) throw new Error(`Backup table ${t} is not a list.`);
    out[t] = rows.map((row: Record<string, unknown>) => {
      const clean: Record<string, Cell> = {};
      for (const col of TABLES[t]) {
        const v = row?.[col] ?? null;
        const bad =
          (v !== null && typeof v !== 'string' && typeof v !== 'number') ||
          (NUMBER.has(col) && v !== null && !Number.isFinite(v)) ||
          (JSON_TEXT.has(col) && !isJsonText(v));
        if (bad) throw new Error(`Bad value in ${t}.${col}.`);
        clean[col] = v as Cell;
      }
      return clean;
    });
  }
  return out;
}

function isJsonText(v: unknown) {
  try {
    return typeof v === 'string' && JSON.parse(v) !== null;
  } catch {
    return false;
  }
}

/** Erase all data on this device (profile, log, weights, foods, check-ins). The USDA key in secure storage is kept. */
export const eraseAll = (db: SQLiteDatabase) => restoreBackup(db, Object.fromEntries(names.map((t) => [t, []])) as unknown as Backup);

/** Replace everything on this device with the backup, all or nothing. */
export async function restoreBackup(db: SQLiteDatabase, backup: Backup) {
  await db.withTransactionAsync(async () => {
    for (const t of [...names].reverse()) await db.runAsync(`DELETE FROM ${t}`);
    for (const t of names) {
      const cols = TABLES[t];
      const sql = `INSERT INTO ${t} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`;
      for (const row of backup[t]) await db.runAsync(sql, cols.map((c) => row[c]));
    }
  });
}
