import { addDays } from './dates';
import { estimateExpenditure, KCAL_PER_KG } from './expenditure';

// Deterministic RNG (mulberry32) + Box-Muller, so the test is reproducible.
function rng(seed: number) {
  let a = seed;
  const uniform = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform());
  return { uniform, normal };
}

const TRUE_TDEE = 2500;
const START = '2026-01-01';

/** Estimates at the given days for one simulated dieter. */
function simulate(seed: number, checkpoints: number[]): number[] {
  const r = rng(seed);
  const weighIns = [];
  const intakes = [];
  let fat = 85;
  const results: number[] = [];
  for (let day = 0; day < Math.max(...checkpoints); day++) {
    const date = addDays(START, day);
    const kcal = 2000 + 300 * r.normal();
    fat += (kcal - TRUE_TDEE) / KCAL_PER_KG;
    const glycogen = -1 * (1 - Math.exp(-day / 3)); // 1 kg water/glycogen drop at diet start
    if (r.uniform() > 0.15) weighIns.push({ date, kg: fat + glycogen + 0.75 * r.normal() });
    if (r.uniform() > 0.15) intakes.push({ date, kcal });
    if (checkpoints.includes(day + 1)) {
      results.push(estimateExpenditure({ weighIns, intakes, prior: 2200, today: date }));
    }
  }
  return results;
}

const quantile = (xs: number[], q: number) => [...xs].sort((a, b) => a - b)[Math.floor(q * (xs.length - 1))];

describe('estimateExpenditure on 200 simulated dieters (true TDEE 2500, prior 2200)', () => {
  const runs = Array.from({ length: 200 }, (_, seed) => simulate(seed + 1, [28, 42, 56]));
  const errors = (k: number) => runs.map((r) => r[k] - TRUE_TDEE);

  it('median absolute error is at most 150 kcal by day 28', () => {
    expect(quantile(errors(0).map(Math.abs), 0.5)).toBeLessThanOrEqual(150);
  });

  // The 42-day window caps the data, so accuracy stops improving after day 42:
  // weight noise 0.75 kg + intake noise 300 kcal give an analytic SD of ~80 kcal (p90 ~130).
  // Days 1-42 also contain the glycogen drop, which biases early estimates up by ~50-80 kcal.
  it('90% of estimates are within 175 kcal by day 42', () => {
    expect(quantile(errors(1).map(Math.abs), 0.9)).toBeLessThanOrEqual(175);
  });

  it('90% of estimates are within 130 kcal by day 56, with mean bias under 30 kcal', () => {
    const e = errors(2);
    expect(quantile(e.map(Math.abs), 0.9)).toBeLessThanOrEqual(130);
    expect(Math.abs(e.reduce((a, b) => a + b, 0) / e.length)).toBeLessThanOrEqual(30);
  });
});
