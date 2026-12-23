import { dateToIso, dateToIsoTime, isoToDate } from '@fleet-manager/shared';

/** DATE and TIMESTAMP columns come back as UTC; these keep them as plain wall-clock strings. */
export const toDb = (iso: string): Date => isoToDate(iso);
export const fromDbDate = (date: Date): string => dateToIso(date);
export const fromDbTime = (date: Date): string => dateToIsoTime(date);
export const fromDbTimeOrNull = (date: Date | null): string | null =>
  date === null ? null : dateToIsoTime(date);
