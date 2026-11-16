import { trendWeights } from './trend';

describe('trendWeights', () => {
  it('starts at the first weigh-in', () => {
    expect(trendWeights([{ date: '2026-01-01', kg: 80 }])).toEqual([{ date: '2026-01-01', kg: 80 }]);
  });

  it('moves 10% toward a next-day weigh-in', () => {
    const t = trendWeights([
      { date: '2026-01-01', kg: 80 },
      { date: '2026-01-02', kg: 81 },
    ]);
    expect(t[1].kg).toBeCloseTo(80.1, 6);
  });

  it('moves further after a gap, as if each missed day had been weighed at the new value', () => {
    const t = trendWeights([
      { date: '2026-01-01', kg: 80 },
      { date: '2026-01-04', kg: 81 },
    ]);
    // 1 - 0.9^3 = 0.271
    expect(t[1].kg).toBeCloseTo(80.271, 6);
  });

  it('sorts unordered input by date', () => {
    const t = trendWeights([
      { date: '2026-01-02', kg: 81 },
      { date: '2026-01-01', kg: 80 },
    ]);
    expect(t.map((p) => p.date)).toEqual(['2026-01-01', '2026-01-02']);
  });
});

describe('trendWeights with several weigh-ins on one date', () => {
  it('counts only the last one for that date', () => {
    const t = trendWeights([
      { date: '2026-01-01', kg: 80 },
      { date: '2026-01-01', kg: 90 },
    ]);
    expect(t).toEqual([{ date: '2026-01-01', kg: 90 }]);
  });
});
