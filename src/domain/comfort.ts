import { clamp01, toRad } from './geo.js';
import type { BusLayout, Seat, Side, TripSample } from './types.js';

/**
 * Geometry of the cabin, in metres. These are the numbers that decide whether a
 * recommendation is trustworthy, so they are declared once, here, with reasons.
 */
export const PHYSICS = {
  /**
   * Vertical extent of the side glazing: roughly 0.9 m (sill) to 1.9 m (top) in
   * a typical coach. A ray entering at elevation `a` reaches a horizontal depth
   * of `band / tan(a)` into the cabin, which is why low sun is so much worse
   * than high sun.
   */
  windowBandM: 1.0,
  /** Width of the lit/shade transition across a seat. */
  edgeSoftnessM: 0.5,
  /** Below this |lateral| the sun is too fore/aft to matter. */
  grazingCutoff: 0.05,
  /** Floor for the penetration formula, avoids tan(0) blow-up. */
  minAltitudeDeg: 2,
  /** Rows that cop windscreen glare. */
  windscreenRows: 2,
  /** Windscreen glare counts this much relative to side glare. */
  windscreenWeight: 0.6,
  /** Elevation above which a windscreen no longer delivers useful glare. */
  windscreenMaxAltitudeDeg: 50,
  /** Samples below this exposure are treated as "not sunlit" for reporting. */
  litThreshold: 0.05,
  /**
   * Minimum |lateral| for a stretch to count as a sun-on-this-side segment.
   * Higher than grazingCutoff because when the sun is almost directly behind,
   * tiny heading wobbles flip the sign and produce a noisy strobe timeline.
   */
  segmentMinLateral: 0.2,
  /** Segments shorter than this are absorbed so the timeline reads cleanly. */
  mergeSegmentsBelowMin: 3,
  /** How much shade (versus where the seat is along the cabin) drives the score. */
  seatScoreShadeWeight: 0.75,
} as const;

/** How far horizontally sunlight reaches into the cabin at a given elevation. */
export function penetrationDepthM(altitudeDeg: number): number {
  const a = toRad(Math.max(altitudeDeg, PHYSICS.minAltitudeDeg));
  return PHYSICS.windowBandM / Math.tan(a);
}

/** Soft 0..1 "is this seat inside the sunlit band" test. */
function softLit(depthM: number, offsetM: number): number {
  return clamp01((depthM - offsetM) / PHYSICS.edgeSoftnessM + 0.5);
}

/**
 * Ride quality by row. Buses pivot around their axles, so the middle of the
 * cabin is the smoothest place to sit while the front and back rows bounce the
 * most. This deliberately peaks at the centre row(s) and falls off towards both
 * ends, which is why "middle seats are almost always best".
 */
export function rowRideComfort(row: number, rows: number): number {
  if (rows <= 1) return 1;

  const centerLow = Math.floor((rows + 1) / 2);
  const centerHigh = Math.ceil((rows + 1) / 2);
  const halfSpan = Math.max(1, Math.floor(rows / 2));
  const distance = Math.min(Math.abs(row - centerLow), Math.abs(row - centerHigh));

  return clamp01(1 - distance / halfSpan);
}

/**
 * Exposure of one seat to side-window sun, in 0..1.
 *
 * `sunwardness` is |lateral| when the sun is on this seat's side, else 0. It
 * stands in for how much of the glazing is actually admitting light: a sun
 * square onto the window (|lateral| = 1) lights all of it, while a sun almost
 * fore or aft grazes past and lights very little.
 */
export function sideExposure(
  seat: Seat,
  sunwardness: number,
  altitudeDeg: number,
): number {
  if (sunwardness < PHYSICS.grazingCutoff) return 0;
  if (altitudeDeg <= 0) return 0;
  const depth = penetrationDepthM(altitudeDeg);
  return sunwardness * softLit(depth, seat.offsetM);
}

/** Direct glare through the windscreen for the front rows. */
function windscreenExposure(sample: TripSample, row: number): number {
  if (!sample.sun.isUp) return 0;
  if (row > PHYSICS.windscreenRows) return 0;

  const forwardness = Math.max(0, sample.longitudinal);
  if (forwardness < 0.3) return 0;

  const altitudeFactor = clamp01(1 - sample.sun.altitude / PHYSICS.windscreenMaxAltitudeDeg);
  return forwardness * altitudeFactor * PHYSICS.windscreenWeight;
}

export interface ComfortSegment {
  start: Date;
  end: Date;
  startMin: number;
  endMin: number;
  side: Side | 'none';
  /** Peak exposure during the segment, 0..1. */
  intensity: number;
}

export interface SeatScore {
  seat: Seat;
  /** Exposure-weighted share of the trip this seat spends in direct sun, 0..1. */
  sunFraction: number;
  /** Shade-only score, 1 = fully shaded, 0 = cooked. */
  shadeScore: number;
  /** Ride-quality factor from the seat's row, 1 = middle of the cabin. */
  rowComfort: number;
  /** Final comfort score blending shade and ride position, 0..1. */
  score: number;
  reasons: string[];
}

export interface TripAnalysis {
  departure: Date;
  arrival: Date;
  durationMin: number;
  totalKm: number;
  /** Share of the trip the sun is up at all. */
  daylightFraction: number;
  leftSunFraction: number;
  rightSunFraction: number;
  shadedFraction: number;
  peakIntensity: number;
  segments: ComfortSegment[];
  seats: SeatScore[];
  bestSide: Side | 'either';
  verdict: string;
  notes: string[];
}

/**
 * Trapezoidal time weights in seconds. Because samples are uniformly spaced in
 * distance and time scales linearly with distance, these come out near-equal —
 * but computing them honestly means a future speed profile needs no rewrite.
 */
function timeWeights(samples: readonly TripSample[]): number[] {
  const n = samples.length;
  if (n === 0) return [];
  if (n === 1) return [1];

  const weights = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    const prev = samples[Math.max(0, i - 1)]!.at.getTime();
    const next = samples[Math.min(n - 1, i + 1)]!.at.getTime();
    weights[i] = (next - prev) / 2000;
  }
  return weights;
}

/** Which side the sun favours, using a supplied perpendicularity threshold. */
function sunSide(sample: TripSample, cutoff: number): Side | 'none' {
  if (!sample.sun.isUp) return 'none';
  if (Math.abs(sample.lateral) < cutoff) return 'none';
  return sample.lateral > 0 ? 'right' : 'left';
}

/**
 * Collapse a run of segments into something a human can read: absorb flickers
 * shorter than `mergeSegmentsBelowMin` into the preceding stretch.
 */
function mergeFlickers(segments: ComfortSegment[]): ComfortSegment[] {
  const min = PHYSICS.mergeSegmentsBelowMin;
  const merged: ComfortSegment[] = [];

  for (const seg of segments) {
    const duration = seg.endMin - seg.startMin;
    const prev = merged[merged.length - 1];

    if (prev && duration < min) {
      prev.end = seg.end;
      prev.endMin = seg.endMin;
      continue;
    }
    merged.push({ ...seg });
  }

  return merged;
}

function buildSegments(samples: readonly TripSample[], weights: readonly number[]): ComfortSegment[] {
  const segments: ComfortSegment[] = [];
  if (samples.length === 0) return segments;

  const departure = samples[0]!.at.getTime();
  const minFromStart = (d: Date): number => (d.getTime() - departure) / 60_000;
  const cutoff = PHYSICS.segmentMinLateral;

  let runStart = 0;

  const push = (endExclusive: number): void => {
    const startSample = samples[runStart]!;
    const endSample = samples[endExclusive - 1]!;
    const lastWeight = weights[endExclusive - 1] ?? 0;

    let intensity = 0;
    for (let i = runStart; i < endExclusive; i++) {
      intensity = Math.max(intensity, Math.abs(samples[i]!.lateral));
    }

    segments.push({
      start: startSample.at,
      end: new Date(endSample.at.getTime() + lastWeight * 1000),
      startMin: minFromStart(startSample.at),
      endMin: minFromStart(endSample.at) + lastWeight / 60,
      side: sunSide(startSample, cutoff),
      intensity,
    });
  };

  for (let i = 1; i < samples.length; i++) {
    if (sunSide(samples[i]!, cutoff) !== sunSide(samples[runStart]!, cutoff)) {
      push(i);
      runStart = i;
    }
  }
  push(samples.length);

  return mergeFlickers(segments);
}

const pct = (n: number): string => `${Math.round(n * 100)}%`;

function fmtTime(d: Date): string {
  return d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Dhaka',
  });
}

function buildVerdict(a: {
  leftSunFraction: number;
  rightSunFraction: number;
  daylightFraction: number;
}): { bestSide: Side | 'either'; verdict: string } {
  const { leftSunFraction, rightSunFraction, daylightFraction } = a;

  if (daylightFraction < 0.02) {
    return {
      bestSide: 'either',
      verdict: 'This trip runs entirely after dark. Any seat is fine.',
    };
  }

  const diff = leftSunFraction - rightSunFraction;

  if (Math.abs(diff) < 0.1) {
    return {
      bestSide: 'either',
      verdict: `Both sides get similar sun (left ${pct(leftSunFraction)}, right ${pct(
        rightSunFraction,
      )} of the trip). Pick for comfort, not shade.`,
    };
  }

  if (diff > 0) {
    return {
      bestSide: 'right',
      verdict: `Sit on the RIGHT. The left side takes sun for ${pct(
        leftSunFraction,
      )} of the journey versus ${pct(rightSunFraction)} on the right.`,
    };
  }

  return {
    bestSide: 'left',
    verdict: `Sit on the LEFT. The right side takes sun for ${pct(
      rightSunFraction,
    )} of the journey versus ${pct(leftSunFraction)} on the left.`,
  };
}

/**
 * Turn sampled sun geometry into a per-seat recommendation.
 *
 * Everything here is a pure function of the samples and the layout: the UI layer
 * adds no astronomy of its own, which is what keeps the 3D cabin and the 2D seat
 * map guaranteed to agree.
 */
export function analyseTrip(
  samples: readonly TripSample[],
  layout: BusLayout,
): TripAnalysis {
  if (samples.length === 0) throw new Error('analyseTrip: no samples');

  const weights = timeWeights(samples);
  const totalSeconds = weights.reduce((a, b) => a + b, 0);

  let leftSeconds = 0;
  let rightSeconds = 0;
  let daylightSeconds = 0;
  let peakIntensity = 0;

  const seatSun = new Map<string, number>(layout.seats.map((s) => [s.id, 0]));

  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i]!;
    const w = weights[i]!;
    if (w <= 0) continue;

    if (sample.sun.isUp) daylightSeconds += w;

    const side = sunSide(sample, PHYSICS.grazingCutoff);
    const sunwardness = Math.abs(sample.lateral);

    if (side === 'left') leftSeconds += w;
    else if (side === 'right') rightSeconds += w;

    if (sample.sun.isUp) {
      peakIntensity = Math.max(peakIntensity, sunwardness);
    }

    for (const seat of layout.seats) {
      const onThisSide = seat.side === side ? sunwardness : 0;
      const sideExp = sideExposure(seat, onThisSide, sample.sun.altitude);
      const windExp = windscreenExposure(sample, seat.row);
      const exposure = Math.max(sideExp, windExp);
      seatSun.set(seat.id, (seatSun.get(seat.id) ?? 0) + w * exposure);
    }
  }

  const leftSunFraction = totalSeconds > 0 ? leftSeconds / totalSeconds : 0;
  const rightSunFraction = totalSeconds > 0 ? rightSeconds / totalSeconds : 0;
  const daylightFraction = totalSeconds > 0 ? daylightSeconds / totalSeconds : 0;

  const seats: SeatScore[] = layout.seats.map((seat) => {
    const sunFraction = totalSeconds > 0 ? (seatSun.get(seat.id) ?? 0) / totalSeconds : 0;
    const shadeScore = clamp01(1 - sunFraction);
    const rowComfort = rowRideComfort(seat.row, layout.rows);
    const score = clamp01(
      PHYSICS.seatScoreShadeWeight * shadeScore +
        (1 - PHYSICS.seatScoreShadeWeight) * rowComfort,
    );
    const reasons: string[] = [];

    if (sunFraction < 0.08) {
      reasons.push(
        seat.kind === 'window'
          ? 'Window seat on the shaded side — best of both.'
          : 'Stays out of the sun almost the whole trip.',
      );
    } else if (sunFraction > 0.55) {
      reasons.push(
        seat.kind === 'window'
          ? 'Window seat on the sunny side — expect direct sun and heat.'
          : 'Gets sun through the opposite window most of the trip.',
      );
    } else {
      reasons.push('Partially sunlit.');
    }

    if (seat.kind === 'aisle') reasons.push('Aisle seats are shielded by the window seat.');
    if (seat.kind === 'window' && sunFraction < 0.08) {
      reasons.push('Window glazing still lets in heat even in shade.');
    }

    if (rowComfort < 0.5) {
      reasons.push(
        seat.row <= layout.rows / 2
          ? 'Near the front of the cabin — more engine noise and bounce.'
          : 'Near the back of the cabin — more bounce over the rear axle.',
      );
    } else if (rowComfort > 0.9) {
      reasons.push('Mid-cabin row — the smoothest ride.');
    }

    return { seat, sunFraction, shadeScore, rowComfort, score, reasons };
  });

  seats.sort((a, b) => b.score - a.score || a.seat.id.localeCompare(b.seat.id));

  const { bestSide, verdict } = buildVerdict({
    leftSunFraction,
    rightSunFraction,
    daylightFraction,
  });

  const notes: string[] = [];
  if (layout.seats.some((s) => s.side === 'right' && s.kind === 'window')) {
    notes.push('Assumes the seat map is read facing forward.');
  }
  if (daylightFraction < 1) {
    notes.push(
      `Sun is up for ${pct(daylightFraction)} of the journey; the rest is after dark.`,
    );
  }
  notes.push('Ignores clouds, curtains, and roadside trees.');

  return {
    departure: samples[0]!.at,
    arrival: samples[samples.length - 1]!.at,
    durationMin: totalSeconds / 60,
    totalKm: samples[samples.length - 1]!.km,
    daylightFraction,
    leftSunFraction,
    rightSunFraction,
    shadedFraction: 1 - Math.max(leftSunFraction, rightSunFraction),
    peakIntensity,
    segments: buildSegments(samples, weights),
    seats,
    bestSide,
    verdict,
    notes,
  };
}

export { fmtTime };
