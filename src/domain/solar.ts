import * as Astronomy from 'astronomy-engine';
import { normalizeDeg } from './geo.js';
import type { LatLon, SunPosition } from './types.js';

/**
 * Mean ground elevation across Bangladesh is only a few metres; the sun's
 * apparent position is insensitive to it, so one value avoids per-stop noise.
 */
const DEFAULT_ELEVATION_M = 10;

const observerCache = new Map<string, Astronomy.Observer>();

function observerFor(at: LatLon, elevationM: number): Astronomy.Observer {
  const key = `${at.lat.toFixed(4)},${at.lon.toFixed(4)},${elevationM}`;
  const hit = observerCache.get(key);
  if (hit) return hit;
  const created = new Astronomy.Observer(at.lat, at.lon, elevationM);
  observerCache.set(key, created);
  return created;
}

/**
 * Compass azimuth and elevation of the sun as seen from `at`.
 *
 * `astronomy-engine` already reports azimuth clockwise from north, so no
 * convention conversion is needed (unlike SunCalc, which measures from south).
 * Refraction is applied so a sun that is visually just above the horizon reads
 * as up, which is what matters for "does light reach my seat".
 */
export function sunAt(date: Date, at: LatLon, elevationM = DEFAULT_ELEVATION_M): SunPosition {
  const observer = observerFor(at, elevationM);
  const equ = Astronomy.Equator(Astronomy.Body.Sun, date, observer, true, true);
  const horizon = Astronomy.Horizon(date, observer, equ.ra, equ.dec, 'normal');

  return {
    azimuth: normalizeDeg(horizon.azimuth),
    altitude: horizon.altitude,
    isUp: horizon.altitude > 0,
  };
}

/**
 * Sunrise/sunset for a Dhaka-local calendar day, used to prune trip samples and
 * to phrase the verdict ("shade ends at 16:52, sunset 18:47").
 */
export function sunTimes(
  date: Date,
  at: LatLon,
): { sunrise: Date | null; sunset: Date | null } {
  const observer = observerFor(at, DEFAULT_ELEVATION_M);
  // Local midday is a safe anchor: the event search is ±14h from it.
  const noonLocal = new Date(date);
  noonLocal.setHours(12, 0, 0, 0);

  const sunrise = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, noonLocal, -1);
  const sunset = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, noonLocal, 1);

  return {
    sunrise: sunrise ? sunrise.date : null,
    sunset: sunset ? sunset.date : null,
  };
}
