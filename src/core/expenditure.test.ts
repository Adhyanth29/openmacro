import { addDays } from './dates';
import { estimateExpenditure, priorExpenditure } from './expenditure';

const male80 = { sex: 'male' as const, kg: 80, cm: 180, age: 30 };
const none = { dailySteps: 3000, liftHoursPerWeek: 0, cardioHoursPerWeek: 0 };

describe('priorExpenditure', () => {
  it('is BMR x 1.3 for someone who sits all day and does not train', () => {
    // Mifflin-St Jeor BMR = 10*80 + 6.25*180 - 5*30 + 5 = 1780; x1.3 = 2314
    expect(priorExpenditure({ ...male80, ...none })).toBeCloseTo(2314, 1);
  });

  it('adds walking, lifting and cardio on top (worked example)', () => {
    // steps: 7k extra x 0.375 kcal/kg x 80 = 210; training: 0.75 x 80 x (2.5 x 3 h + 5 x 1 h) / 7 = 107.14
    expect(priorExpenditure({ ...male80, dailySteps: 10000, liftHoursPerWeek: 3, cardioHoursPerWeek: 1 })).toBeCloseTo(2631.14, 1);
  });

  it('never exceeds 1.9 x BMR, however much training is reported', () => {
    // uncapped: 2314 + 0.75 x 80 x 5 x 30 / 7 = 3599.7; cap = 1.9 x 1780 = 3382
    expect(priorExpenditure({ ...male80, ...none, cardioHoursPerWeek: 30 })).toBeCloseTo(3382, 1);
  });

  it('uses the female constant', () => {
    // BMR = 600 + 1031.25 - 125 - 161 = 1345.25; x1.3 = 1748.83; 1k extra steps x 0.375 x 60 = 22.5
    expect(priorExpenditure({ sex: 'female', kg: 60, cm: 165, age: 25, ...none, dailySteps: 4000 })).toBeCloseTo(1771.33, 1);
  });

  it('uses lean mass (Katch-McArdle) when body fat is known', () => {
    // BMR = 370 + 21.6 x 64 = 1752.4; x1.3 = 2278.12; + 210 + 107.14
    expect(priorExpenditure({ ...male80, bodyFatPct: 20, dailySteps: 10000, liftHoursPerWeek: 3, cardioHoursPerWeek: 1 })).toBeCloseTo(2595.26, 1);
  });
});

const START = '2026-01-01';
const days = (n: number) => Array.from({ length: n }, (_, i) => addDays(START, i));

describe('estimateExpenditure', () => {
  it('returns the prior until there are 5 weigh-ins spanning 10 days', () => {
    const d = days(9);
    const est = estimateExpenditure({
      weighIns: d.map((date) => ({ date, kg: 80 })),
      intakes: d.map((date) => ({ date, kcal: 3000 })),
      prior: 2200,
      today: d[8],
    });
    expect(est).toBe(2200);
  });

  it('converges toward intake when weight is flat for 42 days', () => {
    const d = days(42);
    const est = estimateExpenditure({
      weighIns: d.map((date) => ({ date, kg: 80 })),
      intakes: d.map((date) => ({ date, kcal: 2500 })),
      prior: 2200,
      today: d[41],
    });
    // Hand-computed inverse-variance blend: 2500 - 300 * 0.0644 = 2480.7
    expect(est).toBeCloseTo(2480.7, 0);
  });

  it('subtracts 7700 kcal per kg of weight lost', () => {
    const d = days(42);
    const est = estimateExpenditure({
      weighIns: d.map((date, i) => ({ date, kg: 80 - i * 0.05 })), // -0.05 kg/day = -385 kcal/day
      intakes: d.map((date) => ({ date, kcal: 2115 })),
      prior: 2200,
      today: d[41],
    });
    // raw = 2115 + 385 = 2500, blended with the 2200 prior exactly as in the flat-weight case
    expect(est).toBeCloseTo(2480.7, 0);
  });

  it('ignores logs older than 42 days', () => {
    const d = days(84);
    const est = estimateExpenditure({
      weighIns: d.map((date) => ({ date, kg: 80 })),
      intakes: d.map((date, i) => ({ date, kcal: i < 42 ? 4000 : 2500 })),
      prior: 2200,
      today: d[83],
    });
    expect(est).toBeCloseTo(2480.7, 0);
  });
});

describe('estimateExpenditure data hygiene', () => {
  it('counts one weigh-in per date', () => {
    const est = estimateExpenditure({
      weighIns: [
        ...Array(4).fill({ date: '2026-01-01', kg: 80 }),
        { date: '2026-01-11', kg: 79 },
      ],
      intakes: days(11).slice(4).map((date) => ({ date, kcal: 2200 })),
      prior: 2200,
      today: '2026-01-11',
    });
    expect(est).toBe(2200); // only 2 distinct weigh-in dates: not enough data
  });

  it('only uses intake from days inside the weigh-in span', () => {
    const d = days(42);
    const est = estimateExpenditure({
      weighIns: d.slice(0, 12).map((date) => ({ date, kg: 80 })),
      intakes: d.slice(35).map((date) => ({ date, kcal: 3500 })),
      prior: 2200,
      today: d[41],
    });
    expect(est).toBe(2200);
  });
});
