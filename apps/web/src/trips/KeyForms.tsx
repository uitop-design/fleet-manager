import type { TripView } from '@fleet-manager/shared';
import { Field, FormDialog, Input } from '../components/ui';
import { api } from '../lib/api';
import { formatKm, formatMoment } from '../lib/format';
import { useForm, useNow, useSave } from '../lib/hooks';

/** Hands over the keys: only the mileage is needed, prefilled with the last known value. */
export function CheckOutForm({ trip, onClose }: { trip: TripView; onClose: () => void }) {
  const now = useNow();
  const form = useForm({ odometer: String(trip.vehicle.odometer) });
  const save = useSave(
    () => api.checkOut(trip.id, { odometer: Number(form.values.odometer) }),
    onClose,
  );
  return (
    <FormDialog
      title={`Hand over ${trip.vehicle.plate}`}
      submit="Hand over keys"
      busy={save.isPending}
      error={save.error}
      onSubmit={() => save.mutate()}
      onClose={onClose}
    >
      <p className="col-span-2 text-sm text-zinc-600">
        {trip.driver.name} drives to {trip.destination} and is due back{' '}
        {formatMoment(trip.endsAt, now)}.
      </p>
      <Field
        label="Odometer at the start, km"
        hint={`Last known: ${formatKm(trip.vehicle.odometer)}`}
      >
        <Input type="number" min={0} step={1} required {...form.bind('odometer')} />
      </Field>
    </FormDialog>
  );
}

export function ReturnForm({ trip, onClose }: { trip: TripView; onClose: () => void }) {
  const form = useForm({ odometer: '', note: '' });
  const save = useSave(
    () =>
      api.returnTrip(trip.id, {
        odometer: Number(form.values.odometer),
        note: form.values.note,
      }),
    onClose,
  );
  const distance = Number(form.values.odometer) - (trip.startOdometer ?? 0);
  return (
    <FormDialog
      title={`Take back ${trip.vehicle.plate}`}
      submit="Record return"
      busy={save.isPending}
      error={save.error}
      onSubmit={() => save.mutate()}
      onClose={onClose}
    >
      <p className="col-span-2 text-sm text-zinc-600">
        {trip.driver.name}, {trip.destination}. Left with {formatKm(trip.startOdometer ?? 0)} on the
        clock.
      </p>
      <Field
        label="Odometer now, km"
        hint={form.values.odometer && distance >= 0 ? `Trip of ${formatKm(distance)}` : undefined}
      >
        <Input type="number" min={0} step={1} required autoFocus {...form.bind('odometer')} />
      </Field>
      <Field label="Note" hint="Damage, warning lights, anything the next driver should know">
        <Input maxLength={500} {...form.bind('note')} />
      </Field>
    </FormDialog>
  );
}
