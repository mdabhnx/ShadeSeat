import { bearing, normalize180, resample, toRad } from './geo.js';
import type { KmPoint } from './geo.js';
import { sunAt } from './solar.js';
import type { Route, TripSample } from './types.js';

export const DEFAULT_STEP_M = 250;

export interface SampleOptions {
  /** Absolute departure instant. Bangladesh is fixed UTC+6, no DST. */
  departure: Date;
  /** Scheduled door-to-door duration in minutes. */
  durationMin: number;
  /** Distance between samples in metres. Smaller = smoother timeline. */
  stepMeters?: number;
}

/**
 * Heading at a point, computed from its neighbours rather than a single segment
 * so that a single jagged polyline vertex does not fake a 90-degree turn.
 */
function headingAt(points: readonly KmPoint[], i: number): number {
  const prev = points[Math.max(0, i - 1)]!;
  const next = points[Math.min(points.length - 1, i + 1)]!;
  if (prev.lat === next.lat && prev.lon === next.lon) return 0;
  return bearing(prev, next);
}

/**
 * Signed angle from the bus's nose to the sun, in (-180, 180].
 * Exported so the convention can be tested independently of the sampler.
 */
export function relativeSunAngle(sunAzimuth: number, heading: number): number {
  return normalize180(sunAzimuth - heading);
}

/**
 * Walk the route at a fixed distance step and compute, for every point, what the
 * sun is doing relative to the bus.
 *
 * Time is assigned proportionally to distance: `t = departure + duration *
 * (km / totalKm)`. That assumes a constant average speed, which is wrong in
 * detail (Dhaka's exits are slow, the highway is fast) but is unbiased over the
 * trip and keeps the model honest about what it knows. A per-segment speed
 * profile is a drop-in replacement later — nothing downstream depends on it.
 */
export function sampleTrip(route: Route, opts: SampleOptions): TripSample[] {
  const stepMeters = opts.stepMeters ?? DEFAULT_STEP_M;

  if (!(opts.durationMin > 0)) {
    throw new RangeError('durationMin must be > 0');
  }
  if (route.polyline.length < 2) {
    throw new Error(`route ${route.id}: polyline needs at least 2 points`);
  }

  const points = resample(route.polyline, stepMeters);
  if (points.length < 2) {
    throw new Error(`route ${route.id}: resampling produced < 2 points`);
  }

  const totalKm = points[points.length - 1]!.km;
  if (!(totalKm > 0)) {
    throw new Error(`route ${route.id}: zero-length polyline`);
  }

  const durationMs = opts.durationMin * 60_000;
  const samples: TripSample[] = [];

  for (let i = 0; i < points.length; i++) {
    const point = points[i]!;
    const at = new Date(opts.departure.getTime() + durationMs * (point.km / totalKm));
    const heading = headingAt(points, i);
    const sun = sunAt(at, point);
    const relativeAngle = relativeSunAngle(sun.azimuth, heading);
    const relRad = toRad(relativeAngle);

    samples.push({
      km: point.km,
      at,
      lat: point.lat,
      lon: point.lon,
      heading,
      sun,
      relativeAngle,
      lateral: Math.sin(relRad),
      longitudinal: Math.cos(relRad),
    });
  }

  return samples;
}
