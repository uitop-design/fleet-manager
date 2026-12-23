import { Module } from '@nestjs/common';
import { ClockModule } from './clock/clock.module';
import { HealthController } from './health/health.controller';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [PrismaModule, ClockModule],
  controllers: [HealthController],
})
export class AppModule {}
