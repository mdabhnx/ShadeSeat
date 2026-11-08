import { haversineM, interpolate, resample } from './geo.js';
import type { KmPoint } from './geo.js';
import type { Route, Stop } from './types.js';

/** Typical road winding factor over crow-flight distance across Bangladesh. */
const ROAD_TORTUOSITY = 1.25;
/** Typical intercity highway average speed in km/h for uncached district pairs. */
const EST_SPEED_KPH = 48;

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

/**
 * Build an approximate point-to-point route between any two districts when no
 * cached OSRM corridor links them directly.
 */
export function buildDirectRoute(fromStop: Stop, toStop: Stop): Route {
  if (fromStop.id === toStop.id) {
    throw new RangeError('buildDirectRoute: origin and destination must be different');
  }

  const straightKm = haversineM(fromStop, toStop) / 1000;
  if (!(straightKm > 0)) {
    throw new RangeError('buildDirectRoute: stops share identical coordinates');
  }

  const totalKm = Number((straightKm * ROAD_TORTUOSITY).toFixed(2));
  const rawPoints = resample([fromStop, toStop], 250);
  const rawTotal = rawPoints[rawPoints.length - 1]!.km || straightKm;
  const polyline: KmPoint[] = rawPoints.map((p) => ({
    lat: p.lat,
    lon: p.lon,
    km: Number(((p.km / rawTotal) * totalKm).toFixed(3)),
  }));

  return {
    id: `${fromStop.id}--${toStop.id}`,
    name: `${fromStop.name} → ${toStop.name}`,
    fromStopId: fromStop.id,
    toStopId: toStop.id,
    stops: [
      { stopId: fromStop.id, atKm: 0 },
      { stopId: toStop.id, atKm: totalKm },
    ],
    polyline,
    totalKm,
    typicalDurationMin: Math.max(15, Math.round((totalKm / EST_SPEED_KPH) * 60)),
    approximate: true,
    operators: [],
  };
}

export function stopKm(route: Route, stopId: string): number | null {
  const hit = route.stops.find((s) => s.stopId === stopId);
  return hit ? hit.atKm : null;
}
