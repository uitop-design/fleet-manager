import { dateToIsoTime, dayOf } from '@fleet-manager/shared';
import { Injectable } from '@nestjs/common';
import { env } from '../env';

/** The depot's wall clock. Every rule that depends on "now" asks here. */
@Injectable()
export class Clock {
  now(): string {
    if (env.FLEET_NOW) return env.FLEET_NOW;
    const now = new Date();
    return dateToIsoTime(new Date(now.getTime() - now.getTimezoneOffset() * 60_000));
  }

  today(): string {
    return dayOf(this.now());
  }
}
