import { type CostReport, type ReportQuery, reportQuerySchema } from '@fleet-manager/shared';
import { Controller, Get, Query } from '@nestjs/common';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('costs')
  costs(@Query(new ZodValidationPipe(reportQuerySchema)) query: ReportQuery): Promise<CostReport> {
    return this.reports.costs(query.from, query.to);
  }
}
