import { describe, expect, it } from 'vitest';

import { loadRoutes } from '../src/data/index.js';
import { STOP_BY_ID, STOPS, getStop } from '../src/data/stops.js';
import { haversineM, polylineLengthM } from '../src/domain/geo.js';

const routes = await loadRoutes();

describe('cached route data', () => {
  it('loads at least the seeded corridors', () => {
    expect(routes.length).toBeGreaterThanOrEqual(5);
  });

  it('only references stops that exist', () => {
    for (const route of routes) {
      expect(STOP_BY_ID.has(route.fromStopId)).toBe(true);
      expect(STOP_BY_ID.has(route.toStopId)).toBe(true);
      for (const stop of route.stops) {
        expect(STOP_BY_ID.has(stop.stopId)).toBe(true);
      }
    }
  });

  it('has monotonic stops and a sensible total', () => {
    for (const route of routes) {
      const last = route.stops[route.stops.length - 1]!;
      expect(last.atKm).toBeCloseTo(route.totalKm, 0);

      for (let i = 1; i < route.stops.length; i++) {
        expect(route.stops[i]!.atKm).toBeGreaterThan(route.stops[i - 1]!.atKm);
      }
    }
  });

  /**
   * Guards against the failure mode where geometry is silently truncated or
   * duplicated: the stored km must agree with the geometric length of the
   * polyline, and road distance must exceed the straight line between endpoints.
   *
   * Note the tolerance is ~1% rather than exact: `totalKm` is arc length along
   * the full-resolution road, while the stored polyline is the resampled one and
   * its chord sum is slightly shorter wherever the road curves. That gap is a
   * real property of decimating geometry, not a bug.
   */
  it('has geometry consistent with its reported length', () => {
    for (const route of routes) {
      const geometricKm = polylineLengthM(route.polyline) / 1000;

      expect(geometricKm).toBeLessThanOrEqual(route.totalKm + 0.1);
      expect(geometricKm).toBeGreaterThan(route.totalKm * 0.98);

      const from = getStop(route.fromStopId);
      const to = getStop(route.toStopId);
      const straightKm = haversineM(from, to) / 1000;

      expect(route.totalKm).toBeGreaterThan(straightKm);
      // Most corridors run 1.2-1.5x the crow flight, but the river system makes
      // some genuinely indirect: Dhaka-Khulna has to loop west around the Padma
      // and lands near 2.3x. Anything beyond 2.6x means bad stop coordinates.
      expect(route.totalKm).toBeLessThan(straightKm * 2.6);
    }
  });

  it('has a plausible average speed', () => {
    for (const route of routes) {
      const avgKph = route.totalKm / (route.typicalDurationMin / 60);
      expect(avgKph).toBeGreaterThan(25);
      expect(avgKph).toBeLessThan(90);
    }
  });

  it('covers every point with a rounded coordinate inside Bangladesh', () => {
    for (const route of routes) {
      for (const point of route.polyline) {
        expect(point.lat).toBeGreaterThan(20.5);
        expect(point.lat).toBeLessThan(26.7);
        expect(point.lon).toBeGreaterThan(88.0);
        expect(point.lon).toBeLessThan(92.7);
      }
    }
  });
});

describe('district stop coverage', () => {
  it('covers all 64 districts of Bangladesh with valid coordinates', () => {
    const districts = new Set(STOPS.map((s) => s.district));
    expect(districts.size).toBe(64);

    for (const stop of STOPS) {
      expect(stop.lat).toBeGreaterThan(20.5);
      expect(stop.lat).toBeLessThan(26.7);
      expect(stop.lon).toBeGreaterThan(88.0);
      expect(stop.lon).toBeLessThan(92.7);
    }
  });
});
