import {
  type CreateFuelInput,
  type Fill,
  type FuelQuery,
  type FuelView,
  isHighConsumption,
  type Page,
  type TankSegment,
  tankSegments,
} from '@fleet-manager/shared';
import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { fromDbDate, toDb } from '../common/dates';
import { badRequest, notFound } from '../common/errors';
import { driverSelect, vehicleRef, vehicleSelect } from '../common/refs';
import { OdometerService } from '../odometer/odometer.service';
import { PrismaService } from '../prisma/prisma.service';

const include = {
  vehicle: { select: vehicleSelect },
  driver: { select: driverSelect },
} satisfies Prisma.FuelingInclude;

/** Pumps and gauges are not exact, so a little over the nominal tank size is accepted. */
const TANK_TOLERANCE = 1.05;

@Injectable()
export class FuelService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly odometer: OdometerService,
  ) {}

  async list(
    query: FuelQuery,
  ): Promise<Page<FuelView> & { totals: { cost: number; millilitres: number } }> {
    const where: Prisma.FuelingWhereInput = {
      vehicleId: query.vehicleId,
      date: {
        gte: query.from ? toDb(query.from) : undefined,
        lte: query.to ? toDb(query.to) : undefined,
      },
    };
    const [rows, totals, segments] = await Promise.all([
      this.prisma.fueling.findMany({
        where,
        include,
        orderBy: [{ date: 'desc' }, { odometer: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.fueling.aggregate({
        where,
        _count: true,
        _sum: { cost: true, millilitres: true },
      }),
      this.segments(query.vehicleId),
    ]);
    const items = rows.map((row): FuelView => {
      const all = segments.get(row.vehicleId) ?? [];
      const segment = all.find((item) => item.fillId === row.id);
      return {
        id: row.id,
        vehicle: vehicleRef(row.vehicle),
        driver: row.driver,
        date: fromDbDate(row.date),
        odometer: row.odometer,
        millilitres: row.millilitres,
        cost: row.cost,
        full: row.full,
        station: row.station,
        consumption: segment
          ? {
              per100: segment.per100,
              distance: segment.distance,
              high: isHighConsumption(segment, all),
            }
          : null,
      };
    });
    return {
      items,
      total: totals._count,
      page: query.page,
      pageSize: query.pageSize,
      totals: { cost: totals._sum.cost ?? 0, millilitres: totals._sum.millilitres ?? 0 },
    };
  }

  /** Tank-to-tank segments per vehicle, oldest first. */
  async segments(vehicleId?: string): Promise<Map<string, TankSegment[]>> {
    const rows = await this.prisma.fueling.findMany({
      where: { vehicleId },
      select: {
        id: true,
        vehicleId: true,
        date: true,
        odometer: true,
        millilitres: true,
        full: true,
      },
    });
    const fills = new Map<string, Fill[]>();
    for (const row of rows) {
      const list = fills.get(row.vehicleId) ?? [];
      list.push({ ...row, date: fromDbDate(row.date) });
      fills.set(row.vehicleId, list);
    }
    return new Map([...fills].map(([id, list]) => [id, tankSegments(list)]));
  }

  async create(input: CreateFuelInput): Promise<{ id: string }> {
    return this.prisma.$transaction(async (tx) => {
      const vehicle = await this.odometer.lockVehicle(tx, input.vehicleId);
      if (input.millilitres > vehicle.tankLitres * 1000 * TANK_TOLERANCE) {
        throw badRequest('over_capacity', `The tank only holds ${vehicle.tankLitres} litres`);
      }
      if (input.driverId) {
        const driver = await tx.driver.findUnique({ where: { id: input.driverId } });
        if (!driver) throw notFound('Driver');
      }
      const fueling = await tx.fueling.create({ data: { ...input, date: toDb(input.date) } });
      await this.odometer.record(tx, {
        vehicleId: vehicle.id,
        date: input.date,
        value: input.odometer,
        source: 'FUEL',
        fuelingId: fueling.id,
      });
      return { id: fueling.id };
    });
  }

  async remove(id: string): Promise<void> {
    const fueling = await this.prisma.fueling.findUnique({ where: { id } });
    if (!fueling) throw notFound('Fuel entry');
    await this.prisma.$transaction(async (tx) => {
      await this.odometer.lockVehicle(tx, fueling.vehicleId);
      await tx.fueling.delete({ where: { id } });
      await this.odometer.refresh(tx, fueling.vehicleId);
    });
  }
}
