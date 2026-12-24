import type { SQLiteDatabase } from 'expo-sqlite';

import { checkForUpdate, isNewer } from './updates';

describe('isNewer', () => {
  it.each([
    ['v0.2.0', '0.1.0', true],
    ['v0.1.1', '0.1.0', true],
    ['v1.0.0', '0.9.9', true],
    ['v0.10.0', '0.9.0', true],
    ['v0.1.0', '0.1.0', false],
    ['v0.1.0', '0.2.0', false],
    ['v0.2.0-beta', '0.1.0', true],
  ])('%s vs app %s → %s', (tag, current, expected) => {
    expect(isNewer(tag, current)).toBe(expected);
  });
});

describe('checkForUpdate', () => {
  /** In-memory stand-in for the settings table. */
  function fakeDb() {
    let value: string | null = null;
    return {
      getFirstAsync: async () => (value === null ? null : { value }),
      runAsync: async (_sql: string, v: string) => void (value = v),
    } as unknown as SQLiteDatabase;
  }
  const release = (tag: string) => {
    const fetch = jest.fn(async () => ({ ok: true, json: async () => ({ tag_name: tag, html_url: `https://github.com/r/${tag}` }) }) as unknown as Response);
    return fetch as unknown as typeof globalThis.fetch & jest.Mock;
  };

  it('reports a newer release and asks GitHub at most once a day', async () => {
    const db = fakeDb();
    const fetch = release('v0.2.0');
    const day0 = 1_000_000_000_000;
    expect(await checkForUpdate(db, '0.1.0', day0, fetch)).toEqual({ version: 'v0.2.0', url: 'https://github.com/r/v0.2.0' });
    expect(await checkForUpdate(db, '0.1.0', day0 + 60_000, fetch)).toEqual({ version: 'v0.2.0', url: 'https://github.com/r/v0.2.0' });
    expect(fetch).toHaveBeenCalledTimes(1);
    await checkForUpdate(db, '0.1.0', day0 + 25 * 3600_000, fetch);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('says nothing when the app is up to date or GitHub is unreachable', async () => {
    expect(await checkForUpdate(fakeDb(), '0.2.0', 0, release('v0.2.0'))).toBeNull();
    const offline = jest.fn(async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    expect(await checkForUpdate(fakeDb(), '0.1.0', 0, offline)).toBeNull();
  });
});
