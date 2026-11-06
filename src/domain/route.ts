import { interpolate } from './geo.js';
import type { KmPoint } from './geo.js';
import type { Route } from './types.js';

/** Point at an exact cumulative distance, interpolating if needed. */
function pointAtKm(polyline: readonly KmPoint[], km: number): KmPoint {
  const first = polyline[0]!;
  const last = polyline[polyline.length - 1]!;

  if (km <= first.km) return { lat: first.lat, lon: first.lon, km: 0 };
  if (km >= last.km) return { lat: last.lat, lon: last.lon, km: last.km - first.km };

  for (let i = 1; i < polyline.length; i++) {
    const b = polyline[i]!;
    if (b.km < km) continue;
    const a = polyline[i - 1]!;
    const span = b.km - a.km;
    const t = span === 0 ? 0 : (km - a.km) / span;
    const p = interpolate(a, b, t);
    return { lat: p.lat, lon: p.lon, km };
  }

  return { lat: last.lat, lon: last.lon, km: last.km - first.km };
}

/**
 * Extract the sub-journey between two cumulative distances and rebase it to 0.
 *
 * This is what lets a user travel Dhaka → Comilla on the Dhaka–Chattogram
 * corridor: the geometry, stops and duration all shrink to the requested leg
 * rather than analysing the full route and pretending it was the trip.
 */
export function sliceRoute(route: Route, fromKm: number, toKm: number): Route {
  if (!(toKm > fromKm)) {
    throw new RangeError(`sliceRoute: toKm (${toKm}) must exceed fromKm (${fromKm})`);
  }
  if (fromKm < 0 || toKm > route.totalKm + 0.5) {
    throw new RangeError(
      `sliceRoute: [${fromKm}, ${toKm}] outside route ${route.id} (0..${route.totalKm})`,
    );
  }

  const start = pointAtKm(route.polyline, fromKm);
  const end = pointAtKm(route.polyline, toKm);

  const inner: KmPoint[] = route.polyline
    .filter((p) => p.km > fromKm && p.km < toKm)
    .map((p) => ({ lat: p.lat, lon: p.lon, km: p.km - fromKm }));

  const polyline: KmPoint[] = [
    { lat: start.lat, lon: start.lon, km: 0 },
    ...inner,
    { lat: end.lat, lon: end.lon, km: toKm - fromKm },
  ];

  const totalKm = toKm - fromKm;
  const fraction = totalKm / route.totalKm;

  return {
    ...route,
    id: `${route.id}@${fromKm.toFixed(1)}-${toKm.toFixed(1)}`,
    stops: route.stops
      .filter((s) => s.atKm >= fromKm - 0.001 && s.atKm <= toKm + 0.001)
      .map((s) => ({ stopId: s.stopId, atKm: Number((s.atKm - fromKm).toFixed(2)) })),
    polyline,
    totalKm: Number(totalKm.toFixed(2)),
    typicalDurationMin: Math.max(1, Math.round(route.typicalDurationMin * fraction)),
  };
}

/**
 * Reverse a route (e.g. Chattogram → Dhaka from the cached Dhaka → Chattogram
 * geometry) while keeping cumulative km monotonic from 0 to totalKm.
 */
export function reverseRoute(route: Route): Route {
  const totalKm = route.totalKm;
  const polyline = [...route.polyline].reverse().map((p) => ({
    lat: p.lat,
    lon: p.lon,
    km: Number(Math.max(0, totalKm - p.km).toFixed(3)),
  }));
  const stops = [...route.stops].reverse().map((s) => ({
    stopId: s.stopId,
    atKm: Number(Math.max(0, totalKm - s.atKm).toFixed(2)),
  }));

  return {
    ...route,
    id: `${route.id}#rev`,
    name: `${stops[0]?.stopId ?? route.toStopId} → ${stops[stops.length - 1]?.stopId ?? route.fromStopId}`,
    fromStopId: route.toStopId,
    toStopId: route.fromStopId,
    stops,
    polyline,
  };
}

export function stopKm(route: Route, stopId: string): number | null {
  const hit = route.stops.find((s) => s.stopId === stopId);
  return hit ? hit.atKm : null;
}
