import { describe, expect, it } from 'vitest';

import { buildDirectRoute, reverseRoute, sliceRoute, stopKm } from '../src/domain/route.js';
import { getStop } from '../src/data/stops.js';
import { meridianRoute } from './fixtures.js';

describe('sliceRoute', () => {
  const route = meridianRoute();

  it('rebases the slice to start at zero', () => {
    const slice = sliceRoute(route, 10, 60);
    expect(slice.polyline[0]!.km).toBe(0);
    expect(slice.totalKm).toBeCloseTo(50, 1);
  });

  it('keeps km monotonic across the slice', () => {
    const slice = sliceRoute(route, 10, 60);
    for (let i = 1; i < slice.polyline.length; i++) {
      expect(slice.polyline[i]!.km).toBeGreaterThanOrEqual(slice.polyline[i - 1]!.km);
    }
  });

  it('preserves the physical endpoints', () => {
    const slice = sliceRoute(route, 10, 60);
    const start = slice.polyline[0]!;
    const original = route.polyline.find((p) => p.km >= 10)!;

    // Meridian route runs due south, so latitude must decrease along it.
    expect(start.lat).toBeGreaterThan(slice.polyline[slice.polyline.length - 1]!.lat);
    expect(start.lat).toBeCloseTo(original.lat, 1);
  });

  it('shortens the duration proportionally', () => {
    const slice = sliceRoute(route, 0, route.totalKm / 2);
    expect(slice.typicalDurationMin).toBeCloseTo(route.typicalDurationMin / 2, 0);
  });

  it('rejects inverted or out-of-range slices', () => {
    expect(() => sliceRoute(route, 50, 10)).toThrow(/must exceed/);
    expect(() => sliceRoute(route, 0, route.totalKm + 10)).toThrow(/outside route/);
  });
});

describe('stopKm', () => {
  it('finds a stop and reports null for unknown ones', () => {
    const route = meridianRoute();
    expect(stopKm(route, 'a')).toBe(0);
    expect(stopKm(route, 'b')).toBeCloseTo(route.totalKm, 1);
    expect(stopKm(route, 'nope')).toBeNull();
  });
});

describe('reverseRoute and buildDirectRoute', () => {
  it('reverses a route while keeping km monotonic from zero', () => {
    const rev = reverseRoute(meridianRoute());
    expect(rev.fromStopId).toBe('b');
    expect(rev.toStopId).toBe('a');
    expect(rev.polyline[0]!.km).toBe(0);
    expect(rev.polyline[rev.polyline.length - 1]!.km).toBeCloseTo(rev.totalKm, 1);
    for (let i = 1; i < rev.polyline.length; i++) {
      expect(rev.polyline[i]!.km).toBeGreaterThanOrEqual(rev.polyline[i - 1]!.km);
    }
  });

  it('builds an approximate direct route between any two districts', () => {
    const direct = buildDirectRoute(getStop('barishal'), getStop('rangpur'));
    expect(direct.approximate).toBe(true);
    expect(direct.totalKm).toBeGreaterThan(300);
    expect(direct.polyline.length).toBeGreaterThan(100);
    expect(direct.stops).toHaveLength(2);
  });
});
