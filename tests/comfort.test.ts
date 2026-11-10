import { describe, expect, it } from 'vitest';

import { analyseTrip, penetrationDepthM, sideExposure } from '../src/domain/comfort.js';
import { getLayout } from '../src/domain/layout.js';
import { relativeSunAngle, sampleTrip } from '../src/domain/trip.js';
import { eastWestRoute, meridianRoute, reverseRoute } from './fixtures.js';

const DHAKA_AFTERNOON = '2025-06-21T09:00:00Z'; // 15:00 Dhaka
const DHAKA_NIGHT = '2025-06-21T18:00:00Z'; // 00:00 Dhaka
const EQUINOX_MIDDAY = '2025-03-20T06:00:00Z'; // 12:00 Dhaka

describe('relativeSunAngle', () => {
  it('maps sun position onto bus-relative quadrants', () => {
    // heading 0 = travelling north
    expect(relativeSunAngle(0, 0)).toBe(0); // sun ahead
    expect(relativeSunAngle(90, 0)).toBe(90); // sun to the right
    expect(relativeSunAngle(270, 0)).toBe(-90); // sun to the left
    expect(relativeSunAngle(180, 0)).toBe(180); // sun behind
    expect(relativeSunAngle(135, 0)).toBe(135); // rear-right
    expect(relativeSunAngle(225, 0)).toBe(-135); // rear-left
  });

  it('is invariant when both angles rotate together', () => {
    expect(relativeSunAngle(90, 0)).toBeCloseTo(relativeSunAngle(200, 110), 9);
  });

  it('collapses onto (-180, 180]', () => {
    for (let az = 0; az < 720; az += 7) {
      const rel = relativeSunAngle(az, 0);
      expect(rel).toBeGreaterThan(-180.0001);
      expect(rel).toBeLessThanOrEqual(180);
    }
  });
});

describe('penetrationDepthM', () => {
  /**
   * The core physical claim of the product: a ray entering the glazing band at
   * elevation `a` reaches `band / tan(a)` metres into the cabin. Low sun floods
   * the cabin; high sun only reaches the window seat.
   */
  it('matches the geometry table', () => {
    const band = 1.0;
    expect(penetrationDepthM(80)).toBeCloseTo(band / Math.tan((80 * Math.PI) / 180), 6);
    expect(penetrationDepthM(80)).toBeCloseTo(0.18, 2);
    expect(penetrationDepthM(45)).toBeCloseTo(1.0, 2);
    expect(penetrationDepthM(25)).toBeCloseTo(2.14, 2);
    expect(penetrationDepthM(10)).toBeCloseTo(5.67, 2);
  });

  it('increases monotonically as the sun drops', () => {
    let prev = 0;
    for (let alt = 90; alt >= 5; alt -= 5) {
      const d = penetrationDepthM(alt);
      expect(d).toBeGreaterThan(prev);
      prev = d;
    }
  });
});

describe('sideExposure', () => {
  const layout = getLayout('ac-2-2');
  const window = layout.seats.find((s) => s.id === '1A')!;
  const aisle = layout.seats.find((s) => s.id === '1B')!;

  it('is zero when the sun is on the other side', () => {
    expect(sideExposure(window, 0, 45)).toBe(0);
  });

  it('is zero when the sun is down', () => {
    expect(sideExposure(window, 1, -5)).toBe(0);
  });

  it('reaches every seat across the row when the sun is low', () => {
    // At 15 deg the lit band is ~3.7 m deep, far past both the window and
    // aisle seats — this is why late-afternoon sun is a whole-cabin problem.
    expect(sideExposure(window, 1, 15)).toBeCloseTo(1, 5);
    expect(sideExposure(aisle, 1, 15)).toBeCloseTo(1, 5);
  });

  it('falls off between window and aisle as the sun climbs', () => {
    expect(sideExposure(window, 1, 45)).toBeGreaterThan(sideExposure(aisle, 1, 45));
  });

  it('only reaches the window seat when the sun is high', () => {
    expect(sideExposure(window, 1, 75)).toBeGreaterThan(0);
    expect(sideExposure(aisle, 1, 75)).toBeCloseTo(0, 5);
  });

  it('scales with how square-on the sun is to the window', () => {
    expect(sideExposure(window, 1, 30)).toBeGreaterThan(sideExposure(window, 0.4, 30));
  });
});

describe('analyseTrip', () => {
  const layout = getLayout('ac-2-2');

  it('returns a score for every seat', () => {
    const route = meridianRoute();
    const samples = sampleTrip(route, {
      departure: new Date(DHAKA_AFTERNOON),
      durationMin: 240,
    });
    const analysis = analyseTrip(samples, layout);

    expect(analysis.seats).toHaveLength(layout.seats.length);
    for (const seat of analysis.seats) {
      expect(seat.score).toBeGreaterThanOrEqual(0);
      expect(seat.score).toBeLessThanOrEqual(1);
    }
  });

  /**
   * The strongest invariance check available: a trip driven in reverse is the
   * same trip with the cabin's left and right exchanged. If this fails, the
   * physics or the seat mapping has a handedness bug.
   */
  it('swaps left and right when the route is reversed', () => {
    const opts = { durationMin: 60, stepMeters: 250 };
    const forward = eastWestRoute();
    const backward = reverseRoute(forward);

    const a = analyseTrip(
      sampleTrip(forward, { ...opts, departure: new Date(EQUINOX_MIDDAY) }),
      layout,
    );
    const b = analyseTrip(
      sampleTrip(backward, { ...opts, departure: new Date(EQUINOX_MIDDAY) }),
      layout,
    );

    expect(a.leftSunFraction).toBeCloseTo(b.rightSunFraction, 2);
    expect(a.rightSunFraction).toBeCloseTo(b.leftSunFraction, 2);
  });

  it('gives mirrored per-seat scores on a reversed route', () => {
    const opts = { durationMin: 60, stepMeters: 250 };
    const forward = eastWestRoute();
    const backward = reverseRoute(forward);

    const a = analyseTrip(
      sampleTrip(forward, { ...opts, departure: new Date(EQUINOX_MIDDAY) }),
      layout,
    );
    const b = analyseTrip(
      sampleTrip(backward, { ...opts, departure: new Date(EQUINOX_MIDDAY) }),
      layout,
    );

    const scoreA = a.seats.find((s) => s.seat.id === '1A')!.score;
    const scoreD = b.seats.find((s) => s.seat.id === '1D')!.score;
    expect(scoreA).toBeCloseTo(scoreD, 3);
  });

  it('recommends a side on a daytime trip and explains itself', () => {
    const route = meridianRoute();
    const samples = sampleTrip(route, {
      departure: new Date(DHAKA_AFTERNOON),
      durationMin: 240,
    });
    const analysis = analyseTrip(samples, layout);

    expect(analysis.bestSide).not.toBe('either');
    expect(analysis.verdict).toMatch(/Sit on the (LEFT|RIGHT)/);
    expect(analysis.segments.length).toBeGreaterThan(0);
  });

  it('treats a night trip as neutral', () => {
    const route = meridianRoute();
    const samples = sampleTrip(route, {
      departure: new Date(DHAKA_NIGHT),
      durationMin: 240,
    });
    const analysis = analyseTrip(samples, layout);

    expect(analysis.bestSide).toBe('either');
    expect(analysis.verdict).toMatch(/after dark/);
    expect(analysis.daylightFraction).toBe(0);
    for (const seat of analysis.seats) {
      // Shade is irrelevant at night, so every seat is perfectly shaded...
      expect(seat.shadeScore).toBeCloseTo(1, 5);
      expect(seat.score).toBeGreaterThan(0);
    }

    // ...but ride quality still matters: the middle of the cabin beats the back.
    const middleSeat = analysis.seats.find((s) => s.seat.id === '6A')!;
    const backSeat = analysis.seats.find((s) => s.seat.id === '12A')!;
    expect(middleSeat.score).toBeGreaterThan(backSeat.score);
  });

  it('orders seats from most to least comfortable', () => {
    const route = meridianRoute();
    const samples = sampleTrip(route, {
      departure: new Date(DHAKA_AFTERNOON),
      durationMin: 240,
    });
    const analysis = analyseTrip(samples, layout);

    for (let i = 1; i < analysis.seats.length; i++) {
      expect(analysis.seats[i - 1]!.score).toBeGreaterThanOrEqual(analysis.seats[i]!.score);
    }
  });

  it('accounts for every minute of the trip in its segments', () => {
    const route = meridianRoute();
    const samples = sampleTrip(route, {
      departure: new Date(DHAKA_AFTERNOON),
      durationMin: 240,
    });
    const analysis = analyseTrip(samples, layout);

    const covered = analysis.segments.reduce((sum, s) => sum + (s.endMin - s.startMin), 0);
    expect(covered).toBeCloseTo(analysis.durationMin, 0);
  });
});
