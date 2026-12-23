import { parseDecimal } from '@fleet-manager/shared';
import { useState } from 'react';
import { Field, FormDialog, Input, Select } from '../components/ui';
import { api } from '../lib/api';
import { formatKm } from '../lib/format';
import { useForm, usePlans, useSave, useToday, useVehicles } from '../lib/hooks';

/** Records a workshop visit and restarts the plans it covered. */
export function ServiceForm({
  vehicleId = '',
  planId,
  onClose,
}: {
  vehicleId?: string;
  planId?: string;
  onClose: () => void;
}) {
  const today = useToday();
  const vehicles = useVehicles();
  const plans = usePlans();
  const [planIds, setPlanIds] = useState<string[]>(planId ? [planId] : []);
  const [backInPool, setBackInPool] = useState(true);
  const form = useForm({
    vehicleId,
    date: today,
    odometer: '',
    workshop: '',
    description: '',
    cost: '',
  });
  const { values } = form;
  const cost = parseDecimal(values.cost, 2);
  const vehicle = vehicles.data?.find((item) => item.id === values.vehicleId);
  const choices = plans.data?.filter((plan) => plan.vehicle.id === values.vehicleId) ?? [];
  const names = choices.filter((plan) => planIds.includes(plan.id)).map((plan) => plan.name);
  const save = useSave(
    () =>
      api.createService({
        ...values,
        odometer: Number(values.odometer),
        description: values.description || names.join(', '),
        cost: cost ?? 0,
        planIds,
        backInPool: vehicle?.status === 'IN_SERVICE' && backInPool,
      }),
    onClose,
  );
  const toggle = (id: string) =>
    setPlanIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );

  return (
    <FormDialog
      title="Record a service"
      submit="Save service"
      busy={save.isPending}
      disabled={cost === null}
      error={save.error}
      onSubmit={() => save.mutate()}
      onClose={onClose}
    >
      <Field label="Vehicle">
        <Select
          required
          value={values.vehicleId}
          onChange={(event) => {
            form.set('vehicleId', event.target.value);
            setPlanIds([]);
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
      <Field label="Workshop">
        <Input required maxLength={80} {...form.bind('workshop')} />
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
      {choices.length > 0 && (
        <fieldset className="col-span-2">
          <legend className="mb-1.5 text-xs font-semibold text-zinc-600">Completes</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {choices.map((plan) => (
              <label key={plan.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={planIds.includes(plan.id)}
                  onChange={() => toggle(plan.id)}
                  className="h-4 w-4 accent-zinc-900"
                />
                {plan.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <Field label="Work done">
        <Input
          required={names.length === 0}
          maxLength={200}
          placeholder={names.join(', ')}
          {...form.bind('description')}
        />
      </Field>
      <Field label="Cost, €">
        <Input inputMode="decimal" required placeholder="0.00" {...form.bind('cost')} />
      </Field>
      {vehicle?.status === 'IN_SERVICE' && (
        <label className="col-span-2 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={backInPool}
            onChange={(event) => setBackInPool(event.target.checked)}
            className="h-4 w-4 accent-zinc-900"
          />
          The vehicle is back from the workshop
        </label>
      )}
    </FormDialog>
  );
}
