import { type DueLevel, formatMoney, type PlanView } from '@fleet-manager/shared';
import { useQuery } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  Button,
  Empty,
  ErrorState,
  LevelTag,
  Loading,
  PageTitle,
  Panel,
  Plate,
  td,
  th,
} from '../components/ui';
import { api } from '../lib/api';
import { cn } from '../lib/cn';
import { formatDate, formatKm } from '../lib/format';
import { usePlans, useSave } from '../lib/hooks';
import { PlanForm } from '../maintenance/PlanForm';
import { intervalText, PlanUse } from '../maintenance/PlanUse';
import { ServiceForm } from '../maintenance/ServiceForm';

const FILTERS: { value: DueLevel | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'OVERDUE', label: 'Overdue' },
  { value: 'SOON', label: 'Due soon' },
  { value: 'OK', label: 'Later' },
];

export function MaintenancePage() {
  const plans = usePlans();
  const services = useQuery({ queryKey: ['services'], queryFn: api.services });
  const removeService = useSave(api.deleteService);
  const [filter, setFilter] = useState<DueLevel | 'ALL'>('ALL');
  const [open, setOpen] = useState<'plan' | 'service' | PlanView | null>(null);
  const close = () => setOpen(null);
  const error = plans.error ?? services.error ?? removeService.error;
  if (error) return <ErrorState error={error} />;
  if (!plans.data || !services.data) return <Loading />;

  const count = (value: DueLevel | 'ALL') =>
    value === 'ALL' ? plans.data.length : plans.data.filter((plan) => plan.level === value).length;
  const shown = plans.data.filter((plan) => filter === 'ALL' || plan.level === filter);

  return (
    <>
      <PageTitle title="Maintenance" detail="Due by mileage or by date, whichever comes first">
        <Button onClick={() => setOpen('plan')}>
          <Plus className="h-4 w-4" /> New plan
        </Button>
        <Button variant="primary" onClick={() => setOpen('service')}>
          <Plus className="h-4 w-4" /> Record a service
        </Button>
      </PageTitle>
      <Panel
        className="mb-5"
        title="Service schedule"
        aside={
          <span className="flex gap-1">
            {FILTERS.map(({ value, label }) => (
              <Button
                key={value}
                small
                variant={filter === value ? 'primary' : 'quiet'}
                onClick={() => setFilter(value)}
              >
                {label} {count(value)}
              </Button>
            ))}
          </span>
        }
      >
        {shown.length === 0 ? (
          <Empty>Nothing in this group.</Empty>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-200">
              <tr>
                <th className={th}>Vehicle</th>
                <th className={th}>Service</th>
                <th className={th}>Last done</th>
                <th className={th}>Remaining</th>
                <th className={th}>Expected</th>
                <th className={th}>Status</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody className="tabular divide-y divide-zinc-100">
              {shown.map((plan) => (
                <tr key={plan.id}>
                  <td className={td}>
                    <Plate vehicle={plan.vehicle} />
                  </td>
                  <td className={td}>
                    <span className="font-medium text-zinc-900">{plan.name}</span>
                    <span className="block text-xs text-zinc-500">{intervalText(plan)}</span>
                  </td>
                  <td className={td}>
                    {formatDate(plan.lastDate)}
                    <span className="block text-xs text-zinc-500">
                      {formatKm(plan.lastOdometer)}
                    </span>
                  </td>
                  <td className={td}>
                    <PlanUse plan={plan} />
                  </td>
                  <td className={td}>
                    {plan.level === 'OVERDUE'
                      ? 'now'
                      : plan.expectedDate
                        ? formatDate(plan.expectedDate)
                        : '–'}
                  </td>
                  <td className={td}>
                    <LevelTag level={plan.level} />
                  </td>
                  <td className={cn(td, 'text-right')}>
                    <Button small onClick={() => setOpen(plan)}>
                      Mark done
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      <Panel title="Workshop visits" aside="latest 50">
        {services.data.length === 0 ? (
          <Empty>No workshop visits yet.</Empty>
        ) : (
          <table className="w-full text-sm">
            <tbody className="tabular divide-y divide-zinc-100">
              {services.data.map((service) => (
                <tr key={service.id}>
                  <td className={td}>{formatDate(service.date)}</td>
                  <td className={td}>
                    <Plate vehicle={service.vehicle} />
                  </td>
                  <td className={cn(td, 'font-medium text-zinc-900')}>{service.description}</td>
                  <td className={td}>{service.workshop}</td>
                  <td className={cn(td, 'text-right')}>{formatKm(service.odometer)}</td>
                  <td className={cn(td, 'text-right font-semibold')}>
                    {formatMoney(service.cost)}
                  </td>
                  <td className={cn(td, 'text-right')}>
                    <Button
                      variant="danger"
                      small
                      aria-label="Delete workshop visit"
                      onClick={() =>
                        window.confirm('Delete this visit? Its plans go back to the one before.') &&
                        removeService.mutate(service.id)
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      {open === 'plan' && <PlanForm onClose={close} />}
      {open === 'service' && <ServiceForm onClose={close} />}
      {typeof open === 'object' && open && (
        <ServiceForm vehicleId={open.vehicle.id} planId={open.id} onClose={close} />
      )}
    </>
  );
}
