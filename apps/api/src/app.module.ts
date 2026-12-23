import { Module } from '@nestjs/common';
import { ClockModule } from './clock/clock.module';
import { DocumentsModule } from './documents/documents.module';
import { FuelModule } from './fuel/fuel.module';
import { HealthController } from './health/health.controller';
import { PrismaModule } from './prisma/prisma.module';
import { TripsModule } from './trips/trips.module';

@Module({
  imports: [
    PrismaModule,
    ClockModule,
    DocumentsModule,
    FuelModule,
    TripsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
