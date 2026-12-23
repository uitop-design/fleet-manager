import { daysBetween } from './dates';

export const DOCUMENT_KINDS = ['INSURANCE', 'INSPECTION'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export type DueLevel = 'OVERDUE' | 'SOON' | 'OK';

/** Documents, licences and dated services all start warning this many days ahead. */
export const SOON_DAYS = 30;

/** A document is still good on its last day. */
export function expiryLevel(validUntil: string, today: string): DueLevel {
  const left = daysBetween(today, validUntil);
  if (left < 0) return 'OVERDUE';
  return left <= SOON_DAYS ? 'SOON' : 'OK';
}
