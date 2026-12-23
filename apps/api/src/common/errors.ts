import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

export function notFound(entity: string): NotFoundException {
  return new NotFoundException({ error: 'not_found', message: `${entity} not found` });
}

export function badRequest(error: string, message: string): BadRequestException {
  return new BadRequestException({ error, message });
}

export function conflict(error: string, message: string): ConflictException {
  return new ConflictException({ error, message });
}

export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}
