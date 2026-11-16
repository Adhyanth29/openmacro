import { parseBackup } from './backup';

const valid = {
  app: 'openmacro',
  version: 1,
  tables: { weights: [{ date: '2026-03-01', kg: 80 }], settings: [{ key: 'profile', value: '{}' }] },
};

describe('parseBackup', () => {
  it('accepts an OpenMacro backup and fills missing tables with empty lists', () => {
    const b = parseBackup(JSON.stringify(valid));
    expect(b.weights).toEqual([{ date: '2026-03-01', kg: 80 }]);
    expect(b.foods).toEqual([]);
  });

  it('drops columns it does not know', () => {
    const b = parseBackup(JSON.stringify({ ...valid, tables: { weights: [{ date: '2026-03-01', kg: 80, evil: 'x' }] } }));
    expect(b.weights).toEqual([{ date: '2026-03-01', kg: 80 }]);
  });

  it.each([
    ['not JSON', 'nope'],
    ['another app', JSON.stringify({ ...valid, app: 'other' })],
    ['a newer version', JSON.stringify({ ...valid, version: 2 })],
    ['a table that is not a list', JSON.stringify({ ...valid, tables: { weights: {} } })],
    ['a JSON column that is not JSON', JSON.stringify({ ...valid, tables: { checkins: [{ week_start: '2026-03-01', expenditure: 2500, target: 'nope' }] } })],
    ['a number column that is text', JSON.stringify({ ...valid, tables: { weights: [{ date: '2026-03-01', kg: 'heavy' }] } })],
    ['tables set to null', JSON.stringify({ ...valid, tables: null })],
    ['a value that is an object', JSON.stringify({ ...valid, tables: { weights: [{ date: { $gt: 1 }, kg: 80 }] } })],
  ])('rejects %s', (_, text) => {
    expect(() => parseBackup(text)).toThrow();
  });
});
