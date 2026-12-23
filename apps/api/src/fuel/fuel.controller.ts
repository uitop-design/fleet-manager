import {
  type CreateFuelInput,
  createFuelSchema,
  type FuelQuery,
  fuelQuerySchema,
} from '@fleet-manager/shared';
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { FuelService } from './fuel.service';

@Controller('fuel')
export class FuelController {
  constructor(private readonly fuel: FuelService) {}

  @Get()
  list(@Query(new ZodValidationPipe(fuelQuerySchema)) query: FuelQuery) {
    return this.fuel.list(query);
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(createFuelSchema)) body: CreateFuelInput,
  ): Promise<{ id: string }> {
    return this.fuel.create(body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string): Promise<void> {
    return this.fuel.remove(id);
  }
}
