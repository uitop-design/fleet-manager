import { addMinutes } from '@fleet-manager/shared';

/** Keys can be handed over this long before the booked start. */
const EARLY_MINUTES = 30;
/** Whether the vehicle and the driver are back only matters shortly before the start. */
const RETURN_HORIZON_MINUTES = 12 * 60;

export const opensAt = (startsAt: string): string => addMinutes(startsAt, -EARLY_MINUTES);

export interface CheckOutFacts {
  now: string;
  startsAt: string;
  endsAt: string;
  vehicleStatus: 'ACTIVE' | 'IN_SERVICE' | 'RETIRED';
  vehicleOut: boolean;
  driverOut: boolean;
  driverActive: boolean;
  licenceUntil: string;
  insuranceUntil: string | null;
  inspectionUntil: string | null;
}

/** Everything that stands between a booking and the keys except the early hour, in words for the front desk. */
export function checkOutBlockers(facts: CheckOutFacts): string[] {
  const today = facts.now.slice(0, 10);
  const blockers: string[] = [];
  if (facts.endsAt <= facts.now) blockers.push('The booked time is over');
  if (facts.vehicleStatus === 'IN_SERVICE') blockers.push('Vehicle is in the workshop');
  if (facts.vehicleStatus === 'RETIRED') blockers.push('Vehicle is retired');
  if (facts.startsAt < addMinutes(facts.now, RETURN_HORIZON_MINUTES)) {
    if (facts.vehicleOut) blockers.push('Vehicle has not come back yet');
    if (facts.driverOut) blockers.push('Driver is still on another trip');
  }
  if (!facts.driverActive) blockers.push('Driver is no longer active');
  if (facts.licenceUntil < today) blockers.push('Driving licence has expired');
  if (facts.insuranceUntil === null || facts.insuranceUntil < today) {
    blockers.push('No valid insurance');
  }
  if (facts.inspectionUntil === null || facts.inspectionUntil < today) {
    blockers.push('No valid inspection');
  }
  return blockers;
}
