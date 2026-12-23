import { addDays, minutesBetween, type TripView, type VehicleView } from '@fleet-manager/shared';
import { Plate } from '../components/ui';
import { cn } from '../lib/cn';
import { formatPeriod, formatWeekday, timeOf } from '../lib/format';
import { useNow } from '../lib/hooks';

/** Nights are cut out: every day column runs from 06:00 to 20:00. */
const OPEN = 6 * 60;
const CLOSE = 20 * 60;
const DAYS = 7;

/** Position on the board, 0 to 7, for a moment in the week. */
function position(isoTime: string, monday: string): number {
  const minutes = minutesBetween(`${monday}T00:00`, isoTime);
  const day = Math.floor(minutes / 1440);
  const inDay = Math.min(Math.max(minutes - day * 1440, OPEN), CLOSE);
  return Math.min(Math.max(day + (inDay - OPEN) / (CLOSE - OPEN), 0), DAYS);
}

const STYLES = {
  BOOKED: 'border-amber-500 bg-amber-100 text-amber-950',
  OUT: 'border-blue-700 bg-blue-600 text-white',
  RETURNED: 'border-zinc-300 bg-zinc-200 text-zinc-700',
  CANCELLED: '',
};
const LATE = 'border-red-800 bg-red-700 text-white';

/** One lane per vehicle, one column per day. A late vehicle's bar grows until it is back. */
export function WeekBoard({
  monday,
  vehicles,
  trips,
  onSelect,
}: {
  monday: string;
  vehicles: VehicleView[];
  trips: TripView[];
  onSelect: (trip: TripView) => void;
}) {
  const now = useNow();
  const today = now.slice(0, 10);
  const days = Array.from({ length: DAYS }, (_, index) => addDays(monday, index));
  const percent = (value: number) => `${(value / DAYS) * 100}%`;
  const showNow = days.includes(today);

  return (
    <div className="grid grid-cols-[200px_1fr]">
      <div className="border-b border-zinc-200" />
      <div className="grid grid-cols-7 border-b border-zinc-200">
        {days.map((day) => (
          <div
            key={day}
            className={cn(
              'border-l border-zinc-200 px-2 py-2 text-xs font-semibold',
              day === today ? 'bg-signal text-zinc-900' : 'text-zinc-500',
            )}
          >
            {formatWeekday(day)}
          </div>
        ))}
      </div>
      {vehicles.map((vehicle) => (
        <div key={vehicle.id} className="col-span-2 grid grid-cols-subgrid">
          <div className="flex items-center gap-2 border-b border-zinc-100 px-4">
            <Plate vehicle={vehicle} />
            <span className="truncate text-xs text-zinc-500">{vehicle.model}</span>
          </div>
          <div className="relative h-10 border-b border-zinc-100">
            {days.map((day, index) => (
              <div
                key={day}
                className={cn(
                  'absolute inset-y-0 border-l border-zinc-200',
                  index > 4 && 'bg-zinc-50',
                )}
                style={{ left: percent(index), width: percent(1) }}
              />
            ))}
            {trips
              .filter((trip) => trip.vehicle.id === vehicle.id && trip.status !== 'CANCELLED')
              .map((trip) => {
                const from = position(trip.checkedOutAt ?? trip.startsAt, monday);
                const to = position(trip.returnedAt ?? (trip.late ? now : trip.endsAt), monday);
                return (
                  <button
                    key={trip.id}
                    type="button"
                    onClick={() => onSelect(trip)}
                    title={`${trip.driver.name}, ${trip.destination}\n${formatPeriod(trip.startsAt, trip.endsAt)}`}
                    className={cn(
                      'absolute inset-y-1 overflow-hidden rounded-sm border px-1.5 text-left text-[11px] leading-tight font-semibold hover:brightness-95',
                      trip.late ? LATE : STYLES[trip.status],
                    )}
                    style={{ left: percent(from), width: percent(Math.max(to - from, 0.08)) }}
                  >
                    <span className="block truncate">{trip.driver.name}</span>
                    <span className="block truncate font-normal opacity-80">
                      {timeOf(trip.startsAt)} {trip.destination}
                    </span>
                  </button>
                );
              })}
            {showNow && (
              <div
                className="pointer-events-none absolute inset-y-0 w-px bg-zinc-900"
                style={{ left: percent(position(now, monday)) }}
              />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
