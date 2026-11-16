import { coachingState, dailyIntakes, type Profile } from './coaching';

const profile: Profile = { sex: 'male', birthYear: 1996, cm: 180, dailySteps: 10000, liftHoursPerWeek: 3, cardioHoursPerWeek: 1, goalRate: -0.005, unit: 'kg' };

describe('dailyIntakes', () => {
  it('sums calories per date, leaving out today and days marked incomplete', () => {
    const entries = [
      { date: '2026-03-01', kcal: 500 },
      { date: '2026-03-01', kcal: 700 },
      { date: '2026-03-02', kcal: 900 },
      { date: '2026-03-03', kcal: 300 },
    ];
    expect(dailyIntakes(entries, ['2026-03-02'], '2026-03-03')).toEqual([{ date: '2026-03-01', kcal: 1200 }]);
  });
});

describe('coachingState', () => {
  const base = { profile, entries: [], incompleteDates: [], weighIns: [{ date: '2026-03-01', kg: 80 }] };

  it('has nothing to coach before the first weigh-in', () => {
    expect(coachingState({ ...base, weighIns: [], checkins: [], today: '2026-03-01' })).toBeNull();
  });

  it('makes the first check-in from the prior on day one', () => {
    // Age 30 in 2026: prior = 2631.14 (see expenditure.test.ts); target = 2631.14 - 0.005 x 80 x 1100 = 2191.14
    const s = coachingState({ ...base, checkins: [], today: '2026-03-01' })!;
    expect(s.expenditure).toBeCloseTo(2631.14, 1);
    expect(s.newCheckIn?.weekStart).toBe('2026-03-01');
    expect(s.target.kcal).toBeCloseTo(2191.14, 1);
  });

  it('uses body fat from the profile for the day-one estimate', () => {
    // Katch-McArdle worked example in expenditure.test.ts
    const s = coachingState({ ...base, profile: { ...profile, bodyFatPct: 20 }, checkins: [], today: '2026-03-01' })!;
    expect(s.expenditure).toBeCloseTo(2595.26, 1);
  });

  it('keeps the current target mid-week', () => {
    const first = coachingState({ ...base, checkins: [], today: '2026-03-01' })!.newCheckIn!;
    const s = coachingState({ ...base, checkins: [first], today: '2026-03-04' })!;
    expect(s.newCheckIn).toBeUndefined();
    expect(s.target).toEqual(first.target);
  });

  it('checks in again after 7 days, moving at most 150 kcal', () => {
    const first = { weekStart: '2026-03-01', expenditure: 2759, target: { kcal: 1800, proteinG: 0, fatG: 0, carbG: 0, floorApplied: false } };
    const s = coachingState({ ...base, checkins: [first], today: '2026-03-08' })!;
    expect(s.newCheckIn?.weekStart).toBe('2026-03-08');
    expect(s.target.kcal).toBe(1950);
  });

  it('caps a forced re-check-in against last week, not against itself', () => {
    const lastWeek = { weekStart: '2026-02-22', expenditure: 2759, target: { kcal: 2000, proteinG: 0, fatG: 0, carbG: 0, floorApplied: false } };
    const todayFirst = { ...lastWeek, weekStart: '2026-03-01', target: { ...lastWeek.target, kcal: 2150 } };
    const s = coachingState({ ...base, profile: { ...profile, goalRate: 0.005 }, checkins: [lastWeek, todayFirst], today: '2026-03-01', force: true })!;
    expect(s.target.kcal).toBe(2150);
  });

  it('checks in on demand when forced', () => {
    const first = coachingState({ ...base, checkins: [], today: '2026-03-01' })!.newCheckIn!;
    expect(coachingState({ ...base, checkins: [first], today: '2026-03-02', force: true })!.newCheckIn?.weekStart).toBe('2026-03-02');
  });
});
