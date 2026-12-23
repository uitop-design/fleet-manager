import type { AlertView, TripView } from '@fleet-manager/shared';
import { useQuery } from '@tanstack/react-query';
import { ClipboardCheck, IdCard, Plus, ShieldCheck, Wrench } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { CostChart, CostLegend } from '../charts/CostChart';
import {
  Button,
  Empty,
  ErrorState,
  Figure,
  LEVEL_TEXT,
  Loading,
  PageTitle,
  Panel,
  Plate,
  td,
  th,
} from '../components/ui';
import { api } from '../lib/api';
import { cn } from '../lib/cn';
import { formatDuration, formatLeft, formatMoment } from '../lib/format';
import { CheckOutForm, ReturnForm } from '../trips/KeyForms';
import { TripDialog } from '../trips/TripDialog';
import { TripForm } from '../trips/TripForm';

const ALERT_ICONS = {
  SERVICE: Wrench,
  INSURANCE: ShieldCheck,
  INSPECTION: ClipboardCheck,
  LICENCE: IdCard,
};

/** Services can run out by mileage, by date or both; show whichever is worse. */
function dueText({ kmLeft, daysLeft }: AlertView): string {
  if (kmLeft !== null && (daysLeft === null || kmLeft < 0 || daysLeft > 30)) {
    return formatLeft(kmLeft, 'km');
  }
  return daysLeft === null ? 'nothing on file' : formatLeft(daysLeft, 'days');
}

function AlertRow({ alert }: { alert: AlertView }) {
  const Icon = ALERT_ICONS[alert.kind];
  return (
    <li className="flex items-center gap-3 px-4 py-2.5">
      <Icon
        className={cn(
          'h-4 w-4 shrink-0',
          alert.level === 'OVERDUE' ? 'text-red-700' : 'text-amber-600',
        )}
      />
      <div className="min-w-0 flex-1 text-sm">
        <div className="font-medium text-zinc-900">{alert.title}</div>
        <div className={cn('text-xs', LEVEL_TEXT[alert.level])}>{dueText(alert)}</div>
      </div>
      {alert.vehicle ? (
        <Plate vehicle={alert.vehicle} />
      ) : (
        <Link to="/drivers" className="text-xs font-medium text-zinc-600 hover:underline">
          {alert.driver?.name}
        </Link>
      )}
    </li>
  );
}

type Action = { kind: 'book' } | { kind: 'view' | 'out' | 'return'; trip: TripView };

export function DashboardPage() {
  const { data, error } = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard });
  const [action, setAction] = useState<Action | null>(null);
  const close = () => setAction(null);
  if (error) return <ErrorState error={error} />;
  if (!data) return <Loading />;

  const { counts, out, upcoming, alerts, months, now } = data;
  const fleet = counts.AVAILABLE + counts.OUT + counts.IN_SERVICE;
  const late = out.filter((trip) => trip.late);
  const overdue = alerts.filter((alert) => alert.level === 'OVERDUE').length;

  return (
    <>
      <PageTitle title="Dispatch" detail={`${fleet} vehicles in the pool`}>
        <Button variant="primary" onClick={() => setAction({ kind: 'book' })}>
          <Plus className="h-4 w-4" /> Book a vehicle
        </Button>
      </PageTitle>

      <Panel className="mb-5 grid grid-cols-4">
        <Figure label="Ready in the yard" value={counts.AVAILABLE} hint={`of ${fleet}`} />
        <Figure
          label="On the road"
          value={counts.OUT}
          hint={late.length > 0 ? `${late.length} late` : 'all on time'}
        />
        <Figure label="In the workshop" value={counts.IN_SERVICE} hint="cannot be handed over" />
        <Figure
          label="Overdue items"
          value={overdue}
          alert={overdue > 0}
          hint={`${alerts.length - overdue} more due soon`}
        />
      </Panel>

      <div className="grid grid-cols-3 items-start gap-5">
        <div className="col-span-2 space-y-5">
          <Panel title="On the road now">
            {out.length === 0 ? (
              <Empty>Every vehicle is in the yard.</Empty>
            ) : (
              <table className="w-full text-sm">
                <thead className="border-b border-zinc-100">
                  <tr>
                    <th className={th}>Vehicle</th>
                    <th className={th}>Driver</th>
                    <th className={th}>Destination</th>
                    <th className={th}>Due back</th>
                    <th className={th} />
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {out.map((trip) => (
                    <tr key={trip.id}>
                      <td className={td}>
                        <Plate vehicle={trip.vehicle} />
                      </td>
                      <td className={cn(td, 'font-medium text-zinc-900')}>{trip.driver.name}</td>
                      <td className={td}>
                        <button
                          type="button"
                          className="text-left hover:underline"
                          onClick={() => setAction({ kind: 'view', trip })}
                        >
                          {trip.destination}
                          <span className="block text-xs text-zinc-500">{trip.purpose}</span>
                        </button>
                      </td>
                      <td className={cn(td, 'tabular')}>
                        {formatMoment(trip.endsAt, now)}
                        <span
                          className={cn(
                            'block text-xs',
                            trip.late ? 'font-semibold text-red-700' : 'text-zinc-500',
                          )}
                        >
                          {trip.late
                            ? `${formatDuration(trip.endsAt, now)} late`
                            : `in ${formatDuration(now, trip.endsAt)}`}
                        </span>
                      </td>
                      <td className={cn(td, 'text-right')}>
                        <Button small onClick={() => setAction({ kind: 'return', trip })}>
                          Record return
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>

          <Panel
            title="Next departures"
            aside={
              <Link to="/trips" className="font-semibold hover:underline">
                Week board
              </Link>
            }
          >
            {upcoming.length === 0 ? (
              <Empty>Nothing booked.</Empty>
            ) : (
              <table className="w-full text-sm">
                <tbody className="divide-y divide-zinc-100">
                  {upcoming.map((trip) => (
                    <tr key={trip.id}>
                      <td className={cn(td, 'tabular w-36 font-medium text-zinc-900')}>
                        {formatMoment(trip.startsAt, now)}
                      </td>
                      <td className={cn(td, 'w-32')}>
                        <Plate vehicle={trip.vehicle} />
                      </td>
                      <td className={td}>
                        <button
                          type="button"
                          className="text-left hover:underline"
                          onClick={() => setAction({ kind: 'view', trip })}
                        >
                          {trip.driver.name}
                          <span className="block text-xs text-zinc-500">
                            {trip.destination} · {trip.purpose}
                          </span>
                        </button>
                      </td>
                      <td className={cn(td, 'text-right')}>
                        {trip.blockers.length > 0 ? (
                          <span className="text-xs font-semibold text-red-700">
                            {trip.blockers[0]}
                          </span>
                        ) : now < trip.opensAt ? (
                          <span className="text-xs text-zinc-500">
                            keys from {formatMoment(trip.opensAt, now)}
                          </span>
                        ) : (
                          <Button
                            small
                            variant="primary"
                            onClick={() => setAction({ kind: 'out', trip })}
                          >
                            Hand over keys
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>

          <Panel title="Running costs" aside={<CostLegend />}>
            <div className="p-4">
              <CostChart months={months} height={230} />
            </div>
          </Panel>
        </div>

        <Panel title="Needs attention" aside={`${alerts.length} items`}>
          {alerts.length === 0 ? (
            <Empty>No services, documents or licences are due.</Empty>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {alerts.map((alert) => (
                <AlertRow key={`${alert.kind}-${alert.id}`} alert={alert} />
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {action?.kind === 'book' && <TripForm onClose={close} />}
      {action?.kind === 'view' && <TripDialog trip={action.trip} onClose={close} />}
      {action?.kind === 'out' && <CheckOutForm trip={action.trip} onClose={close} />}
      {action?.kind === 'return' && <ReturnForm trip={action.trip} onClose={close} />}
    </>
  );
}
