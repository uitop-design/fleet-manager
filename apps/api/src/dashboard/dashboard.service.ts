import {
  type AlertView,
  addMonths,
  type DashboardView,
  daysBetween,
  type VehicleView,
} from '@fleet-manager/shared';
import { Injectable } from '@nestjs/common';
import { Clock } from '../clock/clock.service';
import { DriversService } from '../drivers/drivers.service';
import { MaintenanceService } from '../maintenance/maintenance.service';
import { ReportsService } from '../reports/reports.service';
import { TripsService } from '../trips/trips.service';
import { VehiclesService } from '../vehicles/vehicles.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly clock: Clock,
    private readonly vehicles: VehiclesService,
    private readonly drivers: DriversService,
    private readonly trips: TripsService,
    private readonly maintenance: MaintenanceService,
    private readonly reports: ReportsService,
  ) {}

  async load(): Promise<DashboardView> {
    const today = this.clock.today();
    const from = `${addMonths(today, -5).slice(0, 7)}-01`;
    const [vehicles, out, upcoming, alerts, report] = await Promise.all([
      this.vehicles.list(),
      this.trips.out(),
      this.trips.upcoming(6),
      this.alerts(),
      this.reports.costs(from, today),
    ]);
    const counts = { AVAILABLE: 0, OUT: 0, IN_SERVICE: 0, RETIRED: 0 };
    for (const vehicle of vehicles) counts[vehicle.availability] += 1;
    return { now: this.clock.now(), counts, out, upcoming, alerts, months: report.months };
  }

  /** Services, documents and licences that are overdue or close, in one list. */
  async alerts(): Promise<AlertView[]> {
    const today = this.clock.today();
    const [plans, vehicles, drivers] = await Promise.all([
      this.maintenance.plans(),
      this.vehicles.list(),
      this.drivers.list(),
    ]);
    const alerts: AlertView[] = [];
    for (const plan of plans) {
      if (plan.level === 'OK') continue;
      const { id, name, level, vehicle, kmLeft, daysLeft } = plan;
      alerts.push({
        id,
        kind: 'SERVICE',
        level,
        title: name,
        vehicle,
        driver: null,
        kmLeft,
        daysLeft,
      });
    }
    for (const vehicle of vehicles) {
      if (vehicle.status !== 'RETIRED') alerts.push(...this.documentAlerts(vehicle));
    }
    for (const driver of drivers) {
      if (!driver.active || driver.licenceLevel === 'OK') continue;
      alerts.push({
        id: driver.id,
        kind: 'LICENCE',
        level: driver.licenceLevel,
        title: 'Driving licence',
        vehicle: null,
        driver: { id: driver.id, name: driver.name },
        daysLeft: daysBetween(today, driver.licenceUntil),
        kmLeft: null,
      });
    }
    // Overdue first, then by whatever date is closest; mileage-only items go last in their group.
    return alerts.sort(
      (a, b) =>
        Number(b.level === 'OVERDUE') - Number(a.level === 'OVERDUE') ||
        (a.daysLeft ?? 999) - (b.daysLeft ?? 999),
    );
  }

  private documentAlerts(vehicle: VehicleView): AlertView[] {
    const { id, plate, name } = vehicle;
    return (['insurance', 'inspection'] as const).flatMap((key) => {
      const document = vehicle[key];
      if (document?.level === 'OK') return [];
      const label = key === 'insurance' ? 'Insurance' : 'Inspection';
      return {
        id: document?.id ?? `${id}-${key}`,
        kind: key === 'insurance' ? ('INSURANCE' as const) : ('INSPECTION' as const),
        level: document?.level ?? ('OVERDUE' as const),
        title: document ? label : `${label} missing`,
        vehicle: { id, plate, name },
        driver: null,
        daysLeft: document?.daysLeft ?? null,
        kmLeft: null,
      };
    });
  }
}
