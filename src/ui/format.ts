import { kgToLb } from '@/core/units';
import type { Meal } from '@/db/repo';

export const fmtWeight = (kg: number, unit: 'kg' | 'lb', digits = 1) => `${(unit === 'lb' ? kgToLb(kg) : kg).toFixed(digits)} ${unit}`;
export const fmtKcal = (kcal: number) => `${Math.round(kcal).toLocaleString()} kcal`;

export function mealForNow(now = new Date()): Meal {
  const h = now.getHours();
  return h < 11 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snacks';
}
