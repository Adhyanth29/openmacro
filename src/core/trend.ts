import { dayNumber, type ISODate } from './dates';

export type WeighIn = { date: ISODate; kg: number };

const ALPHA = 0.1;

/** One weigh-in per date (the last one given wins), sorted by date. */
export function onePerDate(weighIns: WeighIn[]): WeighIn[] {
  const byDate = new Map(weighIns.map((w) => [w.date, w]));
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Trend weight: an exponential moving average of weigh-ins, for display only (see docs/adr/0002). */
export function trendWeights(weighIns: WeighIn[]): WeighIn[] {
  const sorted = onePerDate(weighIns);
  const out: WeighIn[] = [];
  for (const w of sorted) {
    const prev = out[out.length - 1];
    if (!prev) {
      out.push({ ...w });
      continue;
    }
    const alpha = 1 - (1 - ALPHA) ** (dayNumber(w.date) - dayNumber(prev.date));
    out.push({ date: w.date, kg: prev.kg + alpha * (w.kg - prev.kg) });
  }
  return out;
}
