import type { VehicleRef } from '@fleet-manager/shared';

export const vehicleSelect = { id: true, plate: true, make: true, model: true } as const;
export const driverSelect = { id: true, name: true } as const;

export function vehicleRef(row: {
  id: string;
  plate: string;
  make: string;
  model: string;
}): VehicleRef {
  return { id: row.id, plate: row.plate, name: `${row.make} ${row.model}` };
}
