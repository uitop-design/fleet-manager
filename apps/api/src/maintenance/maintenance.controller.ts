import {
  type CreatePlanInput,
  type CreateServiceInput,
  createPlanSchema,
  createServiceSchema,
  type PlanView,
  type ServiceView,
} from '@fleet-manager/shared';
import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { MaintenanceService } from './maintenance.service';

@Controller()
export class MaintenanceController {
  constructor(private readonly maintenance: MaintenanceService) {}

  @Get('plans')
  plans(): Promise<PlanView[]> {
    return this.maintenance.plans();
  }

  @Post('plans')
  createPlan(
    @Body(new ZodValidationPipe(createPlanSchema)) body: CreatePlanInput,
  ): Promise<PlanView> {
    return this.maintenance.createPlan(body);
  }

  @Delete('plans/:id')
  @HttpCode(204)
  removePlan(@Param('id') id: string): Promise<void> {
    return this.maintenance.removePlan(id);
  }

  @Get('services')
  services(): Promise<ServiceView[]> {
    return this.maintenance.services();
  }

  @Post('services')
  createService(
    @Body(new ZodValidationPipe(createServiceSchema)) body: CreateServiceInput,
  ): Promise<{ id: string }> {
    return this.maintenance.createService(body);
  }

  @Delete('services/:id')
  @HttpCode(204)
  removeService(@Param('id') id: string): Promise<void> {
    return this.maintenance.removeService(id);
  }
}
