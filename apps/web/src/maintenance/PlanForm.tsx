import type { VehicleView } from '@fleet-manager/shared';
import { useState } from 'react';
import { Field, FormDialog, Input, Select } from '../components/ui';
import { api } from '../lib/api';
import { formatKm } from '../lib/format';
import { useForm, useSave, useToday, useVehicles } from '../lib/hooks';

const numberOrNull = (text: string) => (text.trim() === '' ? null : Number(text));

export function PlanForm({ vehicle, onClose }: { vehicle?: VehicleView; onClose: () => void }) {
  const today = useToday();
  const vehicles = useVehicles();
  const [vehicleId, setVehicleId] = useState(vehicle?.id ?? '');
  const form = useForm({
    name: '',
    intervalKm: '',
    intervalMonths: '',
    lastDate: today,
    lastOdometer: vehicle ? String(vehicle.odometer) : '',
  });
  const save = useSave(
    () =>
      api.createPlan({
        vehicleId,
        name: form.values.name,
        intervalKm: numberOrNull(form.values.intervalKm),
        intervalMonths: numberOrNull(form.values.intervalMonths),
        lastDate: form.values.lastDate,
        lastOdometer: Number(form.values.lastOdometer),
      }),
    onClose,
  );
  const selected = vehicles.data?.find((item) => item.id === vehicleId);

  return (
    <FormDialog
      title="New service plan"
      submit="Save plan"
      busy={save.isPending}
      error={save.error}
      onSubmit={() => save.mutate()}
      onClose={onClose}
    >
      <Field label="Vehicle">
        <Select
          required
          value={vehicleId}
          onChange={(event) => {
            setVehicleId(event.target.value);
            const next = vehicles.data?.find((item) => item.id === event.target.value);
            form.set('lastOdometer', next ? String(next.odometer) : '');
          }}
        >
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
      <Field label="Service">
        <Input required maxLength={60} placeholder="Coolant change" {...form.bind('name')} />
      </Field>
      <Field label="Every … km">
        <Input type="number" min={500} max={500000} {...form.bind('intervalKm')} />
      </Field>
      <Field label="Every … months" hint="With both set, whichever comes first counts">
        <Input type="number" min={1} max={120} {...form.bind('intervalMonths')} />
      </Field>
      <Field label="Last done on">
        <Input type="date" max={today} required {...form.bind('lastDate')} />
      </Field>
      <Field
        label="Odometer back then, km"
        hint={selected ? `Now: ${formatKm(selected.odometer)}` : undefined}
      >
        <Input type="number" min={0} required {...form.bind('lastOdometer')} />
      </Field>
    </FormDialog>
  );
}
