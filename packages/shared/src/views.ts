import type { DocumentKind, DueLevel } from './documents';
import type { PlanDue } from './maintenance';
import type { FuelType, TripStatus, VehicleStatus, VehicleType } from './schemas';

/** What the API returns. The API implements these shapes and the web app reads them. */

export interface VehicleRef {
  id: string;
  plate: string;
  name: string;
}

export interface DriverRef {
  id: string;
  name: string;
}

export interface TripView {
  id: string;
  status: TripStatus;
  vehicle: VehicleRef & { odometer: number };
  driver: DriverRef;
  purpose: string;
  destination: string;
  startsAt: string;
  endsAt: string;
  checkedOutAt: string | null;
  returnedAt: string | null;
  startOdometer: number | null;
  endOdometer: number | null;
  distance: number | null;
  note: string;
  /** Still out after the planned return. */
  late: boolean;
  /** The keys are handed over from this moment on. */
  opensAt: string;
  /** What else stands in the way of the keys; empty for anything but a booking. */
  blockers: string[];
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface DocumentView {
  id: string;
  kind: DocumentKind;
  issuedOn: string;
  validUntil: string;
  provider: string;
  cost: number;
  level: DueLevel;
  daysLeft: number;
}

export interface PlanView extends PlanDue {
  id: string;
  name: string;
  vehicle: VehicleRef;
  odometer: number;
  intervalKm: number | null;
  intervalMonths: number | null;
  lastDate: string;
  lastOdometer: number;
}

export interface ServiceView {
  id: string;
  vehicle: VehicleRef;
  date: string;
  odometer: number;
  workshop: string;
  description: string;
  cost: number;
  plans: { id: string; name: string }[];
}

export interface FuelView {
  id: string;
  vehicle: VehicleRef;
  driver: DriverRef | null;
  date: string;
  odometer: number;
  millilitres: number;
  cost: number;
  full: boolean;
  station: string;
  /** Set on full fills that close a tank-to-tank segment. */
  consumption: { per100: number; distance: number; high: boolean } | null;
}

export type Availability = 'AVAILABLE' | 'OUT' | 'IN_SERVICE' | 'RETIRED';

export interface VehicleView extends VehicleRef {
  make: string;
  model: string;
  year: number;
  type: VehicleType;
  fuel: FuelType;
  tankLitres: number;
  status: VehicleStatus;
  availability: Availability;
  odometer: number;
  kmPerDay: number;
  /** Litres per 100 km over all closed segments. */
  consumption: number | null;
  currentTrip: { id: string; driver: string; endsAt: string; late: boolean } | null;
  nextBooking: { id: string; driver: string; startsAt: string } | null;
  insurance: DocumentView | null;
  inspection: DocumentView | null;
  nextService: {
    name: string;
    level: DueLevel;
    kmLeft: number | null;
    daysLeft: number | null;
  } | null;
}

export interface VehicleDetail extends VehicleView {
  plans: PlanView[];
  documents: DocumentView[];
  services: ServiceView[];
  fuelings: FuelView[];
  trips: TripView[];
  segments: { date: string; per100: number; distance: number; high: boolean }[];
}

export interface DriverView extends DriverRef {
  department: string;
  email: string;
  phone: string;
  licenceNumber: string;
  licenceUntil: string;
  licenceLevel: DueLevel;
  active: boolean;
  tripCount: number;
  distance: number;
  currentVehicle: VehicleRef | null;
}

export type AlertKind = 'SERVICE' | 'LICENCE' | DocumentKind;

export interface AlertView {
  id: string;
  kind: AlertKind;
  level: Exclude<DueLevel, 'OK'>;
  title: string;
  vehicle: VehicleRef | null;
  driver: DriverRef | null;
  daysLeft: number | null;
  kmLeft: number | null;
}

export interface CostSplit {
  fuel: number;
  service: number;
  documents: number;
  total: number;
}

export interface CostMonth extends CostSplit {
  month: string;
  distance: number;
  perKm: number | null;
}

export interface VehicleCosts extends CostSplit {
  vehicle: VehicleRef;
  type: VehicleType;
  distance: number;
  /** Cents per kilometre; null when the vehicle did not move. */
  perKm: number | null;
  consumption: number | null;
}

export interface CostReport {
  from: string;
  to: string;
  totals: CostSplit & { distance: number; perKm: number | null; consumption: number | null };
  months: CostMonth[];
  vehicles: VehicleCosts[];
}

export interface DashboardView {
  now: string;
  counts: Record<Availability, number>;
  out: TripView[];
  upcoming: TripView[];
  alerts: AlertView[];
  months: CostMonth[];
}
