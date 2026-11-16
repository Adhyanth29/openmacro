import { checkIn, type Target } from './coach';
import { dayNumber, type ISODate } from './dates';
import { estimateExpenditure, priorExpenditure, type Activity, type Intake, type Sex } from './expenditure';
import { trendWeights, type WeighIn } from './trend';

export type Profile = Activity & { sex: Sex; birthYear: number; cm: number; goalRate: number; unit: 'kg' | 'lb'; bodyFatPct?: number };
export type CheckInRecord = { weekStart: ISODate; expenditure: number; target: Target };

/** Calories per complete day. Today is never complete yet; days the user marked incomplete are skipped. */
export function dailyIntakes(entries: { date: ISODate; kcal: number }[], incompleteDates: ISODate[], today: ISODate): Intake[] {
  const skip = new Set([...incompleteDates, today]);
  const byDate = new Map<ISODate, number>();
  for (const e of entries) {
    if (!skip.has(e.date) && e.date < today) byDate.set(e.date, (byDate.get(e.date) ?? 0) + e.kcal);
  }
  return [...byDate].map(([date, kcal]) => ({ date, kcal })).sort((a, b) => a.date.localeCompare(b.date));
}

/** Everything the dashboard needs, plus a new check-in to save when one is due (weekly, or forced). */
export function coachingState(input: {
  profile: Profile;
  weighIns: WeighIn[];
  entries: { date: ISODate; kcal: number }[];
  incompleteDates: ISODate[];
  checkins: CheckInRecord[];
  today: ISODate;
  force?: boolean;
}) {
  const trend = trendWeights(input.weighIns);
  const trendKg = trend[trend.length - 1]?.kg;
  if (trendKg === undefined) return null;

  const { profile, today } = input;
  const age = Number(today.slice(0, 4)) - profile.birthYear;
  const prior = priorExpenditure({ ...profile, age, kg: trendKg });
  const intakes = dailyIntakes(input.entries, input.incompleteDates, today);
  const expenditure = estimateExpenditure({ weighIns: input.weighIns, intakes, prior, today });

  // A forced re-check-in replaces today's record, so it must be capped against the week before, not itself.
  const history = input.force ? input.checkins.filter((c) => c.weekStart !== today) : input.checkins;
  const last = history[history.length - 1];
  const due = input.force || !last || dayNumber(today) - dayNumber(last.weekStart) >= 7;
  const newCheckIn: CheckInRecord | undefined = due
    ? { weekStart: today, expenditure, target: checkIn({ ...profile, kg: trendKg, expenditure, previousKcal: last?.target.kcal }) }
    : undefined;

  return { trend, trendKg, expenditure, prior, completeDays: intakes.length, newCheckIn, target: (newCheckIn ?? last).target };
}
