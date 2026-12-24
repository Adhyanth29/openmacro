import type { SQLiteDatabase } from 'expo-sqlite';

// The latest stable release (GitHub leaves pre-releases out). Public repo, so no sign-in or key is needed.
const LATEST = 'https://api.github.com/repos/Adhyanth29/openmacro/releases/latest';
const DAY_MS = 24 * 60 * 60 * 1000;

export type Update = { version: string; url: string };
type Cached = { checkedAt: number; version?: string; url?: string };

/** Is release tag "v0.2.0" newer than app version "0.1.0"? Compares major.minor.patch; suffixes like "-beta" are ignored. */
export function isNewer(tag: string, current: string) {
  const parts = (v: string) => v.replace(/^v/, '').split('-')[0].split('.').map(Number);
  const [a, b] = [parts(tag), parts(current)];
  for (let i = 0; i < 3; i++) {
    const d = (a[i] || 0) - (b[i] || 0);
    if (d) return d > 0;
  }
  return false;
}

/** Asks GitHub for the latest release at most once a day (the answer is kept in settings) and returns it if it's newer. */
export async function checkForUpdate(db: SQLiteDatabase, current: string, now = Date.now(), fetchFn: typeof fetch = fetch): Promise<Update | null> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'update_check'");
  let cached: Cached | null = row ? JSON.parse(row.value) : null;
  if (!cached || now - cached.checkedAt > DAY_MS) {
    try {
      const res = await fetchFn(LATEST, { headers: { Accept: 'application/vnd.github+json' } });
      const r = res.ok ? await res.json() : null;
      cached = { checkedAt: now, version: r?.tag_name, url: r?.html_url };
      await db.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES ('update_check', ?)", JSON.stringify(cached));
    } catch {
      // offline: keep the last answer and try again next launch
    }
  }
  return cached?.version && cached.url && isNewer(cached.version, current) ? { version: cached.version, url: cached.url } : null;
}
