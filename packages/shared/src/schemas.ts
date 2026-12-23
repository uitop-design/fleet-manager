import { z } from 'zod';
import { isIsoDate, isIsoTime } from './dates';
import { DOCUMENT_KINDS } from './documents';

export const VEHICLE_TYPES = ['CAR', 'VAN', 'TRUCK'] as const;
export type VehicleType = (typeof VEHICLE_TYPES)[number];

export const FUEL_TYPES = ['PETROL', 'DIESEL', 'HYBRID'] as const;
export type FuelType = (typeof FUEL_TYPES)[number];

export const VEHICLE_STATUSES = ['ACTIVE', 'IN_SERVICE', 'RETIRED'] as const;
export type VehicleStatus = (typeof VEHICLE_STATUSES)[number];

export const TRIP_STATUSES = ['BOOKED', 'OUT', 'RETURNED', 'CANCELLED'] as const;
export type TripStatus = (typeof TRIP_STATUSES)[number];

const id = z.string().min(1, 'Required');
const text = (max: number) => z.string().trim().min(1, 'Required').max(max);
const note = z.string().trim().max(500);
export const isoDate = z.string().refine(isIsoDate, 'Use a date like 2026-12-23');
export const isoTime = z.string().refine(isIsoTime, 'Use a time like 2026-12-23T10:40');
const odometer = z.number().int('Whole kilometres only').min(0).max(2_000_000);
const cents = z.number().int('Amounts are whole cents').min(0).max(100_000_000);

const vehicleFields = z.object({
  plate: text(12).transform((value) => value.toUpperCase().replace(/\s+/g, ' ')),
  make: text(40),
  model: text(40),
  year: z.number().int().min(1980).max(2100),
  type: z.enum(VEHICLE_TYPES),
  fuel: z.enum(FUEL_TYPES),
  tankLitres: z.number().int().min(10).max(1000),
});
export const createVehicleSchema = vehicleFields.extend({ odometer });
export type CreateVehicleInput = z.infer<typeof createVehicleSchema>;

export const updateVehicleSchema = vehicleFields
  .extend({ status: z.enum(VEHICLE_STATUSES) })
  .partial();
export type UpdateVehicleInput = z.infer<typeof updateVehicleSchema>;

export const createDriverSchema = z.object({
  name: text(80),
  department: text(60),
  email: z.email('Use an address like name@example.com'),
  phone: text(30),
  licenceNumber: text(30),
  licenceUntil: isoDate,
});
export type CreateDriverInput = z.infer<typeof createDriverSchema>;

export const updateDriverSchema = createDriverSchema.extend({ active: z.boolean() }).partial();
export type UpdateDriverInput = z.infer<typeof updateDriverSchema>;

export const createTripSchema = z
  .object({
    vehicleId: id,
    driverId: id,
    purpose: text(120),
    destination: text(80),
    startsAt: isoTime,
    endsAt: isoTime,
  })
  .refine((trip) => trip.endsAt > trip.startsAt, {
    message: 'The return has to be after the start',
    path: ['endsAt'],
  });
export type CreateTripInput = z.infer<typeof createTripSchema>;

export const updateTripSchema = z.object({
  vehicleId: id.optional(),
  driverId: id.optional(),
  purpose: text(120).optional(),
  destination: text(80).optional(),
  startsAt: isoTime.optional(),
  endsAt: isoTime.optional(),
});
export type UpdateTripInput = z.infer<typeof updateTripSchema>;

export const checkOutSchema = z.object({ odometer });
export type CheckOutInput = z.infer<typeof checkOutSchema>;

export const returnTripSchema = z.object({ odometer, note: note.default('') });
export type ReturnTripInput = z.infer<typeof returnTripSchema>;

export const tripQuerySchema = z.object({
  status: z.enum(TRIP_STATUSES).optional(),
  vehicleId: id.optional(),
  driverId: id.optional(),
  /** Trips touching the range, both days included. */
  from: isoDate.optional(),
  to: isoDate.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(20),
});
export type TripQuery = z.infer<typeof tripQuerySchema>;

export const createFuelSchema = z.object({
  vehicleId: id,
  driverId: id.nullable().default(null),
  date: isoDate,
  odometer,
  millilitres: z.number().int().min(100, 'Too little fuel').max(1_000_000),
  cost: cents.min(1, 'Required'),
  full: z.boolean(),
  station: text(80),
});
export type CreateFuelInput = z.infer<typeof createFuelSchema>;

export const fuelQuerySchema = z.object({
  vehicleId: id.optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
});
export type FuelQuery = z.infer<typeof fuelQuerySchema>;

export const createPlanSchema = z
  .object({
    vehicleId: id,
    name: text(60),
    intervalKm: z.number().int().min(500).max(500_000).nullable(),
    intervalMonths: z.number().int().min(1).max(120).nullable(),
    lastDate: isoDate,
    lastOdometer: odometer,
  })
  .refine((plan) => plan.intervalKm !== null || plan.intervalMonths !== null, {
    message: 'Set a mileage interval, a time interval or both',
    path: ['intervalKm'],
  });
export type CreatePlanInput = z.infer<typeof createPlanSchema>;

export const createServiceSchema = z.object({
  vehicleId: id,
  date: isoDate,
  odometer,
  workshop: text(80),
  description: text(200),
  cost: cents,
  /** Plans this visit completes; their next due point is counted from here. */
  planIds: z.array(id).default([]),
  /** Puts a vehicle that was in the workshop back into the pool. */
  backInPool: z.boolean().default(false),
});
export type CreateServiceInput = z.infer<typeof createServiceSchema>;

export const createDocumentSchema = z
  .object({
    vehicleId: id,
    kind: z.enum(DOCUMENT_KINDS),
    issuedOn: isoDate,
    validUntil: isoDate,
    provider: text(80),
    cost: cents,
  })
  .refine((document) => document.validUntil > document.issuedOn, {
    message: 'Has to end after the issue date',
    path: ['validUntil'],
  });
export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;

export const reportQuerySchema = z
  .object({ from: isoDate, to: isoDate })
  .refine((range) => range.from <= range.to, {
    message: 'The range ends before it starts',
    path: ['to'],
  });
export type ReportQuery = z.infer<typeof reportQuerySchema>;
