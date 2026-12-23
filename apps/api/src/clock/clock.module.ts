import { Global, Module } from '@nestjs/common';
import { ClockController } from './clock.controller';
import { Clock } from './clock.service';

@Global()
@Module({
  controllers: [ClockController],
  providers: [Clock],
  exports: [Clock],
})
export class ClockModule {}
