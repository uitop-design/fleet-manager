import {
  addDays,
  TRIP_STATUSES,
  type TripStatus,
  type TripView,
  weekStart,
} from '@fleet-manager/shared';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  Button,
  Empty,
  ErrorState,
  Loading,
  Pager,
  PageTitle,
  Panel,
  Plate,
  Select,
  TripTag,
  td,
  th,
} from '../components/ui';
import { cn } from '../lib/cn';
import { formatDate, formatDay, formatKm, formatPeriod } from '../lib/format';
import { useDrivers, useToday, useTrips, useVehicles } from '../lib/hooks';
import { TripDialog } from '../trips/TripDialog';
import { TripForm } from '../trips/TripForm';
import { WeekBoard } from '../trips/WeekBoard';

function TripLog({ onSelect }: { onSelect: (trip: TripView) => void }) {
  const [params, setParams] = useSearchParams();
  const vehicles = useVehicles();
  const drivers = useDrivers();
  const page = Number(params.get('page') ?? 1);
  const filters = {
    status: (params.get('status') as TripStatus | null) ?? undefined,
    vehicleId: params.get('vehicle') ?? undefined,
    driverId: params.get('driver') ?? undefined,
  };
  const trips = useTrips({ ...filters, page, pageSize: 15 });

  const change = (key: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key !== 'page') next.delete('page');
        return next;
      },
      { preventScrollReset: true },
    );

  return (
    <Panel
      title="Trip log"
      aside={
        <span className="flex gap-2">
          <Select
            aria-label="Status"
            className="w-36 py-1 text-xs"
            value={filters.status ?? ''}
            onChange={(event) => change('status', event.target.value)}
          >
            <option value="">Any status</option>
            {TRIP_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status.charAt(0) + status.slice(1).toLowerCase()}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Vehicle"
            className="w-40 py-1 text-xs"
            value={filters.vehicleId ?? ''}
            onChange={(event) => change('vehicle', event.target.value)}
          >
            <option value="">All vehicles</option>
            {vehicles.data?.map((vehicle) => (
              <option key={vehicle.id} value={vehicle.id}>
                {vehicle.plate}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Driver"
            className="w-44 py-1 text-xs"
            value={filters.driverId ?? ''}
            onChange={(event) => change('driver', event.target.value)}
          >
            <option value="">All drivers</option>
            {drivers.data?.map((driver) => (
              <option key={driver.id} value={driver.id}>
                {driver.name}
              </option>
            ))}
          </Select>
        </span>
      }
    >
      {trips.error && <ErrorState error={trips.error} />}
      {trips.data?.total === 0 && <Empty>No trips match these filters.</Empty>}
      {trips.data && trips.data.total > 0 && (
        <>
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-200">
              <tr>
                <th className={th}>Period</th>
                <th className={th}>Vehicle</th>
                <th className={th}>Driver</th>
                <th className={th}>Destination</th>
                <th className={cn(th, 'text-right')}>Start</th>
                <th className={cn(th, 'text-right')}>End</th>
                <th className={cn(th, 'text-right')}>Distance</th>
                <th className={th}>Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {trips.data.items.map((trip) => (
                <tr
                  key={trip.id}
                  className={cn(trip.status === 'CANCELLED' && 'text-zinc-400 line-through')}
                >
                  <td className={cn(td, 'tabular whitespace-nowrap')}>
                    <button
                      type="button"
                      className="hover:underline"
                      onClick={() => onSelect(trip)}
                    >
                      {formatPeriod(trip.startsAt, trip.returnedAt ?? trip.endsAt)}
                    </button>
                  </td>
                  <td className={td}>
                    <Plate vehicle={trip.vehicle} />
                  </td>
                  <td className={td}>{trip.driver.name}</td>
                  <td className={td}>
                    {trip.destination} <span className="text-zinc-500">· {trip.purpose}</span>
                  </td>
                  <td className={cn(td, 'tabular text-right')}>
                    {trip.startOdometer === null ? '–' : formatKm(trip.startOdometer)}
                  </td>
                  <td className={cn(td, 'tabular text-right')}>
                    {trip.endOdometer === null ? '–' : formatKm(trip.endOdometer)}
                  </td>
                  <td className={cn(td, 'tabular text-right font-semibold')}>
                    {trip.distance === null ? '–' : formatKm(trip.distance)}
                  </td>
                  <td className={td}>
                    <TripTag status={trip.status} late={trip.late} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pager {...trips.data} onChange={(next) => change('page', String(next))} />
        </>
      )}
    </Panel>
  );
}

export function TripsPage() {
  const current = weekStart(useToday());
  const [monday, setMonday] = useState(current);
  const [selected, setSelected] = useState<TripView | null>(null);
  const [booking, setBooking] = useState(false);
  const vehicles = useVehicles();
  const sunday = addDays(monday, 6);
  const week = useTrips({ from: monday, to: sunday, pageSize: 200 });

  return (
    <>
      <PageTitle title="Trips" detail={`${formatDay(monday)} – ${formatDate(sunday)}`}>
        <Button onClick={() => setMonday(addDays(monday, -7))} aria-label="Previous week">
          <ChevronLeft className="h-5 w-4" />
        </Button>
        <Button disabled={monday === current} onClick={() => setMonday(current)}>
          This week
        </Button>
        <Button onClick={() => setMonday(addDays(monday, 7))} aria-label="Next week">
          <ChevronRight className="h-5 w-4" />
        </Button>
        <Button variant="primary" onClick={() => setBooking(true)}>
          <Plus className="h-4 w-4" /> Book a vehicle
        </Button>
      </PageTitle>

      <Panel className="mb-5 overflow-hidden">
        {week.error ? (
          <ErrorState error={week.error} />
        ) : week.data && vehicles.data ? (
          <WeekBoard
            monday={monday}
            vehicles={vehicles.data.filter((vehicle) => vehicle.status !== 'RETIRED')}
            trips={week.data.items}
            onSelect={setSelected}
          />
        ) : (
          <Loading />
        )}
      </Panel>
      <TripLog onSelect={setSelected} />

      {selected && <TripDialog trip={selected} onClose={() => setSelected(null)} />}
      {booking && <TripForm onClose={() => setBooking(false)} />}
    </>
  );
}
