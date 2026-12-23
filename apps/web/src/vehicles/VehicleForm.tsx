import {
  FUEL_TYPES,
  type FuelType,
  VEHICLE_TYPES,
  type VehicleType,
  type VehicleView,
} from '@fleet-manager/shared';
import { Field, FormDialog, Input, Select } from '../components/ui';
import { api } from '../lib/api';
import { useForm, useSave, useToday } from '../lib/hooks';

const label = (value: string) => value.charAt(0) + value.slice(1).toLowerCase();

export function VehicleForm({ vehicle, onClose }: { vehicle?: VehicleView; onClose: () => void }) {
  const today = useToday();
  const form = useForm({
    plate: vehicle?.plate ?? '',
    make: vehicle?.make ?? '',
    model: vehicle?.model ?? '',
    year: String(vehicle?.year ?? today.slice(0, 4)),
    type: vehicle?.type ?? 'VAN',
    fuel: vehicle?.fuel ?? 'DIESEL',
    tankLitres: String(vehicle?.tankLitres ?? 70),
    odometer: '0',
  });
  const save = useSave(() => {
    const { values } = form;
    const fields = {
      plate: values.plate,
      make: values.make,
      model: values.model,
      year: Number(values.year),
      type: values.type as VehicleType,
      fuel: values.fuel as FuelType,
      tankLitres: Number(values.tankLitres),
    };
    return vehicle
      ? api.updateVehicle(vehicle.id, fields)
      : api.createVehicle({ ...fields, odometer: Number(values.odometer) });
  }, onClose);

  return (
    <FormDialog
      title={vehicle ? `Edit ${vehicle.plate}` : 'Add a vehicle'}
      submit={vehicle ? 'Save vehicle' : 'Add vehicle'}
      busy={save.isPending}
      error={save.error}
      onSubmit={() => save.mutate()}
      onClose={onClose}
    >
      <Field label="Number plate">
        <Input required maxLength={12} placeholder="LK 000 XX" {...form.bind('plate')} />
      </Field>
      <Field label="Year">
        <Input type="number" min={1980} max={2100} required {...form.bind('year')} />
      </Field>
      <Field label="Make">
        <Input required maxLength={40} {...form.bind('make')} />
      </Field>
      <Field label="Model">
        <Input required maxLength={40} {...form.bind('model')} />
      </Field>
      <Field label="Type">
        <Select {...form.bind('type')}>
          {VEHICLE_TYPES.map((type) => (
            <option key={type} value={type}>
              {label(type)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Fuel">
        <Select {...form.bind('fuel')}>
          {FUEL_TYPES.map((fuel) => (
            <option key={fuel} value={fuel}>
              {label(fuel)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Tank, litres">
        <Input type="number" min={10} max={1000} required {...form.bind('tankLitres')} />
      </Field>
      {!vehicle && (
        <Field label="Odometer today, km" hint="Later it only moves with trips, fuel and services">
          <Input type="number" min={0} required {...form.bind('odometer')} />
        </Field>
      )}
    </FormDialog>
  );
}
