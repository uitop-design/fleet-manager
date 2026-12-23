import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { isoTime } from '@fleet-manager/shared';
import { z } from 'zod';

// The repo keeps a single .env at the root; load it when running from apps/api.
const rootEnv = resolve(__dirname, '../../../.env');
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  API_PORT: z.coerce.number().int().positive().default(3000),
  /** Freezes the fleet clock, e.g. on the seeded day. Empty or missing means real time. */
  FLEET_NOW: z.preprocess((value) => value || undefined, isoTime.optional()),
});

export const env = envSchema.parse(process.env);
