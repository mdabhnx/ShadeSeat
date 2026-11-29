import type { KmPoint, LatLon } from './geo.js';

export type { LatLon } from './geo.js';

export type Side = 'left' | 'right';

export interface Stop extends LatLon {
  id: string;
  /** Display name, e.g. "Chattogram (Agrabad)". */
  name: string;
  /** Bengali label where we have one. */
  nameBn?: string;
  city: string;
  district: string;
}

/** A stop as it appears on one particular route. */
export interface RouteStop {
  stopId: string;
  /** Cumulative road distance from the route origin, in km. */
  atKm: number;
}

export interface Route {
  id: string;
  name: string;
  fromStopId: string;
  toStopId: string;
  stops: RouteStop[];
  /** Road-following geometry from OSRM, resampled to a uniform step. */
  polyline: KmPoint[];
  totalKm: number;
  typicalDurationMin: number;
  /** True when geometry is straight-line interpolation rather than real roads. */
  approximate: boolean;
  operators: string[];
}

export type SeatKind = 'window' | 'aisle' | 'middle';

export interface Seat {
  /** e.g. "3A" */
  id: string;
  row: number;
  /** Position within its row, 0-based, left to right across the whole cabin. */
  indexInRow: number;
  side: Side;
  kind: SeatKind;
  /** Lateral distance from that side's window plane, in metres. */
  offsetM: number;
}

export interface BusLayout {
  id: string;
  name: string;
  description: string;
  rows: number;
  leftColumns: number;
  rightColumns: number;
  seats: Seat[];
}

export interface SunPosition {
  /** Compass bearing in degrees, 0 = north, 90 = east, 180 = south, 270 = west. */
  azimuth: number;
  /** Elevation above the horizon in degrees; negative means below it. */
  altitude: number;
  /** Whether the sun is above the horizon (refraction-corrected). */
  isUp: boolean;
}

export interface TripSample {
  /** Cumulative distance along the route, in km. */
  km: number;
  /** Wall-clock time (Asia/Dhaka) at this point of the journey. */
  at: Date;
  lat: number;
  lon: number;
  /** Direction of travel at this point, degrees clockwise from north. */
  heading: number;
  sun: SunPosition;
  /**
   * Signed angle from the bus's nose to the sun, in degrees, in (-180, 180].
   * 0 = dead ahead, +90 = to the right, -90 = to the left, ±180 = behind.
   */
  relativeAngle: number;
  /** sin(relativeAngle): +1 sun square onto the right side, -1 onto the left. */
  lateral: number;
  /** cos(relativeAngle): +1 ahead, -1 behind. */
  longitudinal: number;
}
