import { daysBetween, isoToDate, minutesBetween } from '@fleet-manager/shared';

const thousands = new Intl.NumberFormat('en-GB');
const litres = new Intl.NumberFormat('en-GB', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export const formatNumber = (value: number) => thousands.format(Math.round(value));
export const formatKm = (value: number) => `${formatNumber(value)} km`;
export const formatLitres = (millilitres: number) => `${litres.format(millilitres / 1000)} l`;
export const formatPer100 = (value: number | null) => (value === null ? '–' : value.toFixed(1));
/** Costs per kilometre are fractions of a cent apart, so they keep one decimal. */
export const formatPerKm = (cents: number | null) =>
  cents === null ? '–' : `${cents.toFixed(1)} ct`;

function format(iso: string, options: Intl.DateTimeFormatOptions): string {
  return isoToDate(iso).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });
}

export const formatDate = (iso: string) =>
  format(iso, { day: 'numeric', month: 'short', year: 'numeric' });
export const formatDay = (iso: string) => format(iso, { day: 'numeric', month: 'short' });
export const formatWeekday = (iso: string) =>
  format(iso, { weekday: 'short', day: 'numeric', month: 'short' });
export const formatMonth = (month: string) => format(`${month}-01`, { month: 'short' });
export const formatMonthLong = (month: string) =>
  format(`${month}-01`, { month: 'long', year: 'numeric' });
export const timeOf = (isoTime: string) => isoTime.slice(11, 16);

/** "today 14:00", "tomorrow 07:30" or "Mon, 28 Dec 08:00". */
export function formatMoment(isoTime: string, now: string): string {
  const day = isoTime.slice(0, 10);
  const distance = daysBetween(now.slice(0, 10), day);
  const names: Record<string, string> = { '-1': 'yesterday', '0': 'today', '1': 'tomorrow' };
  return `${names[distance] ?? formatWeekday(day)} ${timeOf(isoTime)}`;
}

export function formatPeriod(from: string, to: string): string {
  const sameDay = from.slice(0, 10) === to.slice(0, 10);
  return `${formatDay(from)} ${timeOf(from)} – ${sameDay ? '' : `${formatDay(to)} `}${timeOf(to)}`;
}

export function formatDuration(from: string, to: string): string {
  const minutes = minutesBetween(from, to);
  const hours = Math.floor(minutes / 60);
  if (hours >= 48) return `${Math.floor(hours / 24)} days`;
  return hours > 0 ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}

/** "3 days over" or "in 12 days", and the same for kilometres. */
export function formatLeft(value: number, unit: 'days' | 'km'): string {
  if (value === 0 && unit === 'days') return 'today';
  const amount = formatNumber(Math.abs(value));
  const name = unit === 'days' && Math.abs(value) === 1 ? 'day' : unit;
  return value < 0 ? `${amount} ${name} over` : `in ${amount} ${name}`;
}
