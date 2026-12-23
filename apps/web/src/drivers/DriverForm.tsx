import type { DriverView } from '@fleet-manager/shared';
import { useState } from 'react';
import { Field, FormDialog, Input } from '../components/ui';
import { api } from '../lib/api';
import { useForm, useSave } from '../lib/hooks';

export function DriverForm({ driver, onClose }: { driver?: DriverView; onClose: () => void }) {
  const [active, setActive] = useState(driver?.active ?? true);
  const form = useForm({
    name: driver?.name ?? '',
    department: driver?.department ?? '',
    email: driver?.email ?? '',
    phone: driver?.phone ?? '',
    licenceNumber: driver?.licenceNumber ?? '',
    licenceUntil: driver?.licenceUntil ?? '',
  });
  const save = useSave(
    () =>
      driver
        ? api.updateDriver(driver.id, { ...form.values, active })
        : api.createDriver(form.values),
    onClose,
  );
  return (
    <FormDialog
      title={driver ? driver.name : 'Add a driver'}
      submit={driver ? 'Save driver' : 'Add driver'}
      busy={save.isPending}
      error={save.error}
      onSubmit={() => save.mutate()}
      onClose={onClose}
    >
      <Field label="Name">
        <Input required maxLength={80} {...form.bind('name')} />
      </Field>
      <Field label="Department">
        <Input required maxLength={60} {...form.bind('department')} />
      </Field>
      <Field label="Email">
        <Input type="email" required {...form.bind('email')} />
      </Field>
      <Field label="Phone">
        <Input required maxLength={30} {...form.bind('phone')} />
      </Field>
      <Field label="Licence number">
        <Input required maxLength={30} {...form.bind('licenceNumber')} />
      </Field>
      <Field label="Licence valid until">
        <Input type="date" required {...form.bind('licenceUntil')} />
      </Field>
      {driver && (
        <label className="col-span-2 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
            className="h-4 w-4 accent-zinc-900"
          />
          Can book and drive
        </label>
      )}
    </FormDialog>
  );
}
