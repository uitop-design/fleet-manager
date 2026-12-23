import {
  type CreateDocumentInput,
  type DocumentKind,
  type DocumentView,
  daysBetween,
  expiryLevel,
} from '@fleet-manager/shared';
import { Injectable } from '@nestjs/common';
import type { VehicleDocument } from '@prisma/client';
import { Clock } from '../clock/clock.service';
import { fromDbDate, toDb } from '../common/dates';
import { badRequest, notFound } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';

export type CurrentDocuments = Partial<Record<DocumentKind, DocumentView>>;

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  async forVehicle(vehicleId: string): Promise<DocumentView[]> {
    const rows = await this.prisma.vehicleDocument.findMany({
      where: { vehicleId },
      orderBy: { validUntil: 'desc' },
    });
    return rows.map((row) => this.toView(row));
  }

  /** The insurance and the inspection that run the longest, per vehicle. */
  async current(vehicleId?: string): Promise<Map<string, CurrentDocuments>> {
    const rows = await this.prisma.vehicleDocument.findMany({
      where: { vehicleId },
      orderBy: { validUntil: 'desc' },
      distinct: ['vehicleId', 'kind'],
    });
    const byVehicle = new Map<string, CurrentDocuments>();
    for (const row of rows) {
      const documents = byVehicle.get(row.vehicleId) ?? {};
      documents[row.kind] = this.toView(row);
      byVehicle.set(row.vehicleId, documents);
    }
    return byVehicle;
  }

  async create(input: CreateDocumentInput): Promise<DocumentView> {
    if (input.issuedOn > this.clock.today()) {
      throw badRequest('future_date', 'Record a document once it has been issued');
    }
    const vehicle = await this.prisma.vehicle.findUnique({ where: { id: input.vehicleId } });
    if (!vehicle) throw notFound('Vehicle');
    const row = await this.prisma.vehicleDocument.create({
      data: { ...input, issuedOn: toDb(input.issuedOn), validUntil: toDb(input.validUntil) },
    });
    return this.toView(row);
  }

  async remove(id: string): Promise<void> {
    const { count } = await this.prisma.vehicleDocument.deleteMany({ where: { id } });
    if (count === 0) throw notFound('Document');
  }

  private toView(row: VehicleDocument): DocumentView {
    const today = this.clock.today();
    const validUntil = fromDbDate(row.validUntil);
    return {
      id: row.id,
      kind: row.kind,
      issuedOn: fromDbDate(row.issuedOn),
      validUntil,
      provider: row.provider,
      cost: row.cost,
      level: expiryLevel(validUntil, today),
      daysLeft: daysBetween(today, validUntil),
    };
  }
}
