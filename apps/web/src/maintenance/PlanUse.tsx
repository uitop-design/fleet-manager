import { daysBetween, type PlanView } from '@fleet-manager/shared';
import { LEVEL_TEXT } from '../components/ui';
import { cn } from '../lib/cn';
import { formatLeft } from '../lib/format';

const BAR = { OVERDUE: 'bg-red-700', SOON: 'bg-amber-500', OK: 'bg-zinc-700' };

/** How much of the interval is used up, by mileage or by time, whichever is further along. */
export function PlanUse({ plan }: { plan: PlanView }) {
  const byKm = plan.intervalKm === null ? 0 : (plan.odometer - plan.lastOdometer) / plan.intervalKm;
  const byTime =
    plan.dueDate === null || plan.daysLeft === null
      ? 0
      : 1 - plan.daysLeft / Math.max(daysBetween(plan.lastDate, plan.dueDate), 1);
  const used = Math.min(Math.max(byKm, byTime, 0), 1);
  const left = [
    plan.kmLeft === null ? null : formatLeft(plan.kmLeft, 'km'),
    plan.daysLeft === null ? null : formatLeft(plan.daysLeft, 'days'),
  ].filter((text) => text !== null);
  return (
    <div className="min-w-48">
      <div className="h-1.5 bg-zinc-200">
        <div className={cn('h-full', BAR[plan.level])} style={{ width: `${used * 100}%` }} />
      </div>
      <div className={cn('tabular mt-1 text-xs', LEVEL_TEXT[plan.level])}>{left.join(' · ')}</div>
    </div>
  );
}

export function intervalText({ intervalKm, intervalMonths }: PlanView): string {
  const parts = [
    intervalKm === null ? null : `${intervalKm.toLocaleString('en-GB')} km`,
    intervalMonths === null ? null : `${intervalMonths} months`,
  ].filter((text) => text !== null);
  return `every ${parts.join(' or ')}`;
}
