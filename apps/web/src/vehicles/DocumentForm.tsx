import {
  addDays,
  addMonths,
  DOCUMENT_KINDS,
  type DocumentKind,
  parseDecimal,
  type VehicleRef,
} from '@fleet-manager/shared';
import { Field, FormDialog, Input, Select } from '../components/ui';
import { api } from '../lib/api';
import { useForm, useSave, useToday } from '../lib/hooks';

/** A renewal is a new document; the one that runs the longest counts. */
export function DocumentForm({ vehicle, onClose }: { vehicle: VehicleRef; onClose: () => void }) {
  const today = useToday();
  const form = useForm({
    kind: 'INSURANCE',
    provider: '',
    issuedOn: today,
    validUntil: addDays(addMonths(today, 12), -1),
    cost: '',
  });
  const cost = parseDecimal(form.values.cost, 2);
  const save = useSave(
    () =>
      api.createDocument({
        ...form.values,
        vehicleId: vehicle.id,
        kind: form.values.kind as DocumentKind,
        cost: cost ?? 0,
      }),
    onClose,
  );
  return (
    <FormDialog
      title={`New document for ${vehicle.plate}`}
      submit="Save document"
      busy={save.isPending}
      disabled={cost === null}
      error={save.error}
      onSubmit={() => save.mutate()}
      onClose={onClose}
    >
      <Field label="Document">
        <Select {...form.bind('kind')}>
          {DOCUMENT_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {kind === 'INSURANCE' ? 'Insurance' : 'Technical inspection'}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Provider">
        <Input required maxLength={80} {...form.bind('provider')} />
      </Field>
      <Field label="Issued and paid on">
        <Input type="date" max={today} required {...form.bind('issuedOn')} />
      </Field>
      <Field label="Valid until">
        <Input type="date" required {...form.bind('validUntil')} />
      </Field>
      <Field label="Cost, €">
        <Input inputMode="decimal" required placeholder="0.00" {...form.bind('cost')} />
      </Field>
    </FormDialog>
  );
}
