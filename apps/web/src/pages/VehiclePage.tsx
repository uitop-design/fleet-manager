import { formatMoney, type TripView, type VehicleStatus } from '@fleet-manager/shared';
import { useQuery } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ConsumptionChart } from '../charts/ConsumptionChart';
import {
  AvailabilityTag,
  Button,
  Empty,
  ErrorState,
  Figure,
  LEVEL_TEXT,
  LevelTag,
  Loading,
  Panel,
  Plate,
  Select,
  TripTag,
  td,
} from '../components/ui';
import { FuelForm } from '../fuel/FuelForm';
import { FuelTable } from '../fuel/FuelTable';
import { api } from '../lib/api';
import { cn } from '../lib/cn';
import {
  formatDate,
  formatKm,
  formatLeft,
  formatMoment,
  formatNumber,
  formatPer100,
  formatPeriod,
} from '../lib/format';
import { useNow, useSave } from '../lib/hooks';
import { PlanForm } from '../maintenance/PlanForm';
import { intervalText, PlanUse } from '../maintenance/PlanUse';
import { ServiceForm } from '../maintenance/ServiceForm';
import { TripDialog } from '../trips/TripDialog';
import { TripForm } from '../trips/TripForm';
import { DocumentForm } from '../vehicles/DocumentForm';
import { VehicleForm } from '../vehicles/VehicleForm';

/** Six drums, like the real thing. */
function Odometer({ value }: { value: number }) {
  const digits = String(value).padStart(6, '0').split('');
  return (
    <span className="inline-flex gap-px bg-zinc-900 p-1" title={formatKm(value)}>
      {digits.map((digit, index) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: the position is the identity of a drum
          key={index}
          className="tabular w-6 bg-zinc-800 py-0.5 text-center font-display text-xl font-semibold text-white"
        >
          {digit}
        </span>
      ))}
    </span>
  );
}

type Open = 'book' | 'fuel' | 'service' | 'plan' | 'document' | 'edit' | { trip: TripView };

export function VehiclePage() {
  const { id = '' } = useParams();
  const now = useNow();
  const { data, error } = useQuery({ queryKey: ['vehicle', id], queryFn: () => api.vehicle(id) });
  const [open, setOpen] = useState<Open | null>(null);
  const status = useSave((next: VehicleStatus) => api.updateVehicle(id, { status: next }));
  const removePlan = useSave(api.deletePlan);
  const removeDocument = useSave(api.deleteDocument);
  const close = () => setOpen(null);
  if (error) return <ErrorState error={error} />;
  if (!data) return <Loading />;

  const { currentTrip, nextBooking } = data;
  const inUse = data.status !== 'RETIRED';
  const failure = status.error ?? removePlan.error ?? removeDocument.error;

  return (
    <>
      <div className="mb-5 flex items-center gap-6">
        <Plate vehicle={data} large />
        <div className="flex-1">
          <h1 className="flex items-center gap-3 font-display text-2xl font-semibold text-zinc-900">
            {data.name} <AvailabilityTag value={data.availability} />
          </h1>
          <p className="mt-0.5 text-sm text-zinc-500">
            {data.year} · {data.fuel.toLowerCase()} · {data.tankLitres} l tank ·{' '}
            {currentTrip
              ? `with ${currentTrip.driver}, due back ${formatMoment(currentTrip.endsAt, now)}`
              : nextBooking
                ? `next: ${nextBooking.driver}, ${formatMoment(nextBooking.startsAt, now)}`
                : 'no bookings'}
          </p>
        </div>
        <Select
          aria-label="Vehicle status"
          className="w-40"
          value={data.status}
          disabled={status.isPending}
          onChange={(event) => status.mutate(event.target.value as VehicleStatus)}
        >
          <option value="ACTIVE">In the pool</option>
          <option value="IN_SERVICE">In the workshop</option>
          <option value="RETIRED">Retired</option>
        </Select>
        <Button onClick={() => setOpen('edit')}>Edit</Button>
        {inUse && (
          <Button variant="primary" onClick={() => setOpen('book')}>
            Book
          </Button>
        )}
      </div>
      {failure && (
        <div className="mb-5">
          <ErrorState error={failure} />
        </div>
      )}

      <Panel className="mb-5 grid grid-cols-4">
        <Figure
          label="Odometer"
          value={<Odometer value={data.odometer} />}
          hint={`${formatNumber(data.kmPerDay)} km a day over the last 90 days`}
        />
        <Figure
          label="Consumption"
          value={formatPer100(data.consumption)}
          hint={`l/100 km over ${data.segments.length} tanks`}
        />
        <Figure
          label="Insurance"
          value={data.insurance ? formatDate(data.insurance.validUntil) : 'Missing'}
          alert={!data.insurance || data.insurance.level === 'OVERDUE'}
          hint={data.insurance && formatLeft(data.insurance.daysLeft, 'days')}
        />
        <Figure
          label="Inspection"
          value={data.inspection ? formatDate(data.inspection.validUntil) : 'Missing'}
          alert={!data.inspection || data.inspection.level === 'OVERDUE'}
          hint={data.inspection && formatLeft(data.inspection.daysLeft, 'days')}
        />
      </Panel>

      <div className="grid grid-cols-5 items-start gap-5">
        <div className="col-span-3 space-y-5">
          <Panel title="Fuel per tank" aside="litres per 100 km, full tank to full tank">
            {data.segments.length < 2 || data.consumption === null ? (
              <Empty>Two full tanks are needed for the first value.</Empty>
            ) : (
              <div className="p-4">
                <ConsumptionChart segments={data.segments} average={data.consumption} />
              </div>
            )}
          </Panel>
          <Panel
            title="Latest trips"
            aside={
              <Link to={`/trips?vehicle=${id}`} className="font-semibold hover:underline">
                Whole log
              </Link>
            }
          >
            {data.trips.length === 0 && <Empty>No trips yet.</Empty>}
            <table className="w-full text-sm">
              <tbody className="tabular divide-y divide-zinc-100">
                {data.trips.map((trip) => (
                  <tr key={trip.id}>
                    <td className={cn(td, 'whitespace-nowrap')}>
                      <button
                        type="button"
                        className="hover:underline"
                        onClick={() => setOpen({ trip })}
                      >
                        {formatPeriod(trip.startsAt, trip.returnedAt ?? trip.endsAt)}
                      </button>
                    </td>
                    <td className={td}>{trip.driver.name}</td>
                    <td className={td}>{trip.destination}</td>
                    <td className={cn(td, 'text-right whitespace-nowrap')}>
                      {trip.distance === null ? '–' : formatKm(trip.distance)}
                    </td>
                    <td className={cn(td, 'text-right')}>
                      <TripTag status={trip.status} late={trip.late} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
          <Panel
            title="Latest fuel stops"
            aside={
              inUse && (
                <Button small onClick={() => setOpen('fuel')}>
                  Log fuel
                </Button>
              )
            }
          >
            {data.fuelings.length === 0 ? (
              <Empty>No fuel logged.</Empty>
            ) : (
              <FuelTable entries={data.fuelings} />
            )}
          </Panel>
        </div>

        <div className="col-span-2 space-y-5">
          <Panel
            title="Service plan"
            aside={
              inUse && (
                <span className="flex gap-2">
                  <Button small onClick={() => setOpen('plan')}>
                    Add plan
                  </Button>
                  <Button small onClick={() => setOpen('service')}>
                    Record service
                  </Button>
                </span>
              )
            }
          >
            {data.plans.length === 0 && <Empty>No service plan.</Empty>}
            <ul className="divide-y divide-zinc-100">
              {data.plans.map((plan) => (
                <li key={plan.id} className="px-4 py-3 text-sm">
                  <div className="mb-1.5 flex items-center gap-2">
                    <span className="font-medium text-zinc-900">{plan.name}</span>
                    {plan.level !== 'OK' && <LevelTag level={plan.level} />}
                    <span className="ml-auto text-xs text-zinc-500">{intervalText(plan)}</span>
                    <Button
                      variant="quiet"
                      small
                      className="-mr-2 px-1.5"
                      aria-label={`Delete plan ${plan.name}`}
                      onClick={() =>
                        window.confirm(`Delete the plan "${plan.name}"?`) &&
                        removePlan.mutate(plan.id)
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <PlanUse plan={plan} />
                </li>
              ))}
            </ul>
          </Panel>

          <Panel
            title="Documents"
            aside={
              <Button small onClick={() => setOpen('document')}>
                Renew
              </Button>
            }
          >
            {data.documents.length === 0 && <Empty>Nothing on file.</Empty>}
            <ul className="divide-y divide-zinc-100">
              {data.documents.map((document) => {
                const current =
                  document.id === data.insurance?.id || document.id === data.inspection?.id;
                return (
                  <li key={document.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <div className="flex-1">
                      <span className="font-medium text-zinc-900">
                        {document.kind === 'INSURANCE' ? 'Insurance' : 'Inspection'}
                      </span>
                      <span className="block text-xs text-zinc-500">{document.provider}</span>
                    </div>
                    <div className="tabular text-right">
                      <span className={current ? LEVEL_TEXT[document.level] : 'text-zinc-400'}>
                        until {formatDate(document.validUntil)}
                      </span>
                      <span className="block text-xs text-zinc-500">
                        {formatMoney(document.cost)}
                      </span>
                    </div>
                    <Button
                      variant="quiet"
                      small
                      className="-mr-2 px-1.5"
                      aria-label="Delete document"
                      onClick={() =>
                        window.confirm('Delete this document?') &&
                        removeDocument.mutate(document.id)
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </li>
                );
              })}
            </ul>
          </Panel>

          <Panel title="Workshop history">
            {data.services.length === 0 && <Empty>No workshop visits yet.</Empty>}
            <ul className="divide-y divide-zinc-100">
              {data.services.map((service) => (
                <li key={service.id} className="flex justify-between gap-3 px-4 py-2.5 text-sm">
                  <div>
                    <span className="font-medium text-zinc-900">{service.description}</span>
                    <span className="block text-xs text-zinc-500">{service.workshop}</span>
                  </div>
                  <div className="tabular text-right whitespace-nowrap">
                    {formatMoney(service.cost)}
                    <span className="block text-xs text-zinc-500">
                      {formatDate(service.date)}, {formatKm(service.odometer)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      {open === 'book' && <TripForm vehicleId={id} onClose={close} />}
      {open === 'fuel' && <FuelForm vehicleId={id} onClose={close} />}
      {open === 'service' && <ServiceForm vehicleId={id} onClose={close} />}
      {open === 'plan' && <PlanForm vehicle={data} onClose={close} />}
      {open === 'document' && <DocumentForm vehicle={data} onClose={close} />}
      {open === 'edit' && <VehicleForm vehicle={data} onClose={close} />}
      {typeof open === 'object' && open && <TripDialog trip={open.trip} onClose={close} />}
    </>
  );
}
