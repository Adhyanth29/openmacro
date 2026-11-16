/** Dates are ISO calendar days ('YYYY-MM-DD'), never timestamps, so time zones can't shift them. */
export type ISODate = string;

const DAY_MS = 86_400_000;

export function dayNumber(date: ISODate): number {
  return Date.parse(date + 'T00:00:00Z') / DAY_MS;
}

export function addDays(date: ISODate, days: number): ISODate {
  return new Date((dayNumber(date) + days) * DAY_MS).toISOString().slice(0, 10);
}

/** Today's calendar date on this device (local time, not UTC). */
export function localToday(now = new Date()): ISODate {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
