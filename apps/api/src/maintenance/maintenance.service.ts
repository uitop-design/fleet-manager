import {
  type CreatePlanInput,
  type CreateServiceInput,
  type PlanView,
  planDue,
  type ServiceView,
} from '@fleet-manager/shared';
import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { Clock } from '../clock/clock.service';
import { fromDbDate, toDb } from '../common/dates';
import { badRequest, conflict, isUniqueViolation, notFound } from '../common/errors';
import { vehicleRef, vehicleSelect } from '../common/refs';
import { OdometerService } from '../odometer/odometer.service';
import { PrismaService } from '../prisma/prisma.service';

const planInclude = {
  vehicle: { select: { ...vehicleSelect, odometer: true } },
  records: { orderBy: [{ date: 'desc' }, { odometer: 'desc' }], take: 1 },
} satisfies Prisma.ServicePlanInclude;

const recordInclude = {
  vehicle: { select: vehicleSelect },
  plans: { select: { id: true, name: true }, orderBy: { name: 'asc' } },
} satisfies Prisma.ServiceRecordInclude;

const LEVEL_ORDER = { OVERDUE: 0, SOON: 1, OK: 2 };

@Injectable()
export class MaintenanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly odometer: OdometerService,
    private readonly clock: Clock,
  ) {}

  /** Plans of vehicles still in the fleet (or of one vehicle), most urgent first. */
  async plans(vehicleId?: string): Promise<PlanView[]> {
    const [rows, pace] = await Promise.all([
      this.prisma.servicePlan.findMany({
        where: vehicleId ? { vehicleId } : { vehicle: { status: { not: 'RETIRED' } } },
        include: planInclude,
      }),
      this.odometer.pace(),
    ]);
    const today = this.clock.today();
    return rows
      .map((row): PlanView => {
        const last = row.records[0] ?? null;
        const lastDate = fromDbDate(last?.date ?? row.lastDate);
        const lastOdometer = last?.odometer ?? row.lastOdometer;
        const { intervalKm, intervalMonths } = row;
        return {
          id: row.id,
          name: row.name,
          vehicle: vehicleRef(row.vehicle),
          odometer: row.vehicle.odometer,
          intervalKm,
          intervalMonths,
          lastDate,
          lastOdometer,
          ...planDue(
            { intervalKm, intervalMonths, lastDate, lastOdometer },
            { odometer: row.vehicle.odometer, today, kmPerDay: pace.get(row.vehicleId) ?? 0 },
          ),
        };
      })
      .sort(
        (a, b) =>
          LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] ||
          (a.expectedDate ?? '9999').localeCompare(b.expectedDate ?? '9999'),
      );
  }

  async createPlan(input: CreatePlanInput): Promise<PlanView> {
    const vehicle = await this.prisma.vehicle.findUnique({ where: { id: input.vehicleId } });
    if (!vehicle) throw notFound('Vehicle');
    if (input.lastOdometer > vehicle.odometer) {
      throw badRequest('odometer_ahead', `The vehicle has only done ${vehicle.odometer} km`);
    }
    if (input.lastDate > this.clock.today()) {
      throw badRequest('future_date', 'The last service cannot be in the future');
    }
    try {
      const { id } = await this.prisma.servicePlan.create({
        data: { ...input, lastDate: toDb(input.lastDate) },
      });
      const plan = (await this.plans(input.vehicleId)).find((item) => item.id === id);
      if (!plan) throw notFound('Service plan');
      return plan;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw conflict('duplicate_plan', `${vehicle.plate} already has a plan "${input.name}"`);
      }
      throw error;
    }
  }

  async removePlan(id: string): Promise<void> {
    const { count } = await this.prisma.servicePlan.deleteMany({ where: { id } });
    if (count === 0) throw notFound('Service plan');
  }

  async services(vehicleId?: string, take = 50): Promise<ServiceView[]> {
    const rows = await this.prisma.serviceRecord.findMany({
      where: { vehicleId },
      include: recordInclude,
      orderBy: [{ date: 'desc' }, { odometer: 'desc' }],
      take,
    });
    return rows.map((row) => ({
      id: row.id,
      vehicle: vehicleRef(row.vehicle),
      date: fromDbDate(row.date),
      odometer: row.odometer,
      workshop: row.workshop,
      description: row.description,
      cost: row.cost,
      plans: row.plans,
    }));
  }

  async createService(input: CreateServiceInput): Promise<{ id: string }> {
    const { planIds, backInPool, ...data } = input;
    return this.prisma.$transaction(async (tx) => {
      const vehicle = await this.odometer.lockVehicle(tx, input.vehicleId);
      const known = await tx.servicePlan.count({
        where: { id: { in: planIds }, vehicleId: vehicle.id },
      });
      if (known !== new Set(planIds).size) {
        throw badRequest('foreign_plan', 'A selected plan belongs to another vehicle');
      }
      const record = await tx.serviceRecord.create({
        data: {
          ...data,
          date: toDb(input.date),
          plans: { connect: planIds.map((id) => ({ id })) },
        },
      });
      await this.odometer.record(tx, {
        vehicleId: vehicle.id,
        date: input.date,
        value: input.odometer,
        source: 'SERVICE',
        serviceId: record.id,
      });
      if (backInPool && vehicle.status === 'IN_SERVICE') {
        await tx.vehicle.update({ where: { id: vehicle.id }, data: { status: 'ACTIVE' } });
      }
      return { id: record.id };
    });
  }

  /** The plans it completed fall back to the visit before it. */
  async removeService(id: string): Promise<void> {
    const record = await this.prisma.serviceRecord.findUnique({ where: { id } });
    if (!record) throw notFound('Service record');
    await this.prisma.$transaction(async (tx) => {
      await this.odometer.lockVehicle(tx, record.vehicleId);
      await tx.serviceRecord.delete({ where: { id } });
      await this.odometer.refresh(tx, record.vehicleId);
    });
  }
}
