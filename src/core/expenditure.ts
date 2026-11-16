import { dayNumber, type ISODate } from './dates';
import { onePerDate, type WeighIn } from './trend';

export type Sex = 'male' | 'female';
export type Activity = {
  /** Average daily steps, not counting workouts. */
  dailySteps: number;
  liftHoursPerWeek: number;
  cardioHoursPerWeek: number;
};
export type BodyStats = Activity & { sex: Sex; kg: number; cm: number; age: number; bodyFatPct?: number };

// Constants reviewed against the Adult Compendium of Physical Activities and free-living PAL data (see docs/adr/0003).
const BASE_FACTOR = 1.3; // BMR x 1.3: digesting food plus everyday movement at ~3,000 steps
const BASE_STEPS = 3000;
const KCAL_PER_KG_PER_1000_STEPS = 0.375; // net walking ~0.5 kcal/kg/km at a 0.75 m stride
const LIFT_NET_MET = 2.5; // resistance training ~3.5 MET averaged over a session incl. rest, minus resting 1 MET
const CARDIO_NET_MET = 5; // typical cardio ~6 MET, minus resting 1 MET
const EXERCISE_CREDIT = 0.75; // people over-report training, and part of its burn is offset by moving less afterwards
const MAX_FACTOR = 1.9; // no starting estimate above 1.9 x BMR

/**
 * The prior: expenditure guessed from body stats, daily steps and weekly training.
 * BMR is Katch-McArdle (from lean mass) when body fat is known, else Mifflin-St Jeor.
 */
export function priorExpenditure(s: BodyStats): number {
  const bmr =
    s.bodyFatPct !== undefined
      ? 370 + 21.6 * s.kg * (1 - s.bodyFatPct / 100)
      : 10 * s.kg + 6.25 * s.cm - 5 * s.age + (s.sex === 'male' ? 5 : -161);
  const walking = (Math.max(0, s.dailySteps - BASE_STEPS) / 1000) * KCAL_PER_KG_PER_1000_STEPS * s.kg;
  const training = (EXERCISE_CREDIT * s.kg * (LIFT_NET_MET * s.liftHoursPerWeek + CARDIO_NET_MET * s.cardioHoursPerWeek)) / 7;
  return Math.min(MAX_FACTOR * bmr, bmr * BASE_FACTOR + walking + training);
}

export type Intake = { date: ISODate; kcal: number };

export const KCAL_PER_KG = 7700;
const WINDOW_DAYS = 42;
const PRIOR_SD = 300; // kcal
const WEIGHT_NOISE_SD = 0.7; // kg, day-to-day water swing
const INTAKE_NOISE_SD = 250; // kcal, day-to-day logging/intake swing

/**
 * Expenditure from the last 42 days, recomputed from scratch (see docs/adr/0002):
 * OLS slope of raw weigh-ins -> kcal, subtracted from mean intake on complete days,
 * blended with the prior by inverse variance.
 * `intakes` must contain complete days only.
 */
export function estimateExpenditure(input: {
  weighIns: WeighIn[];
  intakes: Intake[];
  prior: number;
  today: ISODate;
}): number {
  const end = dayNumber(input.today);
  const inWindow = (date: ISODate) => end - dayNumber(date) < WINDOW_DAYS && dayNumber(date) <= end;
  const weights = onePerDate(input.weighIns.filter((w) => inWindow(w.date)));
  const t = weights.map((w) => dayNumber(w.date));
  const span = t.length ? t[t.length - 1] - t[0] : 0;
  // Intake only counts where the weight change was measured.
  const intakes = input.intakes.filter((i) => dayNumber(i.date) >= t[0] && dayNumber(i.date) <= t[t.length - 1]);

  // shortcut: with < 7 complete days the intake mean is too thin; a 50%-of-window rule may be better once real data exists.
  if (weights.length < 5 || span < 10 || intakes.length < 7) return input.prior;

  const tMean = mean(t);
  const wMean = mean(weights.map((w) => w.kg));
  let sxy = 0;
  let sxx = 0;
  weights.forEach((w, i) => {
    sxy += (t[i] - tMean) * (w.kg - wMean);
    sxx += (t[i] - tMean) ** 2;
  });
  const slopeKgPerDay = sxy / sxx;

  const raw = mean(intakes.map((i) => i.kcal)) - slopeKgPerDay * KCAL_PER_KG;
  const varRaw = (KCAL_PER_KG * WEIGHT_NOISE_SD) ** 2 / sxx + INTAKE_NOISE_SD ** 2 / intakes.length;
  const wPrior = 1 / PRIOR_SD ** 2;
  const wRaw = 1 / varRaw;
  return (input.prior * wPrior + raw * wRaw) / (wPrior + wRaw);
}

function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}
