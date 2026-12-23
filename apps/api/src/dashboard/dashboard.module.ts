import { Module } from '@nestjs/common';
import { DriversModule } from '../drivers/drivers.module';
import { MaintenanceModule } from '../maintenance/maintenance.module';
import { ReportsModule } from '../reports/reports.module';
import { TripsModule } from '../trips/trips.module';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [DriversModule, MaintenanceModule, ReportsModule, TripsModule, VehiclesModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
