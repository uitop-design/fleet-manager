/**
 * Calendar dates are `2026-12-23` and wall-clock times `2026-12-23T10:40`, both without a time
 * zone: a trip at 08:00 is at 08:00 on the depot clock. Arithmetic runs in UTC on those strings,
 * and because the formats sort alphabetically they can be compared with `<` and `>`.
 */
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const DAY_MS = 86_400_000;

export function isoToDate(iso: string): Date {
  return new Date(iso.length === 10 ? `${iso}T00:00:00Z` : `${iso}:00Z`);
}

export function dateToIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function dateToIsoTime(date: Date): string {
  return date.toISOString().slice(0, 16);
}

export function isIsoDate(value: string): boolean {
  if (!DATE.test(value)) return false;
  const date = isoToDate(value);
  return !Number.isNaN(date.getTime()) && dateToIso(date) === value;
}

export function isIsoTime(value: string): boolean {
  if (!DATE_TIME.test(value)) return false;
  const date = isoToDate(value);
  return !Number.isNaN(date.getTime()) && dateToIsoTime(date) === value;
}

export const dayOf = (isoTime: string): string => isoTime.slice(0, 10);
export const monthOf = (iso: string): string => iso.slice(0, 7);

export function addDays(iso: string, days: number): string {
  return dateToIso(new Date(isoToDate(iso).getTime() + days * DAY_MS));
}

export function addMinutes(isoTime: string, minutes: number): string {
  return dateToIsoTime(new Date(isoToDate(isoTime).getTime() + minutes * 60_000));
}

/** Keeps the day of month where possible: 31 January plus one month is the last of February. */
export function addMonths(iso: string, months: number): string {
  const date = isoToDate(iso);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, last));
  return dateToIso(date);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((isoToDate(to).getTime() - isoToDate(from).getTime()) / DAY_MS);
}

export function minutesBetween(from: string, to: string): number {
  return Math.round((isoToDate(to).getTime() - isoToDate(from).getTime()) / 60_000);
}

/** Monday of the week the date falls in. */
export function weekStart(iso: string): string {
  return addDays(iso, -((isoToDate(iso).getUTCDay() + 6) % 7));
}

/** Every `YYYY-MM` touched by the range, both ends included. */
export function monthsInRange(from: string, to: string): string[] {
  const months: string[] = [];
  for (let day = `${monthOf(from)}-01`; day <= to; day = addMonths(day, 1)) {
    months.push(monthOf(day));
  }
  return months;
}
