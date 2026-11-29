/**
 * Pure spherical-earth geometry helpers.
 * No I/O, no DOM — safe to run in Node, the browser, and in tests alike.
 */

export interface LatLon {
  lat: number;
  lon: number;
}

export const EARTH_RADIUS_M = 6_371_008.8;

export const toRad = (deg: number): number => (deg * Math.PI) / 180;
export const toDeg = (rad: number): number => (rad * 180) / Math.PI;

/** Wrap any angle into [0, 360). */
export function normalizeDeg(deg: number): number {
  const x = deg % 360;
  return x < 0 ? x + 360 : x;
}

/** Wrap any angle into (-180, 180]. */
export function normalize180(deg: number): number {
  const x = normalizeDeg(deg);
  return x > 180 ? x - 360 : x;
}

/**
 * Initial great-circle bearing from `a` to `b`, in degrees clockwise from
 * true north. This is the direction the bus is *facing* at `a`.
 */
export function bearing(a: LatLon, b: LatLon): number {
  const phi1 = toRad(a.lat);
  const phi2 = toRad(b.lat);
  const dLambda = toRad(b.lon - a.lon);

  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);

  return normalizeDeg(toDeg(Math.atan2(y, x)));
}

/** Great-circle distance in metres. */
export function haversineM(a: LatLon, b: LatLon): number {
  const phi1 = toRad(a.lat);
  const phi2 = toRad(b.lat);
  const dPhi = toRad(b.lat - a.lat);
  const dLambda = toRad(b.lon - a.lon);

  const h =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;

  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Linear interpolation between two coordinates. */
export function interpolate(a: LatLon, b: LatLon, t: number): LatLon {
  return {
    lat: a.lat + (b.lat - a.lat) * t,
    lon: a.lon + (b.lon - a.lon) * t,
  };
}

export interface KmPoint extends LatLon {
  /** Cumulative distance from the start of the polyline, in kilometres. */
  km: number;
}

/**
 * Resample a polyline so consecutive points are at most `stepMeters` apart,
 * tagging each with its cumulative distance from the origin.
 *
 * Uniform distance spacing is what makes the time model simple: because we map
 * distance to time linearly, equal spacing yields equal-duration samples.
 */
export function resample(points: readonly LatLon[], stepMeters: number): KmPoint[] {
  if (points.length === 0) return [];
  if (points.length === 1) {
    const only = points[0]!;
    return [{ ...only, km: 0 }];
  }
  if (stepMeters <= 0) throw new RangeError('stepMeters must be > 0');

  const out: KmPoint[] = [{ ...points[0]!, km: 0 }];

  // Cumulative distance in metres at the start of the current segment, and the
  // next absolute distance mark we want a sample at. Tracking absolute distance
  // (rather than a per-segment offset) is what keeps km monotonic across joins.
  let kmAtSegmentStart = 0;
  let nextMark = stepMeters;

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]!;
    const next = points[i]!;
    const segLength = haversineM(prev, next);

    if (segLength === 0) continue;

    const segEnd = kmAtSegmentStart + segLength;

    while (nextMark <= segEnd) {
      const t = (nextMark - kmAtSegmentStart) / segLength;
      const p = interpolate(prev, next, t);
      out.push({ lat: p.lat, lon: p.lon, km: nextMark / 1000 });
      nextMark += stepMeters;
    }

    kmAtSegmentStart = segEnd;
  }

  // Always terminate exactly at the destination so the trip ends where it should.
  const last = points[points.length - 1]!;
  const tail = out[out.length - 1]!;
  if (haversineM(tail, last) > 1) {
    out.push({ lat: last.lat, lon: last.lon, km: kmAtSegmentStart / 1000 });
  }

  return out;
}

/** Total length of a polyline in metres. */
export function polylineLengthM(points: readonly LatLon[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += haversineM(points[i - 1]!, points[i]!);
  }
  return total;
}

export const clamp01 = (n: number): number => (n < 0 ? 0 : n > 1 ? 1 : n);

export const clamp = (n: number, lo: number, hi: number): number =>
  n < lo ? lo : n > hi ? hi : n;
