import { formatMoney, parseDecimal } from '@fleet-manager/shared';
import { useState } from 'react';
import { Field, FormDialog, Input, Select } from '../components/ui';
import { api } from '../lib/api';
import { formatKm } from '../lib/format';
import { useDrivers, useForm, useSave, useToday, useVehicles } from '../lib/hooks';

export function FuelForm({ vehicleId = '', onClose }: { vehicleId?: string; onClose: () => void }) {
  const today = useToday();
  const vehicles = useVehicles();
  const drivers = useDrivers();
  const [full, setFull] = useState(true);
  const form = useForm({
    vehicleId,
    driverId: '',
    date: today,
    odometer: '',
    litres: '',
    cost: '',
    station: '',
  });
  const { values } = form;
  const millilitres = parseDecimal(values.litres, 3);
  const cost = parseDecimal(values.cost, 2);
  const vehicle = vehicles.data?.find((item) => item.id === values.vehicleId);
  const save = useSave(
    () =>
      api.createFuel({
        vehicleId: values.vehicleId,
        driverId: values.driverId || null,
        date: values.date,
        odometer: Number(values.odometer),
        millilitres: millilitres ?? 0,
        cost: cost ?? 0,
        full,
        station: values.station,
      }),
    onClose,
  );

  return (
    <FormDialog
      title="Log a fuel stop"
      submit="Save fuel stop"
      busy={save.isPending}
      disabled={millilitres === null || cost === null}
      error={save.error}
      onSubmit={() => save.mutate()}
      onClose={onClose}
    >
      <Field label="Vehicle">
        <Select required {...form.bind('vehicleId')}>
          <option value="">Choose a vehicle</option>
          {vehicles.data
            ?.filter((item) => item.status !== 'RETIRED')
            .map((item) => (
              <option key={item.id} value={item.id}>
                {item.plate} · {item.name}
              </option>
            ))}
        </Select>
      </Field>
      <Field label="Driver">
        <Select {...form.bind('driverId')}>
          <option value="">Not noted</option>
          {drivers.data
            ?.filter((driver) => driver.active)
            .map((driver) => (
              <option key={driver.id} value={driver.id}>
                {driver.name}
              </option>
            ))}
        </Select>
      </Field>
      <Field label="Date">
        <Input type="date" max={today} required {...form.bind('date')} />
      </Field>
      <Field
        label="Odometer, km"
        hint={vehicle ? `Last known: ${formatKm(vehicle.odometer)}` : undefined}
      >
        <Input type="number" min={0} required {...form.bind('odometer')} />
      </Field>
      <Field label="Litres" hint={vehicle ? `Tank holds ${vehicle.tankLitres} l` : undefined}>
        <Input inputMode="decimal" required placeholder="0.00" {...form.bind('litres')} />
      </Field>
      <Field
        label="Total, €"
        hint={
          cost && millilitres
            ? `${formatMoney(Math.round((cost * 1000) / millilitres))} per litre`
            : undefined
        }
      >
        <Input inputMode="decimal" required placeholder="0.00" {...form.bind('cost')} />
      </Field>
      <Field label="Station">
        <Input required maxLength={80} {...form.bind('station')} />
      </Field>
      <label className="flex items-center gap-2 pt-5 text-sm">
        <input
          type="checkbox"
          checked={full}
          onChange={(event) => setFull(event.target.checked)}
          className="h-4 w-4 accent-zinc-900"
        />
        Filled to the brim
      </label>
    </FormDialog>
  );
}
