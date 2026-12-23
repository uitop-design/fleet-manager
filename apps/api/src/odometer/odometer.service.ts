import { addDays, daysBetween } from '@fleet-manager/shared';
import { Injectable } from '@nestjs/common';
import type { Prisma, ReadingSource, Vehicle } from '@prisma/client';
import { Clock } from '../clock/clock.service';
import { fromDbDate, toDb } from '../common/dates';
import { badRequest, notFound } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import type { Reading } from './mileage';

const PACE_DAYS = 90;

interface NewReading {
  vehicleId: string;
  date: string;
  value: number;
  source: ReadingSource;
  tripId?: string;
  fuelingId?: string;
  serviceId?: string;
}

/** The only place that writes mileage, so the odometer can never run backwards. */
@Injectable()
export class OdometerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  /** Serialises everything that touches one vehicle: two readings cannot race each other. */
  async lockVehicle(tx: Prisma.TransactionClient, id: string): Promise<Vehicle> {
    await tx.$queryRaw`SELECT "id" FROM "Vehicle" WHERE "id" = ${id} FOR UPDATE`;
    const vehicle = await tx.vehicle.findUnique({ where: { id } });
    if (!vehicle) throw notFound('Vehicle');
    return vehicle;
  }

  /** Stores a reading that fits between its neighbours and moves the vehicle's odometer on. */
  async record(tx: Prisma.TransactionClient, reading: NewReading): Promise<void> {
    if (reading.date > this.clock.today()) {
      throw badRequest('future_date', 'Readings cannot be dated in the future');
    }
    await this.assertFits(tx, reading);
    await tx.odometerReading.create({ data: { ...reading, date: toDb(reading.date) } });
    await this.refresh(tx, reading.vehicleId);
  }

  /** Recalculates the stored odometer, also after a fuel or service entry was deleted. */
  async refresh(tx: Prisma.TransactionClient, vehicleId: string): Promise<void> {
    const { _max } = await tx.odometerReading.aggregate({
      where: { vehicleId },
      _max: { value: true },
    });
    await tx.vehicle.update({ where: { id: vehicleId }, data: { odometer: _max.value ?? 0 } });
  }

  /** Average kilometres per calendar day over the last 90 days. */
  async pace(): Promise<Map<string, number>> {
    const today = this.clock.today();
    const windowStart = addDays(today, 1 - PACE_DAYS);
    const [bounds, before] = await Promise.all([
      this.prisma.odometerReading.groupBy({
        by: ['vehicleId'],
        _min: { value: true, date: true },
        _max: { value: true },
      }),
      this.prisma.odometerReading.groupBy({
        by: ['vehicleId'],
        where: { date: { lt: toDb(windowStart) } },
        _max: { value: true },
      }),
    ]);
    const baseline = new Map(before.map((row) => [row.vehicleId, row._max.value]));
    return new Map(
      bounds.map((row) => {
        const known = row._min.date ? daysBetween(fromDbDate(row._min.date), today) + 1 : 1;
        const start = baseline.get(row.vehicleId) ?? row._min.value ?? 0;
        const days = Math.max(1, Math.min(PACE_DAYS, known));
        return [row.vehicleId, ((row._max.value ?? 0) - start) / days];
      }),
    );
  }

  async readingsUntil(to: string): Promise<Map<string, Reading[]>> {
    const rows = await this.prisma.odometerReading.findMany({
      where: { date: { lte: toDb(to) } },
      select: { vehicleId: true, date: true, value: true },
    });
    const byVehicle = new Map<string, Reading[]>();
    for (const row of rows) {
      const list = byVehicle.get(row.vehicleId) ?? [];
      list.push({ date: fromDbDate(row.date), value: row.value });
      byVehicle.set(row.vehicleId, list);
    }
    return byVehicle;
  }

  private async assertFits(tx: Prisma.TransactionClient, reading: NewReading): Promise<void> {
    const { vehicleId, value } = reading;
    const date = toDb(reading.date);
    const [earlier, later] = await Promise.all([
      tx.odometerReading.findFirst({
        where: { vehicleId, date: { lt: date } },
        orderBy: { value: 'desc' },
      }),
      tx.odometerReading.findFirst({
        where: { vehicleId, date: { gt: date } },
        orderBy: { value: 'asc' },
      }),
    ]);
    if (earlier && value < earlier.value) {
      throw badRequest(
        'odometer_backwards',
        `The odometer already showed ${earlier.value} km on ${fromDbDate(earlier.date)}`,
      );
    }
    if (later && value > later.value) {
      throw badRequest(
        'odometer_ahead',
        `The odometer showed only ${later.value} km on ${fromDbDate(later.date)}`,
      );
    }
  }
}
