import {
  type CheckOutInput,
  type CreateTripInput,
  checkOutSchema,
  createTripSchema,
  type Page,
  type ReturnTripInput,
  returnTripSchema,
  type TripQuery,
  type TripView,
  tripQuerySchema,
  type UpdateTripInput,
  updateTripSchema,
} from '@fleet-manager/shared';
import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { TripsService } from './trips.service';

@Controller('trips')
export class TripsController {
  constructor(private readonly trips: TripsService) {}

  @Get()
  list(@Query(new ZodValidationPipe(tripQuerySchema)) query: TripQuery): Promise<Page<TripView>> {
    return this.trips.list(query);
  }

  @Get(':id')
  get(@Param('id') id: string): Promise<TripView> {
    return this.trips.get(id);
  }

  @Post()
  create(@Body(new ZodValidationPipe(createTripSchema)) body: CreateTripInput): Promise<TripView> {
    return this.trips.create(body);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateTripSchema)) body: UpdateTripInput,
  ): Promise<TripView> {
    return this.trips.update(id, body);
  }

  @Post(':id/check-out')
  @HttpCode(200)
  checkOut(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(checkOutSchema)) body: CheckOutInput,
  ): Promise<TripView> {
    return this.trips.checkOut(id, body);
  }

  @Post(':id/return')
  @HttpCode(200)
  return(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(returnTripSchema)) body: ReturnTripInput,
  ): Promise<TripView> {
    return this.trips.return(id, body);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@Param('id') id: string): Promise<TripView> {
    return this.trips.cancel(id);
  }
}
