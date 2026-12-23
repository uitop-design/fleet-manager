import {
  addDays,
  addMinutes,
  type CheckOutInput,
  type CreateTripInput,
  createTripSchema,
  dayOf,
  daysBetween,
  type Page,
  type ReturnTripInput,
  type TripQuery,
  type TripView,
  type UpdateTripInput,
} from '@fleet-manager/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Clock } from '../clock/clock.service';
import { fromDbDate, fromDbTime, fromDbTimeOrNull, toDb } from '../common/dates';
import { badRequest, conflict, notFound } from '../common/errors';
import { vehicleRef, vehicleSelect } from '../common/refs';
import { type CurrentDocuments, DocumentsService } from '../documents/documents.service';
import { OdometerService } from '../odometer/odometer.service';
import { PrismaService } from '../prisma/prisma.service';
import { checkOutBlockers, opensAt } from './checkout-rules';

const include = {
  vehicle: { select: { ...vehicleSelect, odometer: true, status: true } },
  driver: { select: { id: true, name: true, active: true, licenceUntil: true } },
} satisfies Prisma.TripInclude;

type TripRow = Prisma.TripGetPayload<{ include: typeof include }>;

interface Context {
  now: string;
  documents: Map<string, CurrentDocuments>;
  vehiclesOut: Set<string>;
  driversOut: Set<string>;
}

const MAX_TRIP_DAYS = 30;
/** More than this per started day is a typo, not a trip. */
const MAX_KM_PER_DAY = 1500;
/** Bookings that begin "now" may lag behind the clock a little while the form is filled in. */
const BOOKING_GRACE_MINUTES = 15;

@Injectable()
export class TripsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly documents: DocumentsService,
    private readonly odometer: OdometerService,
    private readonly clock: Clock,
  ) {}

  async list(query: TripQuery): Promise<Page<TripView>> {
    const where: Prisma.TripWhereInput = {
      status: query.status,
      vehicleId: query.vehicleId,
      driverId: query.driverId,
      startsAt: query.to ? { lt: toDb(addDays(query.to, 1)) } : undefined,
      OR: query.from
        ? [
            { endsAt: { gte: toDb(query.from) } },
            { returnedAt: { gte: toDb(query.from) } },
            { status: 'OUT' },
          ]
        : undefined,
    };
    const [rows, total] = await Promise.all([
      this.prisma.trip.findMany({
        where,
        include,
        orderBy: [{ startsAt: 'desc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.trip.count({ where }),
    ]);
    return {
      items: await this.toViews(rows),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  /** Trips that are out, the one due back first at the top. */
  async out(): Promise<TripView[]> {
    const rows = await this.prisma.trip.findMany({
      where: { status: 'OUT' },
      include,
      orderBy: { endsAt: 'asc' },
    });
    return this.toViews(rows);
  }

  async upcoming(take?: number): Promise<TripView[]> {
    const rows = await this.prisma.trip.findMany({
      where: { status: 'BOOKED', endsAt: { gt: toDb(this.clock.now()) } },
      include,
      orderBy: { startsAt: 'asc' },
      take,
    });
    return this.toViews(rows);
  }

  async get(id: string): Promise<TripView> {
    const [view] = await this.toViews([await this.row(this.prisma, id)]);
    if (!view) throw notFound('Trip');
    return view;
  }

  async create(input: CreateTripInput): Promise<TripView> {
    if (input.startsAt < addMinutes(this.clock.now(), -BOOKING_GRACE_MINUTES)) {
      throw badRequest('starts_in_past', 'A booking cannot start in the past');
    }
    const id = await this.guardOverlap(() =>
      this.prisma.$transaction(async (tx) => {
        await this.assertBookable(tx, input);
        const trip = await tx.trip.create({
          data: { ...input, startsAt: toDb(input.startsAt), endsAt: toDb(input.endsAt) },
        });
        return trip.id;
      }),
    );
    return this.get(id);
  }

  /** Bookings can change completely; once the vehicle is out only the return can move. */
  async update(id: string, input: UpdateTripInput): Promise<TripView> {
    await this.guardOverlap(() =>
      this.prisma.$transaction(async (tx) => {
        const row = await this.row(tx, id);
        if (row.status !== 'BOOKED' && row.status !== 'OUT') {
          throw conflict('trip_closed', 'Finished and cancelled trips cannot be changed');
        }
        if (row.status === 'OUT' && Object.keys(input).some((key) => key !== 'endsAt')) {
          throw conflict('trip_out', 'Only the return time can change while the vehicle is out');
        }
        const next = {
          vehicleId: input.vehicleId ?? row.vehicleId,
          driverId: input.driverId ?? row.driverId,
          purpose: input.purpose ?? row.purpose,
          destination: input.destination ?? row.destination,
          startsAt: input.startsAt ?? fromDbTime(row.startsAt),
          endsAt: input.endsAt ?? fromDbTime(row.endsAt),
        };
        if (!createTripSchema.safeParse(next).success) {
          throw badRequest('invalid_range', 'The return has to be after the start');
        }
        if (
          input.startsAt &&
          input.startsAt < addMinutes(this.clock.now(), -BOOKING_GRACE_MINUTES)
        ) {
          throw badRequest('starts_in_past', 'A booking cannot start in the past');
        }
        if (row.status === 'OUT' && next.endsAt <= this.clock.now()) {
          throw badRequest('ends_in_past', 'The new return time has already passed');
        }
        await this.assertBookable(tx, next, id);
        await tx.trip.update({
          where: { id },
          data: { ...next, startsAt: toDb(next.startsAt), endsAt: toDb(next.endsAt) },
        });
      }),
    );
    return this.get(id);
  }

  async cancel(id: string): Promise<TripView> {
    const { count } = await this.prisma.trip.updateMany({
      where: { id, status: 'BOOKED' },
      data: { status: 'CANCELLED' },
    });
    if (count === 0) {
      await this.row(this.prisma, id);
      throw conflict('not_booked', 'Only a booking that has not started can be cancelled');
    }
    return this.get(id);
  }

  /** Hands over the keys and notes the mileage at the start. */
  async checkOut(id: string, input: CheckOutInput): Promise<TripView> {
    await this.prisma.$transaction(async (tx) => {
      const { vehicleId } = await this.row(tx, id);
      const vehicle = await this.odometer.lockVehicle(tx, vehicleId);
      const row = await this.row(tx, id);
      if (row.status !== 'BOOKED') throw conflict('not_booked', 'This trip has already started');

      const opens = opensAt(fromDbTime(row.startsAt));
      if (this.clock.now() < opens) {
        throw conflict('too_early', `Keys are handed over from ${opens.replace('T', ' ')}`);
      }
      const [blocker] = this.blockers(row, await this.context());
      if (blocker) throw conflict('check_out_blocked', blocker);
      if (input.odometer < vehicle.odometer) {
        throw badRequest(
          'odometer_backwards',
          `The last known mileage is ${vehicle.odometer} km, the start cannot be lower`,
        );
      }
      const now = this.clock.now();
      await tx.trip.update({
        where: { id },
        data: { status: 'OUT', checkedOutAt: toDb(now), startOdometer: input.odometer },
      });
      await this.odometer.record(tx, {
        vehicleId,
        date: dayOf(now),
        value: input.odometer,
        source: 'CHECK_OUT',
        tripId: id,
      });
    });
    return this.get(id);
  }

  async return(id: string, input: ReturnTripInput): Promise<TripView> {
    await this.prisma.$transaction(async (tx) => {
      const { vehicleId } = await this.row(tx, id);
      const vehicle = await this.odometer.lockVehicle(tx, vehicleId);
      const row = await this.row(tx, id);
      if (row.status !== 'OUT' || row.startOdometer === null || row.checkedOutAt === null) {
        throw conflict('not_out', 'This vehicle is not out on that trip');
      }
      // Fuel stops during the trip may already have pushed the odometer past the start value.
      if (input.odometer < vehicle.odometer) {
        throw badRequest(
          'odometer_backwards',
          `The last known mileage is ${vehicle.odometer} km, the return cannot be lower`,
        );
      }
      const now = this.clock.now();
      const days = daysBetween(fromDbDate(row.checkedOutAt), dayOf(now)) + 1;
      const distance = input.odometer - row.startOdometer;
      if (distance > days * MAX_KM_PER_DAY) {
        throw badRequest('odometer_jump', `${distance} km in ${days} days: check the reading`);
      }
      await tx.trip.update({
        where: { id },
        data: {
          status: 'RETURNED',
          returnedAt: toDb(now),
          endOdometer: input.odometer,
          note: input.note,
        },
      });
      await this.odometer.record(tx, {
        vehicleId,
        date: dayOf(now),
        value: input.odometer,
        source: 'RETURN',
        tripId: id,
      });
    });
    return this.get(id);
  }

  private async row(tx: Prisma.TransactionClient, id: string): Promise<TripRow> {
    const row = await tx.trip.findUnique({ where: { id }, include });
    if (!row) throw notFound('Trip');
    return row;
  }

  private async assertBookable(
    tx: Prisma.TransactionClient,
    trip: CreateTripInput,
    ownId?: string,
  ): Promise<void> {
    const [vehicle, driver] = await Promise.all([
      tx.vehicle.findUnique({ where: { id: trip.vehicleId } }),
      tx.driver.findUnique({ where: { id: trip.driverId } }),
    ]);
    if (!vehicle) throw notFound('Vehicle');
    if (!driver) throw notFound('Driver');
    if (vehicle.status === 'RETIRED') {
      throw conflict('vehicle_retired', `${vehicle.plate} is retired`);
    }
    if (!driver.active) throw conflict('driver_inactive', `${driver.name} is no longer active`);
    if (fromDbDate(driver.licenceUntil) < dayOf(trip.endsAt)) {
      throw conflict(
        'licence_expired',
        `${driver.name}'s licence ends on ${fromDbDate(driver.licenceUntil)}, before the return`,
      );
    }
    if (daysBetween(dayOf(trip.startsAt), dayOf(trip.endsAt)) > MAX_TRIP_DAYS) {
      throw badRequest('trip_too_long', `Trips are limited to ${MAX_TRIP_DAYS} days`);
    }

    const start = toDb(trip.startsAt);
    // A late vehicle has no end yet: it blocks everything that starts before it is back.
    const stillOut = trip.startsAt <= this.clock.now();
    const clash = await tx.trip.findFirst({
      where: {
        id: ownId ? { not: ownId } : undefined,
        startsAt: { lt: toDb(trip.endsAt) },
        AND: [
          { OR: [{ vehicleId: trip.vehicleId }, { driverId: trip.driverId }] },
          {
            OR: [
              { status: { in: ['BOOKED', 'OUT'] }, endsAt: { gt: start } },
              ...(stillOut ? [{ status: 'OUT' as const }] : []),
            ],
          },
        ],
      },
      orderBy: { startsAt: 'asc' },
    });
    if (!clash) return;
    if (clash.status === 'OUT' && clash.endsAt <= start) {
      const who = clash.vehicleId === trip.vehicleId ? vehicle.plate : driver.name;
      throw conflict('still_out', `${who} is late and has not come back yet`);
    }
    const period = `${fromDbTime(clash.startsAt)} – ${fromDbTime(clash.endsAt)}`.replaceAll(
      'T',
      ' ',
    );
    if (clash.vehicleId === trip.vehicleId) {
      throw conflict('vehicle_overlap', `${vehicle.plate} is already taken ${period}`);
    }
    throw conflict('driver_overlap', `${driver.name} already has a trip ${period}`);
  }

  /** Two people booking at the same moment both pass the check above; Postgres stops the second. */
  private async guardOverlap<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientUnknownRequestError ||
        error instanceof Prisma.PrismaClientKnownRequestError
      ) {
        if (error.message.includes('Trip_vehicle_no_overlap')) {
          throw conflict('vehicle_overlap', 'Someone has just booked this vehicle');
        }
        if (error.message.includes('Trip_driver_no_overlap')) {
          throw conflict('driver_overlap', 'This driver has just been booked elsewhere');
        }
      }
      throw error;
    }
  }

  private async context(): Promise<Context> {
    const [documents, out] = await Promise.all([
      this.documents.current(),
      this.prisma.trip.findMany({
        where: { status: 'OUT' },
        select: { vehicleId: true, driverId: true },
      }),
    ]);
    return {
      now: this.clock.now(),
      documents,
      vehiclesOut: new Set(out.map((trip) => trip.vehicleId)),
      driversOut: new Set(out.map((trip) => trip.driverId)),
    };
  }

  private blockers(row: TripRow, context: Context): string[] {
    const documents = context.documents.get(row.vehicleId);
    return checkOutBlockers({
      now: context.now,
      startsAt: fromDbTime(row.startsAt),
      endsAt: fromDbTime(row.endsAt),
      vehicleStatus: row.vehicle.status,
      vehicleOut: context.vehiclesOut.has(row.vehicleId),
      driverOut: context.driversOut.has(row.driverId),
      driverActive: row.driver.active,
      licenceUntil: fromDbDate(row.driver.licenceUntil),
      insuranceUntil: documents?.INSURANCE?.validUntil ?? null,
      inspectionUntil: documents?.INSPECTION?.validUntil ?? null,
    });
  }

  private async toViews(rows: TripRow[]): Promise<TripView[]> {
    const context = await this.context();
    return rows.map((row) => ({
      id: row.id,
      status: row.status,
      vehicle: { ...vehicleRef(row.vehicle), odometer: row.vehicle.odometer },
      driver: { id: row.driver.id, name: row.driver.name },
      purpose: row.purpose,
      destination: row.destination,
      startsAt: fromDbTime(row.startsAt),
      endsAt: fromDbTime(row.endsAt),
      checkedOutAt: fromDbTimeOrNull(row.checkedOutAt),
      returnedAt: fromDbTimeOrNull(row.returnedAt),
      startOdometer: row.startOdometer,
      endOdometer: row.endOdometer,
      distance:
        row.startOdometer === null || row.endOdometer === null
          ? null
          : row.endOdometer - row.startOdometer,
      note: row.note,
      late: row.status === 'OUT' && fromDbTime(row.endsAt) < context.now,
      opensAt: opensAt(fromDbTime(row.startsAt)),
      blockers: row.status === 'BOOKED' ? this.blockers(row, context) : [],
    }));
  }
}
