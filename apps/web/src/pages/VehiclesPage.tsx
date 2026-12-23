import { type DocumentView, VEHICLE_TYPES, type VehicleView } from '@fleet-manager/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import {
  AvailabilityTag,
  Button,
  Empty,
  ErrorState,
  Input,
  LEVEL_TEXT,
  Loading,
  PageTitle,
  Panel,
  Plate,
  td,
  th,
} from '../components/ui';
import { cn } from '../lib/cn';
import {
  formatDate,
  formatKm,
  formatLeft,
  formatMoment,
  formatNumber,
  formatPer100,
} from '../lib/format';
import { useNow, useVehicles } from '../lib/hooks';
import { VehicleForm } from '../vehicles/VehicleForm';

const TABS = [
  { value: 'ALL', label: 'In the pool' },
  ...VEHICLE_TYPES.map((type) => ({
    value: type,
    label: `${type.charAt(0)}${type.slice(1).toLowerCase()}s`,
  })),
  { value: 'RETIRED', label: 'Retired' },
];

function matches(vehicle: VehicleView, tab: string, search: string): boolean {
  if ((vehicle.status === 'RETIRED') !== (tab === 'RETIRED')) return false;
  if (tab !== 'ALL' && tab !== 'RETIRED' && vehicle.type !== tab) return false;
  const text = `${vehicle.plate} ${vehicle.name}`.toLowerCase();
  return text.includes(search.trim().toLowerCase());
}

function Validity({ document }: { document: DocumentView | null }) {
  if (!document) return <span className="font-semibold text-red-700">missing</span>;
  return <span className={LEVEL_TEXT[document.level]}>{formatDate(document.validUntil)}</span>;
}

function Whereabouts({ vehicle, now }: { vehicle: VehicleView; now: string }) {
  const { currentTrip, nextBooking } = vehicle;
  if (currentTrip) {
    return (
      <span className={cn(currentTrip.late && 'font-semibold text-red-700')}>
        {currentTrip.driver}, back {formatMoment(currentTrip.endsAt, now)}
      </span>
    );
  }
  if (nextBooking) {
    return (
      <>
        {nextBooking.driver}, {formatMoment(nextBooking.startsAt, now)}
      </>
    );
  }
  return <>no bookings</>;
}

function NextService({ vehicle }: { vehicle: VehicleView }) {
  const service = vehicle.nextService;
  if (!service) return <span className="text-zinc-400">no plan</span>;
  const { kmLeft, daysLeft } = service;
  const useKm = kmLeft !== null && (daysLeft === null || kmLeft < 0 || daysLeft > 30);
  return (
    <>
      {service.name}
      <span className={cn('block text-xs', LEVEL_TEXT[service.level])}>
        {useKm ? formatLeft(kmLeft, 'km') : formatLeft(daysLeft ?? 0, 'days')}
      </span>
    </>
  );
}

export function VehiclesPage() {
  const now = useNow();
  const { data, error } = useVehicles();
  const [tab, setTab] = useState('ALL');
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  if (error) return <ErrorState error={error} />;
  if (!data) return <Loading />;
  const vehicles = data.filter((vehicle) => matches(vehicle, tab, search));
  const kilometres = vehicles.reduce((sum, vehicle) => sum + vehicle.odometer, 0);

  return (
    <>
      <PageTitle
        title="Vehicles"
        detail={`${vehicles.length} shown, ${formatKm(kilometres)} on the clock together`}
      >
        <Input
          type="search"
          aria-label="Search"
          placeholder="Plate or model"
          className="w-56"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Button variant="primary" onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" /> Add a vehicle
        </Button>
      </PageTitle>
      <div className="flex gap-1">
        {TABS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={cn(
              'rounded-t-sm px-4 py-2 text-sm font-semibold',
              tab === value ? 'bg-asphalt text-white' : 'text-zinc-500 hover:text-zinc-900',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <Panel>
        {vehicles.length === 0 ? (
          <Empty>No vehicle matches.</Empty>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-200">
              <tr>
                <th className={th}>Vehicle</th>
                <th className={th}>Status</th>
                <th className={cn(th, 'text-right')}>Odometer</th>
                <th className={cn(th, 'text-right')}>l/100 km</th>
                <th className={th}>Next service</th>
                <th className={th}>Insurance until</th>
                <th className={th}>Inspection until</th>
              </tr>
            </thead>
            <tbody className="tabular divide-y divide-zinc-100">
              {vehicles.map((vehicle) => (
                <tr key={vehicle.id}>
                  <td className={td}>
                    <span className="flex items-center gap-3">
                      <Plate vehicle={vehicle} />
                      <span>
                        <span className="font-medium text-zinc-900">{vehicle.name}</span>
                        <span className="block text-xs text-zinc-500">
                          {vehicle.year} · {vehicle.fuel.toLowerCase()}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td className={td}>
                    <AvailabilityTag value={vehicle.availability} />
                    <span className="mt-0.5 block text-xs text-zinc-500">
                      <Whereabouts vehicle={vehicle} now={now} />
                    </span>
                  </td>
                  <td className={cn(td, 'text-right')}>
                    <span className="font-medium text-zinc-900">{formatKm(vehicle.odometer)}</span>
                    <span className="block text-xs text-zinc-500">
                      {formatNumber(vehicle.kmPerDay)} km a day
                    </span>
                  </td>
                  <td className={cn(td, 'text-right')}>{formatPer100(vehicle.consumption)}</td>
                  <td className={td}>
                    <NextService vehicle={vehicle} />
                  </td>
                  <td className={td}>
                    <Validity document={vehicle.insurance} />
                  </td>
                  <td className={td}>
                    <Validity document={vehicle.inspection} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
      {adding && <VehicleForm onClose={() => setAdding(false)} />}
    </>
  );
}
