import {
  type CreateDriverInput,
  type DriverView,
  expiryLevel,
  type UpdateDriverInput,
} from '@fleet-manager/shared';
import { Injectable } from '@nestjs/common';
import { Clock } from '../clock/clock.service';
import { fromDbDate, toDb } from '../common/dates';
import { conflict, isUniqueViolation, notFound } from '../common/errors';
import { vehicleRef, vehicleSelect } from '../common/refs';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DriversService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  async list(): Promise<DriverView[]> {
    const [rows, totals] = await Promise.all([
      this.prisma.driver.findMany({
        include: {
          trips: { where: { status: 'OUT' }, include: { vehicle: { select: vehicleSelect } } },
        },
        orderBy: [{ active: 'desc' }, { name: 'asc' }],
      }),
      this.prisma.trip.groupBy({
        by: ['driverId'],
        where: { status: 'RETURNED' },
        _count: true,
        _sum: { startOdometer: true, endOdometer: true },
      }),
    ]);
    const byDriver = new Map(totals.map((row) => [row.driverId, row]));
    const today = this.clock.today();
    return rows.map((row) => {
      const total = byDriver.get(row.id);
      const licenceUntil = fromDbDate(row.licenceUntil);
      const open = row.trips[0];
      return {
        id: row.id,
        name: row.name,
        department: row.department,
        email: row.email,
        phone: row.phone,
        licenceNumber: row.licenceNumber,
        licenceUntil,
        licenceLevel: expiryLevel(licenceUntil, today),
        active: row.active,
        tripCount: total?._count ?? 0,
        distance: (total?._sum.endOdometer ?? 0) - (total?._sum.startOdometer ?? 0),
        currentVehicle: open ? vehicleRef(open.vehicle) : null,
      };
    });
  }

  async create(input: CreateDriverInput): Promise<{ id: string }> {
    return this.save(() =>
      this.prisma.driver.create({
        data: { ...input, licenceUntil: toDb(input.licenceUntil) },
        select: { id: true },
      }),
    );
  }

  async update(id: string, input: UpdateDriverInput): Promise<{ id: string }> {
    const driver = await this.prisma.driver.findUnique({ where: { id } });
    if (!driver) throw notFound('Driver');
    if (input.active === false && driver.active) {
      const open = await this.prisma.trip.count({
        where: { driverId: id, status: { in: ['BOOKED', 'OUT'] } },
      });
      if (open > 0) {
        throw conflict('driver_has_trips', `${driver.name} still has ${open} open trips`);
      }
    }
    return this.save(() =>
      this.prisma.driver.update({
        where: { id },
        data: { ...input, licenceUntil: input.licenceUntil ? toDb(input.licenceUntil) : undefined },
        select: { id: true },
      }),
    );
  }

  private async save<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw conflict('duplicate_driver', 'Email or licence number is already in use');
      }
      throw error;
    }
  }
}
