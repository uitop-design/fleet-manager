export interface Fill {
  id: string;
  date: string;
  odometer: number;
  millilitres: number;
  full: boolean;
}

export interface TankSegment {
  /** The full fill that closes the segment. */
  fillId: string;
  date: string;
  distance: number;
  millilitres: number;
  /** Litres per 100 km. */
  per100: number;
}

/** A segment this far above the vehicle's average is worth a look. */
export const HIGH_CONSUMPTION_FACTOR = 1.2;
const MIN_SEGMENTS_FOR_AVERAGE = 3;

export function litresPer100(millilitres: number, distance: number): number {
  return millilitres / (distance * 10);
}

/**
 * Only a full tank tells how much fuel was used, so consumption is measured from one full fill to
 * the next. Partial fills in between add their litres to the segment they fall into.
 */
export function tankSegments(fills: readonly Fill[]): TankSegment[] {
  const sorted = [...fills].sort((a, b) => a.odometer - b.odometer || (a.date < b.date ? -1 : 1));
  const segments: TankSegment[] = [];
  let start: number | null = null;
  let used = 0;
  for (const fill of sorted) {
    used += fill.millilitres;
    if (!fill.full) continue;
    const distance = start === null ? 0 : fill.odometer - start;
    if (distance > 0) {
      segments.push({
        fillId: fill.id,
        date: fill.date,
        distance,
        millilitres: used,
        per100: litresPer100(used, distance),
      });
    }
    start = fill.odometer;
    used = 0;
  }
  return segments;
}

/** Weighted by distance, not a mean of the segment values. */
export function averageConsumption(segments: readonly TankSegment[]): number | null {
  let distance = 0;
  let millilitres = 0;
  for (const segment of segments) {
    distance += segment.distance;
    millilitres += segment.millilitres;
  }
  return distance > 0 ? litresPer100(millilitres, distance) : null;
}

export function isHighConsumption(segment: TankSegment, all: readonly TankSegment[]): boolean {
  if (all.length < MIN_SEGMENTS_FOR_AVERAGE) return false;
  const average = averageConsumption(all);
  return average !== null && segment.per100 > average * HIGH_CONSUMPTION_FACTOR;
}
