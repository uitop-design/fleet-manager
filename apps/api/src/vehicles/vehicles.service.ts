import {
  type Availability,
  averageConsumption,
  type CreateVehicleInput,
  isHighConsumption,
  type UpdateVehicleInput,
  type VehicleDetail,
  type VehicleView,
} from '@fleet-manager/shared';
import { Injectable } from '@nestjs/common';
import { Clock } from '../clock/clock.service';
import { toDb } from '../common/dates';
import { conflict, isUniqueViolation, notFound } from '../common/errors';
import { vehicleRef } from '../common/refs';
import { DocumentsService } from '../documents/documents.service';
import { FuelService } from '../fuel/fuel.service';
import { MaintenanceService } from '../maintenance/maintenance.service';
import { OdometerService } from '../odometer/odometer.service';
import { PrismaService } from '../prisma/prisma.service';
import { TripsService } from '../trips/trips.service';

@Injectable()
export class VehiclesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly odometer: OdometerService,
    private readonly documents: DocumentsService,
    private readonly maintenance: MaintenanceService,
    private readonly fuel: FuelService,
    private readonly trips: TripsService,
  ) {}

  async list(): Promise<VehicleView[]> {
    const [vehicles, pace, documents, plans, segments, out, upcoming] = await Promise.all([
      this.prisma.vehicle.findMany({ orderBy: [{ type: 'asc' }, { plate: 'asc' }] }),
      this.odometer.pace(),
      this.documents.current(),
      this.maintenance.plans(),
      this.fuel.segments(),
      this.trips.out(),
      this.trips.upcoming(),
    ]);
    return vehicles.map((vehicle) => {
      const trip = out.find((item) => item.vehicle.id === vehicle.id);
      const booking = upcoming.find((item) => item.vehicle.id === vehicle.id);
      // Plans arrive most urgent first.
      const plan = plans.find((item) => item.vehicle.id === vehicle.id);
      const availability: Availability =
        vehicle.status !== 'ACTIVE' ? vehicle.status : trip ? 'OUT' : 'AVAILABLE';
      return {
        ...vehicleRef(vehicle),
        make: vehicle.make,
        model: vehicle.model,
        year: vehicle.year,
        type: vehicle.type,
        fuel: vehicle.fuel,
        tankLitres: vehicle.tankLitres,
        status: vehicle.status,
        availability,
        odometer: vehicle.odometer,
        kmPerDay: Math.round(pace.get(vehicle.id) ?? 0),
        consumption: averageConsumption(segments.get(vehicle.id) ?? []),
        currentTrip: trip
          ? { id: trip.id, driver: trip.driver.name, endsAt: trip.endsAt, late: trip.late }
          : null,
        nextBooking: booking
          ? { id: booking.id, driver: booking.driver.name, startsAt: booking.startsAt }
          : null,
        insurance: documents.get(vehicle.id)?.INSURANCE ?? null,
        inspection: documents.get(vehicle.id)?.INSPECTION ?? null,
        nextService: plan
          ? { name: plan.name, level: plan.level, kmLeft: plan.kmLeft, daysLeft: plan.daysLeft }
          : null,
      };
    });
  }

  async get(id: string): Promise<VehicleDetail> {
    const vehicle = (await this.list()).find((item) => item.id === id);
    if (!vehicle) throw notFound('Vehicle');
    const [plans, documents, services, fuelings, trips, segments] = await Promise.all([
      this.maintenance.plans(id),
      this.documents.forVehicle(id),
      this.maintenance.services(id, 8),
      this.fuel.list({ vehicleId: id, page: 1, pageSize: 8 }),
      this.trips.list({ vehicleId: id, page: 1, pageSize: 8 }),
      this.fuel.segments(id),
    ]);
    const all = segments.get(id) ?? [];
    return {
      ...vehicle,
      plans,
      documents,
      services,
      fuelings: fuelings.items,
      trips: trips.items,
      segments: all.map((segment) => ({
        date: segment.date,
        per100: segment.per100,
        distance: segment.distance,
        high: isHighConsumption(segment, all),
      })),
    };
  }

  async create(input: CreateVehicleInput): Promise<{ id: string }> {
    return this.save(input.plate, () =>
      this.prisma.vehicle.create({
        data: {
          ...input,
          readings: {
            create: { date: toDb(this.clock.today()), value: input.odometer, source: 'INITIAL' },
          },
        },
        select: { id: true },
      }),
    );
  }

  /** Mileage is missing here on purpose: it only moves with trips, fuel and services. */
  async update(id: string, input: UpdateVehicleInput): Promise<{ id: string }> {
    return this.save(input.plate ?? '', () =>
      this.prisma.$transaction(async (tx) => {
        const vehicle = await this.odometer.lockVehicle(tx, id);
        if (input.status && input.status !== vehicle.status && input.status !== 'ACTIVE') {
          const open = await tx.trip.groupBy({
            by: ['status'],
            where: { vehicleId: id, status: { in: ['BOOKED', 'OUT'] } },
          });
          if (open.some((row) => row.status === 'OUT')) {
            throw conflict('vehicle_out', `${vehicle.plate} is out, record the return first`);
          }
          if (input.status === 'RETIRED' && open.length > 0) {
            throw conflict('vehicle_booked', `${vehicle.plate} still has bookings`);
          }
        }
        return tx.vehicle.update({ where: { id }, data: input, select: { id: true } });
      }),
    );
  }

  private async save<T>(plate: string, work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw conflict('duplicate_plate', `There already is a vehicle ${plate}`);
      }
      throw error;
    }
  }
}
