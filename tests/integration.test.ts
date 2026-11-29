import { describe, expect, it } from 'vitest';

import { BUNDLED_ROUTE_IDS, loadRoute } from '../src/data/browser.js';
import { CORRIDORS } from '../src/data/corridors.js';
import { analyseTrip } from '../src/domain/comfort.js';
import { getLayout } from '../src/domain/layout.js';
import { sliceRoute, stopKm } from '../src/domain/route.js';
import { sampleTrip } from '../src/domain/trip.js';
import {
  defaultDhakaDepartureInput,
  hhmm,
  parseDhakaLocal,
  toDhakaLocalInput,
} from '../src/ui/format.js';

const LAYOUT = getLayout('ac-2-2');

describe('bundled geometry', () => {
  it('has a loader for every declared corridor', () => {
    for (const corridor of CORRIDORS) {
      expect(BUNDLED_ROUTE_IDS).toContain(corridor.id);
    }
  });

  it('has no orphaned loaders', () => {
    const declared = new Set(CORRIDORS.map((c) => c.id));
    for (const id of BUNDLED_ROUTE_IDS) {
      expect(declared.has(id)).toBe(true);
    }
  });
});

describe('end-to-end analysis over every corridor', () => {
  /**
   * This is the path the browser takes: dynamic JSON import, validate, slice to
   * the requested leg, sample the sun, score the seats. If this passes, the UI
   * has nothing left to get wrong except markup.
   */
  for (const corridor of CORRIDORS) {
    it(`${corridor.id} produces a sane analysis for a morning and an afternoon run`, async () => {
      const route = await loadRoute(corridor.id);

      for (const departure of ['2025-06-21T08:00', '2025-06-21T16:00']) {
        const fromKm = stopKm(route, corridor.fromStopId);
        const toKm = stopKm(route, corridor.toStopId);
        expect(fromKm).not.toBeNull();
        expect(toKm).not.toBeNull();

        const leg = sliceRoute(route, fromKm!, toKm!);
        const samples = sampleTrip(leg, {
          departure: parseDhakaLocal(departure),
          durationMin: leg.typicalDurationMin,
        });
        const analysis = analyseTrip(samples, LAYOUT);

        expect(samples.length).toBeGreaterThan(10);
        expect(analysis.seats).toHaveLength(LAYOUT.seats.length);
        expect(analysis.totalKm).toBeGreaterThan(50);
        expect(analysis.leftSunFraction + analysis.rightSunFraction).toBeLessThanOrEqual(1.001);
        expect(Number.isFinite(analysis.durationMin)).toBe(true);
      }
    });
  }

  it('swaps the recommended side between morning and afternoon on a long east-west run', async () => {
    const route = await loadRoute('dhaka-chattogram');
    const leg = sliceRoute(route, 0, route.totalKm);

    const morning = analyseTrip(
      sampleTrip(leg, {
        departure: parseDhakaLocal('2025-06-21T07:00'),
        durationMin: leg.typicalDurationMin,
      }),
      LAYOUT,
    );
    const afternoon = analyseTrip(
      sampleTrip(leg, {
        departure: parseDhakaLocal('2025-06-21T15:00'),
        durationMin: leg.typicalDurationMin,
      }),
      LAYOUT,
    );

    // Dhaka→Chattogram heads south-east, so morning sun comes in on the left and
    // afternoon sun on the right. The advice must invert.
    expect(morning.bestSide).toBe('right');
    expect(afternoon.bestSide).toBe('left');
  });
});

describe('time helpers', () => {
  it('treats a bare datetime-local value as Bangladesh time', () => {
    const date = parseDhakaLocal('2025-06-21T15:30');
    expect(date.toISOString()).toBe('2025-06-21T09:30:00.000Z');
  });

  it('respects an explicit offset when one is supplied', () => {
    const date = parseDhakaLocal('2025-06-21T15:30:00Z');
    expect(date.toISOString()).toBe('2025-06-21T15:30:00.000Z');
  });

  it('round-trips through the datetime-local format', () => {
    const date = parseDhakaLocal('2025-06-21T15:30');
    expect(toDhakaLocalInput(date)).toBe('2025-06-21T15:30');
    expect(hhmm(date)).toBe('15:30');
  });

  it('defaults departure to tomorrow (today + 1 day) at 09:00 in Bangladesh time', () => {
    expect(defaultDhakaDepartureInput(new Date('2026-11-29T15:21:26Z'))).toBe('2026-11-30T09:00');
    // Handles month rollover (Nov 30 -> Dec 1)
    expect(defaultDhakaDepartureInput(new Date('2026-11-30T10:00:00Z'))).toBe('2026-12-01T09:00');
    // Uses Bangladesh date (19:00 UTC on Dec 31 is already Jan 1 01:00 in Dhaka)
    expect(defaultDhakaDepartureInput(new Date('2026-12-31T19:00:00Z'))).toBe('2027-01-02T09:00');
  });
});
