import type { SQLiteDatabase } from 'expo-sqlite';

import { coachingState, type CheckInRecord, type Profile } from '@/core/coaching';
import { addDays, type ISODate } from '@/core/dates';
import { nutrientsFor, type Food, type Nutrients, type Serving } from '@/core/food';
import type { WeighIn } from '@/core/trend';

export type StoredFood = Food & { id: number };
export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snacks';
export const MEALS: { value: Meal; label: string }[] = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snacks', label: 'Snacks' },
];
export type LogEntry = { id: number; date: ISODate; meal: Meal; foodId: number | null; name: string; grams: number; nutrients: Nutrients };

// ---- profile -------------------------------------------------------------
export async function getProfile(db: SQLiteDatabase): Promise<Profile | null> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'profile'");
  // Defaults fill fields added after a profile was saved (e.g. steps and training, added in v0.1).
  return row ? { dailySteps: 6500, liftHoursPerWeek: 0, cardioHoursPerWeek: 0, ...JSON.parse(row.value) } : null;
}

export async function saveProfile(db: SQLiteDatabase, profile: Profile) {
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES ('profile', ?)", JSON.stringify(profile));
}

// ---- weights -------------------------------------------------------------
export const listWeights = (db: SQLiteDatabase) => db.getAllAsync<WeighIn>('SELECT date, kg FROM weights ORDER BY date');
export const saveWeight = (db: SQLiteDatabase, date: ISODate, kg: number) =>
  db.runAsync('INSERT OR REPLACE INTO weights (date, kg) VALUES (?, ?)', date, kg);
export const deleteWeight = (db: SQLiteDatabase, date: ISODate) => db.runAsync('DELETE FROM weights WHERE date = ?', date);

// ---- foods ---------------------------------------------------------------
type FoodRow = { id: number; source: Food['source']; source_id: string; barcode: string | null; name: string; brand: string | null; per100g: string; servings: string };
const toFood = (r: FoodRow): StoredFood => ({
  id: r.id,
  source: r.source,
  sourceId: r.source_id,
  barcode: r.barcode ?? undefined,
  name: r.name,
  brand: r.brand ?? undefined,
  per100g: JSON.parse(r.per100g),
  servings: JSON.parse(r.servings),
});

/** Insert or refresh a food (keyed by source + source id) and return its local id. A refresh keeps servings the user added. */
export async function saveFood(db: SQLiteDatabase, f: Food): Promise<number> {
  await db.runAsync(
    `INSERT INTO foods (source, source_id, barcode, name, brand, per100g, servings) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (source, source_id) DO UPDATE SET barcode = excluded.barcode, name = excluded.name, brand = excluded.brand,
       per100g = excluded.per100g`,
    f.source, f.sourceId, f.barcode ?? null, f.name, f.brand ?? null, JSON.stringify(f.per100g), JSON.stringify(f.servings),
  );
  const row = await db.getFirstAsync<{ id: number }>('SELECT id FROM foods WHERE source = ? AND source_id = ?', f.source, f.sourceId);
  return row!.id;
}

/** Add a serving the user defined (e.g. "egg" = 50 g) to a food. */
export async function addServing(db: SQLiteDatabase, food: StoredFood, serving: Serving) {
  await db.runAsync('UPDATE foods SET servings = ? WHERE id = ?', JSON.stringify([...food.servings, serving]), food.id);
}

export async function getFood(db: SQLiteDatabase, id: number) {
  const r = await db.getFirstAsync<FoodRow>('SELECT * FROM foods WHERE id = ?', id);
  return r ? toFood(r) : null;
}

export async function foodByBarcode(db: SQLiteDatabase, code: string) {
  const r = await db.getFirstAsync<FoodRow>("SELECT * FROM foods WHERE ltrim(barcode, '0') = ltrim(?, '0') ORDER BY source = 'custom' DESC LIMIT 1", code);
  return r ? toFood(r) : null;
}

export async function searchLocalFoods(db: SQLiteDatabase, q: string) {
  const like = `%${q.replace(/[%_]/g, '')}%`;
  return (await db.getAllAsync<FoodRow>('SELECT * FROM foods WHERE name LIKE ? OR brand LIKE ? LIMIT 20', like, like)).map(toFood);
}

/** Foods logged recently or often, most recent first. */
export async function recentFoods(db: SQLiteDatabase, order: 'recent' | 'frequent') {
  const by = order === 'recent' ? 'MAX(l.created_at)' : 'COUNT(*)';
  const rows = await db.getAllAsync<FoodRow & { lastGrams: number }>(
    `SELECT f.*, (SELECT grams FROM log_entries WHERE food_id = f.id ORDER BY created_at DESC LIMIT 1) AS lastGrams
     FROM log_entries l JOIN foods f ON f.id = l.food_id GROUP BY f.id ORDER BY ${by} DESC LIMIT 30`,
  );
  return rows.map((r) => ({ ...toFood(r), lastGrams: r.lastGrams }));
}

// ---- log entries ---------------------------------------------------------
type EntryRow = { id: number; date: string; meal: Meal; food_id: number | null; name: string; grams: number; nutrients: string };
const toEntry = (r: EntryRow): LogEntry => ({ id: r.id, date: r.date, meal: r.meal, foodId: r.food_id, name: r.name, grams: r.grams, nutrients: JSON.parse(r.nutrients) });

export async function entriesFor(db: SQLiteDatabase, date: ISODate) {
  return (await db.getAllAsync<EntryRow>('SELECT * FROM log_entries WHERE date = ? ORDER BY created_at', date)).map(toEntry);
}

/** Log an amount of a food; its nutrients are frozen as a snapshot. */
export async function logFood(db: SQLiteDatabase, input: { date: ISODate; meal: Meal; food: StoredFood; grams: number }) {
  const n = nutrientsFor(input.food.per100g, input.grams);
  await db.runAsync(
    'INSERT INTO log_entries (date, meal, created_at, food_id, name, grams, nutrients) VALUES (?, ?, ?, ?, ?, ?, ?)',
    input.date, input.meal, Date.now(), input.food.id, input.food.name, input.grams, JSON.stringify(n),
  );
}

/** Quick add: macros typed in directly, with no food behind them. */
export async function quickAdd(db: SQLiteDatabase, input: { date: ISODate; meal: Meal; nutrients: Nutrients }) {
  await db.runAsync(
    'INSERT INTO log_entries (date, meal, created_at, food_id, name, grams, nutrients) VALUES (?, ?, ?, NULL, ?, 0, ?)',
    input.date, input.meal, Date.now(), 'Quick add', JSON.stringify(input.nutrients),
  );
}

/** Change an entry's meal, amount and nutrient snapshot (editing a logged food or quick add). */
export async function updateEntry(db: SQLiteDatabase, id: number, input: { meal: Meal; grams: number; nutrients: Nutrients }) {
  await db.runAsync('UPDATE log_entries SET meal = ?, grams = ?, nutrients = ? WHERE id = ?', input.meal, input.grams, JSON.stringify(input.nutrients), id);
}

// For entries ticked in the food log. `meal: null` keeps each entry's own meal.
const IN_IDS = 'id IN (SELECT value FROM json_each(?))';
export const deleteEntries = (db: SQLiteDatabase, ids: number[]) => db.runAsync(`DELETE FROM log_entries WHERE ${IN_IDS}`, JSON.stringify(ids));
export const moveEntries = (db: SQLiteDatabase, ids: number[], date: ISODate, meal: Meal | null) =>
  db.runAsync(`UPDATE log_entries SET date = ?, meal = COALESCE(?, meal) WHERE ${IN_IDS}`, date, meal, JSON.stringify(ids));
export const copyEntries = (db: SQLiteDatabase, ids: number[], date: ISODate, meal: Meal | null) =>
  db.runAsync(
    `INSERT INTO log_entries (date, meal, created_at, food_id, name, grams, nutrients)
     SELECT ?, COALESCE(?, meal), ? + id, food_id, name, grams, nutrients FROM log_entries WHERE ${IN_IDS}`,
    date, meal, Date.now(), JSON.stringify(ids),
  );

export async function copyDay(db: SQLiteDatabase, from: ISODate, to: ISODate) {
  await db.runAsync(
    `INSERT INTO log_entries (date, meal, created_at, food_id, name, grams, nutrients)
     SELECT ?, meal, ? + id, food_id, name, grams, nutrients FROM log_entries WHERE date = ?`,
    to, Date.now(), from,
  );
}

// ---- complete days -------------------------------------------------------
export async function isDayComplete(db: SQLiteDatabase, date: ISODate) {
  const r = await db.getFirstAsync<{ complete: number }>('SELECT complete FROM day_status WHERE date = ?', date);
  return r ? r.complete === 1 : true;
}
export const setDayComplete = (db: SQLiteDatabase, date: ISODate, complete: boolean) =>
  db.runAsync('INSERT OR REPLACE INTO day_status (date, complete) VALUES (?, ?)', date, complete ? 1 : 0);

// ---- coaching ------------------------------------------------------------
export async function listCheckins(db: SQLiteDatabase): Promise<CheckInRecord[]> {
  const rows = await db.getAllAsync<{ week_start: string; expenditure: number; target: string }>('SELECT * FROM checkins ORDER BY week_start');
  return rows.map((r) => ({ weekStart: r.week_start, expenditure: r.expenditure, target: JSON.parse(r.target) }));
}

/** Compute today's coaching state from the database, saving a new check-in when one is due. */
export async function loadCoaching(db: SQLiteDatabase, today: ISODate, force = false) {
  const profile = await getProfile(db);
  if (!profile) return null;
  const since = addDays(today, -60);
  const [weighIns, checkins, entryRows, incomplete] = await Promise.all([
    listWeights(db),
    listCheckins(db),
    db.getAllAsync<{ date: string; nutrients: string }>('SELECT date, nutrients FROM log_entries WHERE date >= ?', since),
    db.getAllAsync<{ date: string }>('SELECT date FROM day_status WHERE complete = 0 AND date >= ?', since),
  ]);
  const entries = entryRows.map((r) => ({ date: r.date, kcal: (JSON.parse(r.nutrients) as Nutrients).kcal }));
  const state = coachingState({ profile, weighIns, entries, incompleteDates: incomplete.map((r) => r.date), checkins, today, force });
  if (state?.newCheckIn) {
    const c = state.newCheckIn;
    await db.runAsync('INSERT OR REPLACE INTO checkins (week_start, expenditure, target) VALUES (?, ?, ?)', c.weekStart, c.expenditure, JSON.stringify(c.target));
  }
  return state && { ...state, profile, weighIns, checkins: state.newCheckIn ? [...checkins.filter((c) => c.weekStart !== today), state.newCheckIn] : checkins };
}
