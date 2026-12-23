import {
  type CreateVehicleInput,
  createVehicleSchema,
  type UpdateVehicleInput,
  updateVehicleSchema,
  type VehicleDetail,
  type VehicleView,
} from '@fleet-manager/shared';
import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { VehiclesService } from './vehicles.service';

@Controller('vehicles')
export class VehiclesController {
  constructor(private readonly vehicles: VehiclesService) {}

  @Get()
  list(): Promise<VehicleView[]> {
    return this.vehicles.list();
  }

  @Get(':id')
  get(@Param('id') id: string): Promise<VehicleDetail> {
    return this.vehicles.get(id);
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(createVehicleSchema)) body: CreateVehicleInput,
  ): Promise<{ id: string }> {
    return this.vehicles.create(body);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateVehicleSchema)) body: UpdateVehicleInput,
  ): Promise<{ id: string }> {
    return this.vehicles.update(id, body);
  }
}
