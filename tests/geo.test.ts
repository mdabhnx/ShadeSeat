import { describe, expect, it } from 'vitest';

import {
  bearing,
  haversineM,
  normalize180,
  normalizeDeg,
  polylineLengthM,
  resample,
} from '../src/domain/geo.js';

describe('normalize', () => {
  it('wraps into [0, 360)', () => {
    expect(normalizeDeg(0)).toBe(0);
    expect(normalizeDeg(360)).toBe(0);
    expect(normalizeDeg(-90)).toBe(270);
    expect(normalizeDeg(450)).toBe(90);
  });

  it('wraps into (-180, 180]', () => {
    expect(normalize180(0)).toBe(0);
    expect(normalize180(90)).toBe(90);
    expect(normalize180(270)).toBe(-90);
    expect(normalize180(-270)).toBe(90);
    expect(normalize180(180)).toBe(180);
    expect(normalize180(-180)).toBe(180);
  });
});

describe('bearing', () => {
  it('reads cardinal directions correctly', () => {
    const origin = { lat: 23.7, lon: 90.4 };
    expect(bearing(origin, { lat: 24.7, lon: 90.4 })).toBeCloseTo(0, 1);
    expect(bearing(origin, { lat: 22.7, lon: 90.4 })).toBeCloseTo(180, 1);

    // Due east/west is only exactly 90/270 on the equator: a great circle bends
    // poleward, so at 23.7 N the initial bearing is 89.8 rather than 90.
    expect(bearing(origin, { lat: 23.7, lon: 91.4 })).toBeCloseTo(89.8, 1);
    expect(bearing(origin, { lat: 23.7, lon: 89.4 })).toBeCloseTo(270.2, 1);
  });

  it('points south-east from Dhaka toward Chattogram', () => {
    const value = bearing(
      { lat: 23.7776, lon: 90.405 },
      { lat: 22.325, lon: 91.8 },
    );
    expect(value).toBeGreaterThan(125);
    expect(value).toBeLessThan(150);
  });
});

describe('haversineM', () => {
  it('matches a known separation', () => {
    // Dhaka (Mohakhali) to Chattogram (Agrabad), great-circle.
    const d = haversineM({ lat: 23.7776, lon: 90.405 }, { lat: 22.325, lon: 91.8 });
    expect(d / 1000).toBeGreaterThan(200);
    expect(d / 1000).toBeLessThan(230);
  });
});

describe('resample', () => {
  it('produces monotonically increasing km', () => {
    const points = resample(
      [
        { lat: 24.2, lon: 90.4 },
        { lat: 23.9, lon: 90.6 },
        { lat: 23.2, lon: 90.4 },
      ],
      250,
    );

    for (let i = 1; i < points.length; i++) {
      expect(points[i]!.km).toBeGreaterThan(points[i - 1]!.km);
    }
  });

  /**
   * Regression: the first implementation accumulated per-segment offsets onto
   * the previous sample's km, which double-counted across segment boundaries.
   * A 250 km corridor reported as 73 km, silently corrupting every timestamp.
   */
  it('reports km matching the true polyline length', () => {
    const raw = [
      { lat: 24.2, lon: 90.4 },
      { lat: 23.9, lon: 90.6 },
      { lat: 23.2, lon: 90.4 },
    ];
    const trueKm = polylineLengthM(raw) / 1000;
    const points = resample(raw, 250);

    expect(points[points.length - 1]!.km).toBeCloseTo(trueKm, 1);
  });

  it('keeps consecutive samples at most one step apart', () => {
    const points = resample(
      [
        { lat: 24.2, lon: 90.4 },
        { lat: 23.2, lon: 90.4 },
      ],
      250,
    );

    for (let i = 1; i < points.length; i++) {
      const gap = haversineM(points[i - 1]!, points[i]!);
      expect(gap).toBeLessThanOrEqual(251);
    }
  });

  it('ends exactly at the destination', () => {
    const end = { lat: 23.2, lon: 90.4 };
    const points = resample([{ lat: 24.2, lon: 90.4 }, end], 1000);
    const last = points[points.length - 1]!;

    expect(last.lat).toBeCloseTo(end.lat, 6);
    expect(last.lon).toBeCloseTo(end.lon, 6);
  });

  it('handles degenerate input', () => {
    expect(resample([], 250)).toEqual([]);
    const single = resample([{ lat: 23, lon: 90 }], 250);
    expect(single).toHaveLength(1);
    expect(single[0]!.km).toBe(0);
  });
});
