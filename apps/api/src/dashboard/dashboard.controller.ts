import type { AlertView, DashboardView } from '@fleet-manager/shared';
import { Controller, Get } from '@nestjs/common';
import { DashboardService } from './dashboard.service';

@Controller()
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('dashboard')
  load(): Promise<DashboardView> {
    return this.dashboard.load();
  }

  @Get('alerts')
  alerts(): Promise<AlertView[]> {
    return this.dashboard.alerts();
  }
}
