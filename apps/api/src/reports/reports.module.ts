import { Module } from '@nestjs/common';
import { FuelModule } from '../fuel/fuel.module';
import { OdometerModule } from '../odometer/odometer.module';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  imports: [FuelModule, OdometerModule],
  controllers: [ReportsController],
  providers: [ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}
