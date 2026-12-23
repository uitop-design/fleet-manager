import { Module } from '@nestjs/common';
import { OdometerService } from './odometer.service';

@Module({ providers: [OdometerService], exports: [OdometerService] })
export class OdometerModule {}
