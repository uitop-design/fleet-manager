import { Module } from '@nestjs/common';
import { DocumentsModule } from '../documents/documents.module';
import { FuelModule } from '../fuel/fuel.module';
import { MaintenanceModule } from '../maintenance/maintenance.module';
import { OdometerModule } from '../odometer/odometer.module';
import { TripsModule } from '../trips/trips.module';
import { VehiclesController } from './vehicles.controller';
import { VehiclesService } from './vehicles.service';

@Module({
  imports: [DocumentsModule, FuelModule, MaintenanceModule, OdometerModule, TripsModule],
  controllers: [VehiclesController],
  providers: [VehiclesService],
  exports: [VehiclesService],
})
export class VehiclesModule {}
