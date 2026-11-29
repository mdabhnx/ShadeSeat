import { resample } from '../src/domain/geo.js';
import type { KmPoint } from '../src/domain/geo.js';
import type { Route } from '../src/domain/types.js';

/**
 * A straight north→south corridor at 90.4°E, long enough that the sun moves
 * measurably during the trip. Straightness keeps the geometry assertions exact.
 */
export function meridianRoute(): Route {
  const polyline = resample(
    [
      { lat: 24.2, lon: 90.4 },
      { lat: 23.2, lon: 90.4 },
    ],
    250,
  );

  return {
    id: 'test-meridian',
    name: 'Test meridian',
    fromStopId: 'a',
    toStopId: 'b',
    stops: [
      { stopId: 'a', atKm: 0 },
      { stopId: 'b', atKm: polyline[polyline.length - 1]!.km },
    ],
    polyline,
    totalKm: polyline[polyline.length - 1]!.km,
    typicalDurationMin: 240,
    approximate: false,
    operators: [],
  };
}

export function reverseRoute(route: Route): Route {
  const points = [...route.polyline].reverse();
  const total = points[points.length - 1]!.km;

  const polyline: KmPoint[] = resample(points, 250).map((p) => ({
    lat: p.lat,
    lon: p.lon,
    km: p.km,
  }));

  return {
    ...route,
    id: `${route.id}-reversed`,
    fromStopId: route.toStopId,
    toStopId: route.fromStopId,
    polyline,
    totalKm: polyline[polyline.length - 1]!.km || total,
    stops: [],
  };
}

/**
 * A short east→west corridor at constant latitude.
 *
 * Symmetry tests need this rather than the meridian route: reversing a
 * north–south line moves the bus to a different latitude, and the sun's altitude
 * genuinely differs there. On a constant-latitude line the only thing reversal
 * changes is which way the cabin faces — which is exactly the invariance we want
 * to test.
 */
export function eastWestRoute(): Route {
  const polyline = resample(
    [
      { lat: 23.7, lon: 90.2 },
      { lat: 23.7, lon: 90.4 },
    ],
    250,
  );

  return {
    id: 'test-eastwest',
    name: 'Test east-west',
    fromStopId: 'a',
    toStopId: 'b',
    stops: [
      { stopId: 'a', atKm: 0 },
      { stopId: 'b', atKm: polyline[polyline.length - 1]!.km },
    ],
    polyline,
    totalKm: polyline[polyline.length - 1]!.km,
    typicalDurationMin: 60,
    approximate: false,
    operators: [],
  };
}
