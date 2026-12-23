import {
  addDays,
  addMonths,
  averageConsumption,
  type CostMonth,
  type CostReport,
  type CostSplit,
  monthOf,
  monthsInRange,
  type VehicleCosts,
} from '@fleet-manager/shared';
import { Injectable } from '@nestjs/common';
import { fromDbDate, toDb } from '../common/dates';
import { vehicleRef } from '../common/refs';
import { FuelService } from '../fuel/fuel.service';
import { distanceBetween } from '../odometer/mileage';
import { OdometerService } from '../odometer/odometer.service';
import { PrismaService } from '../prisma/prisma.service';

interface Expense {
  vehicleId: string;
  date: string;
  cost: number;
  kind: 'fuel' | 'service' | 'documents';
}

function split(expenses: readonly Expense[]): CostSplit {
  const result: CostSplit = { fuel: 0, service: 0, documents: 0, total: 0 };
  for (const { kind, cost } of expenses) {
    result[kind] += cost;
    result.total += cost;
  }
  return result;
}

const perKm = (cost: number, distance: number) => (distance > 0 ? cost / distance : null);

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly odometer: OdometerService,
    private readonly fuel: FuelService,
  ) {}

  /** Costs count on the day they were paid, kilometres on the day they were read. */
  async costs(from: string, to: string): Promise<CostReport> {
    const [vehicles, expenses, readings, segments] = await Promise.all([
      this.prisma.vehicle.findMany({ orderBy: { plate: 'asc' } }),
      this.expenses(from, to),
      this.odometer.readingsUntil(to),
      this.fuel.segments(),
    ]);
    const inRange = (vehicleId: string) =>
      (segments.get(vehicleId) ?? []).filter((item) => item.date >= from && item.date <= to);

    const rows = vehicles
      .map((vehicle): VehicleCosts => {
        const costs = split(expenses.filter((item) => item.vehicleId === vehicle.id));
        const distance = distanceBetween(readings.get(vehicle.id) ?? [], from, to);
        return {
          vehicle: vehicleRef(vehicle),
          type: vehicle.type,
          ...costs,
          distance,
          perKm: perKm(costs.total, distance),
          consumption: averageConsumption(inRange(vehicle.id)),
        };
      })
      .filter((row) => row.total > 0 || row.distance > 0)
      .sort((a, b) => b.total - a.total);

    const months = monthsInRange(from, to).map((month): CostMonth => {
      const first = `${month}-01`;
      const last = addDays(addMonths(first, 1), -1);
      const start = first < from ? from : first;
      const end = last > to ? to : last;
      const costs = split(expenses.filter((item) => monthOf(item.date) === month));
      let distance = 0;
      for (const list of readings.values()) distance += distanceBetween(list, start, end);
      return { month, ...costs, distance, perKm: perKm(costs.total, distance) };
    });

    const totals = split(expenses);
    const distance = rows.reduce((sum, row) => sum + row.distance, 0);
    return {
      from,
      to,
      totals: {
        ...totals,
        distance,
        perKm: perKm(totals.total, distance),
        consumption: averageConsumption(vehicles.flatMap((vehicle) => inRange(vehicle.id))),
      },
      months,
      vehicles: rows,
    };
  }

  private async expenses(from: string, to: string): Promise<Expense[]> {
    const range = { gte: toDb(from), lte: toDb(to) };
    const [fuel, services, documents] = await Promise.all([
      this.prisma.fueling.findMany({
        where: { date: range },
        select: { vehicleId: true, date: true, cost: true },
      }),
      this.prisma.serviceRecord.findMany({
        where: { date: range },
        select: { vehicleId: true, date: true, cost: true },
      }),
      this.prisma.vehicleDocument.findMany({
        where: { issuedOn: range },
        select: { vehicleId: true, issuedOn: true, cost: true },
      }),
    ]);
    const expense = (kind: Expense['kind'], vehicleId: string, date: Date, cost: number) => ({
      kind,
      vehicleId,
      date: fromDbDate(date),
      cost,
    });
    return [
      ...fuel.map((row) => expense('fuel', row.vehicleId, row.date, row.cost)),
      ...services.map((row) => expense('service', row.vehicleId, row.date, row.cost)),
      ...documents.map((row) => expense('documents', row.vehicleId, row.issuedOn, row.cost)),
    ];
  }
}
