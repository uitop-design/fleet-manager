import { addDays, addMonths, daysBetween } from './dates';
import { type DueLevel, expiryLevel } from './documents';

export const SOON_KM = 1000;

export interface PlanInput {
  intervalKm: number | null;
  intervalMonths: number | null;
  lastDate: string;
  lastOdometer: number;
}

export interface PlanDue {
  level: DueLevel;
  dueOdometer: number | null;
  dueDate: string | null;
  kmLeft: number | null;
  daysLeft: number | null;
  /** When the service will fall due: the date limit or the mileage limit at the current pace. */
  expectedDate: string | null;
}

/** Whichever limit comes first, mileage or date, decides. */
export function planDue(
  plan: PlanInput,
  current: { odometer: number; today: string; kmPerDay: number },
): PlanDue {
  const dueOdometer = plan.intervalKm === null ? null : plan.lastOdometer + plan.intervalKm;
  const dueDate =
    plan.intervalMonths === null ? null : addMonths(plan.lastDate, plan.intervalMonths);
  const kmLeft = dueOdometer === null ? null : dueOdometer - current.odometer;
  const daysLeft = dueDate === null ? null : daysBetween(current.today, dueDate);

  const levels: DueLevel[] = [];
  if (kmLeft !== null) levels.push(kmLeft < 0 ? 'OVERDUE' : kmLeft <= SOON_KM ? 'SOON' : 'OK');
  if (dueDate !== null) levels.push(expiryLevel(dueDate, current.today));
  const level = levels.includes('OVERDUE') ? 'OVERDUE' : levels.includes('SOON') ? 'SOON' : 'OK';

  const byKm =
    kmLeft !== null && current.kmPerDay > 0
      ? addDays(current.today, Math.max(0, Math.floor(kmLeft / current.kmPerDay)))
      : null;
  const expected = [byKm, dueDate].filter((date) => date !== null).sort();

  return { level, dueOdometer, dueDate, kmLeft, daysLeft, expectedDate: expected[0] ?? null };
}
