/** Money is an integer number of euro cents; euros only exist in inputs and on screen. */
const plain = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });
const whole = new Intl.NumberFormat('en-IE', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

export function formatMoney(cents: number): string {
  return plain.format(cents / 100);
}

/** Without cents, for chart axes and headline numbers. */
export function formatMoneyShort(cents: number): string {
  return whole.format(cents / 100);
}

/** Reads `64`, `64.2` and `64,20`. Returns null for anything else, negatives included. */
export function parseDecimal(text: string, digits: number): number | null {
  const match = /^(\d{1,7})(?:[.,](\d*))?$/.exec(text.trim().replace(/\s/g, ''));
  if (!match) return null;
  const fraction = match[2] ?? '';
  if (fraction.length > digits) return null;
  return Number(match[1]) * 10 ** digits + Number(fraction.padEnd(digits, '0') || 0);
}
