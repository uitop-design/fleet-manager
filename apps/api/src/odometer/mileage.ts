export interface Reading {
  date: string;
  value: number;
}

/**
 * Kilometres driven between two days, both included: the last reading in the range minus the last
 * one before it. A vehicle that joined later counts from its first reading.
 */
export function distanceBetween(readings: readonly Reading[], from: string, to: string): number {
  let before: number | null = null;
  let first: number | null = null;
  let last: number | null = null;
  for (const { date, value } of readings) {
    if (date > to) continue;
    if (date < from) {
      before = Math.max(before ?? 0, value);
      continue;
    }
    first = Math.min(first ?? value, value);
    last = Math.max(last ?? 0, value);
  }
  return last === null ? 0 : last - (before ?? first ?? last);
}
