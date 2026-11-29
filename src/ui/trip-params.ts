import { CORRIDORS } from '../data/corridors.js';
import { STOPS } from '../data/stops.js';
import { LAYOUTS } from '../domain/layout.js';
import { defaultDhakaDepartureInput, parseDhakaLocal } from './format.js';

export const ALL_DISTRICTS_ID = 'all-districts';
export const DEFAULT_FROM_ID = 'dhaka-mohakhali';
export const DEFAULT_TO_ID = 'chattogram-agrabad';
export const DEFAULT_LAYOUT_ID = 'ac-2-2';
export const TRIP_PAGE_PATH = '/trip';

export interface TripParams {
  corridor: string;
  from: string;
  to: string;
  when: string;
  layout: string;
}

const VALID_STOP_IDS = new Set(STOPS.map((s) => s.id));
const VALID_LAYOUT_IDS = new Set(Object.keys(LAYOUTS));

export function isValidLocalDateTime(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return false;
  try {
    return !Number.isNaN(parseDhakaLocal(value).getTime());
  } catch {
    return false;
  }
}

export function parseTripParams(search: string): Partial<TripParams> {
  const params = new URLSearchParams(search);
  const out: Partial<TripParams> = {};

  const corridor = params.get('corridor')?.trim();
  if (corridor) out.corridor = corridor;

  const from = params.get('from')?.trim();
  if (from) out.from = from;

  const to = params.get('to')?.trim();
  if (to) out.to = to;

  const when = params.get('when')?.trim();
  if (when) out.when = when;

  const layout = params.get('layout')?.trim();
  if (layout) out.layout = layout;

  return out;
}

/**
 * Resolve URL search params into a safe, complete TripParams object with
 * sensible defaults for any missing or invalid values.
 */
export function resolveInitialTripParams(
  search: string,
  now: Date = new Date(),
): TripParams {
  const raw = parseTripParams(search);

  const matchedCorridor =
    raw.corridor && raw.corridor !== ALL_DISTRICTS_ID
      ? CORRIDORS.find((c) => c.id === raw.corridor) ?? null
      : null;

  let corridor = matchedCorridor ? matchedCorridor.id : ALL_DISTRICTS_ID;

  const rawFromValid = Boolean(raw.from && VALID_STOP_IDS.has(raw.from));
  const rawToValid = Boolean(raw.to && VALID_STOP_IDS.has(raw.to));

  // If the URL includes valid stops that aren't both on the specified corridor,
  // switch to all-districts so the visitor's chosen stops are preserved.
  if (
    matchedCorridor &&
    ((rawFromValid && !matchedCorridor.via.includes(raw.from!)) ||
      (rawToValid && !matchedCorridor.via.includes(raw.to!)))
  ) {
    corridor = ALL_DISTRICTS_ID;
  }

  const activeCorridor =
    corridor !== ALL_DISTRICTS_ID ? CORRIDORS.find((c) => c.id === corridor) ?? null : null;

  const from = rawFromValid
    ? raw.from!
    : activeCorridor
      ? activeCorridor.via[0]!
      : DEFAULT_FROM_ID;

  const to = rawToValid
    ? raw.to!
    : activeCorridor
      ? activeCorridor.via[activeCorridor.via.length - 1]!
      : DEFAULT_TO_ID;

  const when =
    raw.when && isValidLocalDateTime(raw.when) ? raw.when : defaultDhakaDepartureInput(now);

  const layout =
    raw.layout && VALID_LAYOUT_IDS.has(raw.layout) ? raw.layout : DEFAULT_LAYOUT_ID;

  return { corridor, from, to, when, layout };
}

export function buildTripSearchParams(trip: TripParams): URLSearchParams {
  const params = new URLSearchParams();
  params.set('corridor', trip.corridor);
  params.set('from', trip.from);
  params.set('to', trip.to);
  params.set('when', trip.when);
  params.set('layout', trip.layout);
  return params;
}

export function buildTripUrl(trip: TripParams, basePath: string = TRIP_PAGE_PATH): string {
  return `${basePath}?${buildTripSearchParams(trip).toString()}`;
}
