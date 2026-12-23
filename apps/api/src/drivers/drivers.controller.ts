import {
  type CreateDriverInput,
  createDriverSchema,
  type DriverView,
  type UpdateDriverInput,
  updateDriverSchema,
} from '@fleet-manager/shared';
import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { DriversService } from './drivers.service';

@Controller('drivers')
export class DriversController {
  constructor(private readonly drivers: DriversService) {}

  @Get()
  list(): Promise<DriverView[]> {
    return this.drivers.list();
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(createDriverSchema)) body: CreateDriverInput,
  ): Promise<{ id: string }> {
    return this.drivers.create(body);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateDriverSchema)) body: UpdateDriverInput,
  ): Promise<{ id: string }> {
    return this.drivers.update(id, body);
  }
}
