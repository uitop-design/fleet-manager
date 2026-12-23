import type { TripView } from '@fleet-manager/shared';
import { Field, FormDialog, Input, Select } from '../components/ui';
import { api } from '../lib/api';
import { useDrivers, useForm, useNow, useSave, useVehicles } from '../lib/hooks';

/** The next full hour, so a quick booking starts in the future. */
function nextHour(now: string): string {
  const hour = Math.min(Number(now.slice(11, 13)) + 1, 22);
  return `${now.slice(0, 10)}T${String(hour).padStart(2, '0')}:00`;
}

/** Books a vehicle, or changes a booking that has not started. */
export function TripForm({
  trip,
  vehicleId = '',
  onClose,
}: {
  trip?: TripView;
  vehicleId?: string;
  onClose: () => void;
}) {
  const start = nextHour(useNow());
  const vehicles = useVehicles();
  const drivers = useDrivers();
  const form = useForm({
    vehicleId: trip?.vehicle.id ?? vehicleId,
    driverId: trip?.driver.id ?? '',
    purpose: trip?.purpose ?? '',
    destination: trip?.destination ?? '',
    startsAt: trip?.startsAt ?? start,
    endsAt: trip?.endsAt ?? `${start.slice(0, 10)}T23:00`,
  });
  const save = useSave(
    () => (trip ? api.updateTrip(trip.id, form.values) : api.createTrip(form.values)),
    onClose,
  );
  const selected = vehicles.data?.find((vehicle) => vehicle.id === form.values.vehicleId);

  return (
    <FormDialog
      title={trip ? 'Change booking' : 'Book a vehicle'}
      submit={trip ? 'Save booking' : 'Book'}
      busy={save.isPending}
      error={save.error}
      onSubmit={() => save.mutate()}
      onClose={onClose}
    >
      <Field
        label="Vehicle"
        hint={
          selected?.availability === 'IN_SERVICE'
            ? 'In the workshop at the moment'
            : selected?.nextService?.level === 'OVERDUE'
              ? `${selected.nextService.name} is overdue`
              : undefined
        }
      >
        <Select required {...form.bind('vehicleId')}>
          <option value="">Choose a vehicle</option>
          {vehicles.data
            ?.filter((vehicle) => vehicle.status !== 'RETIRED')
            .map((vehicle) => (
              <option key={vehicle.id} value={vehicle.id}>
                {vehicle.plate} · {vehicle.name}
              </option>
            ))}
        </Select>
      </Field>
      <Field label="Driver">
        <Select required {...form.bind('driverId')}>
          <option value="">Choose a driver</option>
          {drivers.data
            ?.filter((driver) => driver.active)
            .map((driver) => (
              <option key={driver.id} value={driver.id}>
                {driver.name} · {driver.department}
              </option>
            ))}
        </Select>
      </Field>
      <Field label="From">
        <Input type="datetime-local" required {...form.bind('startsAt')} />
      </Field>
      <Field label="Back by">
        <Input type="datetime-local" required {...form.bind('endsAt')} />
      </Field>
      <Field label="Destination">
        <Input required maxLength={80} {...form.bind('destination')} />
      </Field>
      <Field label="Purpose">
        <Input required maxLength={120} {...form.bind('purpose')} />
      </Field>
    </FormDialog>
  );
}
