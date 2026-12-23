import { Controller, Get } from '@nestjs/common';
import { Clock } from './clock.service';

@Controller('clock')
export class ClockController {
  constructor(private readonly clock: Clock) {}

  @Get()
  read(): { now: string } {
    return { now: this.clock.now() };
  }
}
