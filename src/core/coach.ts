import { KCAL_PER_KG, type Sex } from './expenditure';

export type Target = { kcal: number; proteinG: number; fatG: number; carbG: number; floorApplied: boolean };

const MAX_WEEKLY_CHANGE = 150; // kcal
const MAX_RATE = 0.01; // fraction of body weight per week
const FLOOR: Record<Sex, number> = { female: 1200, male: 1500 };

/** The weekly check-in: a new target from expenditure and goal rate (signed fraction of body weight per week). */
export function checkIn(input: {
  expenditure: number;
  goalRate: number;
  kg: number;
  cm: number;
  sex: Sex;
  previousKcal?: number;
}): Target {
  const rate = Math.max(-MAX_RATE, Math.min(MAX_RATE, input.goalRate));
  let kcal = input.expenditure + (rate * input.kg * KCAL_PER_KG) / 7;
  if (input.previousKcal !== undefined) {
    kcal = Math.max(input.previousKcal - MAX_WEEKLY_CHANGE, Math.min(input.previousKcal + MAX_WEEKLY_CHANGE, kcal));
  }
  const floorApplied = kcal < FLOOR[input.sex];
  if (floorApplied) kcal = FLOOR[input.sex];

  const m = input.cm / 100;
  const proteinKg = input.kg / m ** 2 > 30 ? 25 * m ** 2 : input.kg;
  const proteinG = proteinKg * (rate < 0 ? 2.0 : 1.8);
  const fatG = Math.max((0.3 * kcal) / 9, 0.6 * proteinKg);
  const carbG = Math.max(0, (kcal - 4 * proteinG - 9 * fatG) / 4);
  return { kcal, proteinG, fatG, carbG, floorApplied };
}
