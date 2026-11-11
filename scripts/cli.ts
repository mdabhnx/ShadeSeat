/**
 * CLI harness for the recommendation engine.
 *
 *   npm run brain -- --route dhaka-chattogram \
 *                    --from dhaka-mohakhali --to chattogram-agrabad \
 *                    --at 2025-06-21T15:30 --layout ac-2-2
 *
 * This exists so the brain can be judged on its output before any UI is built.
 */
import { loadRoutes } from '../src/data/index.js';
import { getStop } from '../src/data/stops.js';
import { analyseTrip } from '../src/domain/comfort.js';
import type { TripAnalysis } from '../src/domain/comfort.js';
import { getLayout } from '../src/domain/layout.js';
import { sliceRoute, stopKm } from '../src/domain/route.js';
import { sampleTrip } from '../src/domain/trip.js';
import type { BusLayout, Route } from '../src/domain/types.js';

const DHAKA_OFFSET = '+06:00';

interface Args {
  route?: string;
  from?: string;
  to?: string;
  at?: string;
  layout: string;
  step: number;
}

function parseArgs(argv: readonly string[]): Args {
  const args: Args = { layout: 'ac-2-2', step: 250 };

  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    const value = argv[i + 1];

    switch (key) {
      case '--route':
        args.route = value;
        i++;
        break;
      case '--from':
        args.from = value;
        i++;
        break;
      case '--to':
        args.to = value;
        i++;
        break;
      case '--at':
        args.at = value;
        i++;
        break;
      case '--layout':
        args.layout = value ?? args.layout;
        i++;
        break;
      case '--step':
        args.step = Number(value);
        i++;
        break;
      default:
        if (key?.startsWith('--')) throw new Error(`Unknown flag: ${key}`);
    }
  }

  return args;
}

/**
 * Interpret `--at` as Bangladesh local time. Bangladesh is UTC+6 year round, so
 * a bare "2025-06-21T15:30" is unambiguous once we attach the offset.
 */
function parseDhakaTime(input: string): Date {
  const hasOffset = /(?:Z|[+-]\d{2}:?\d{2})$/.test(input);
  const date = new Date(hasOffset ? input : `${input}${DHAKA_OFFSET}`);
  if (Number.isNaN(date.getTime())) throw new Error(`Invalid --at: ${input}`);
  return date;
}

const hhmm = (d: Date): string =>
  d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dhaka' });

const HEAT = ['·', '▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];

function heatGlyph(score: number): string {
  const idx = Math.round(Math.max(0, Math.min(1, score)) * (HEAT.length - 1));
  return HEAT[idx]!;
}

function renderSeatMap(analysis: TripAnalysis, layout: BusLayout): string {
  const byId = new Map(analysis.seats.map((s) => [s.seat.id, s]));
  const lines: string[] = [];

  const pad = (s: string, n: number): string => s + ' '.repeat(Math.max(0, n - s.length));

  lines.push(
    `  ${pad('', 4)}${pad('LEFT', (layout.leftColumns * 6) + 2)}${pad('|', 3)}RIGHT`,
  );
  lines.push(`  ${'─'.repeat(4 + layout.leftColumns * 6 + 2 + layout.rightColumns * 6)}`);

  for (let row = 1; row <= layout.rows; row++) {
    const cells: string[] = [];

    for (const side of ['left', 'right'] as const) {
      const count = side === 'left' ? layout.leftColumns : layout.rightColumns;
      const parts: string[] = [];

      for (let i = 0; i < count; i++) {
        const rowSeats = layout.seats
          .filter((s) => s.row === row && s.side === side)
          .sort((a, b) => a.indexInRow - b.indexInRow);
        const seat = rowSeats[i];
        if (!seat) {
          parts.push(pad('', 6));
          continue;
        }
        const score = byId.get(seat.id)?.score ?? 0;
        parts.push(pad(`${seat.id}${heatGlyph(score)}`, 6));
      }

      cells.push(parts.join(''));

      if (side === 'left') cells.push('  :  ');
    }

    lines.push(`  ${pad(`R${row}`, 4)}${cells.join('')}`);
  }

  return lines.join('\n');
}

function renderSegments(analysis: TripAnalysis): string {
  const lines: string[] = [];
  const totalMin = analysis.durationMin;

  for (const seg of analysis.segments) {
    const duration = Math.round(seg.endMin - seg.startMin);
    const share = Math.round(((seg.endMin - seg.startMin) / totalMin) * 100);

    let label: string;
    if (seg.side === 'none') {
      const belowHorizon = analysis.daylightFraction < 0.02;
      label = belowHorizon ? 'night — no sun    ' : 'no side sun       ';
    } else {
      label = seg.side === 'right' ? 'sun on RIGHT  ▶  ' : '◀  sun on LEFT    ';
    }

    const bar =
      seg.side === 'none'
        ? '·'.repeat(5)
        : '█'.repeat(Math.max(1, Math.round(seg.intensity * 5))).padEnd(5, '░');

    lines.push(
      `  ${hhmm(seg.start)}–${hhmm(seg.end)}  ${label}${bar}  ` +
        `${String(duration).padStart(3)}m ${String(share).padStart(3)}%`,
    );
  }

  return lines.length > 0 ? lines.join('\n') : '  (no samples)';
}

function renderReport(route: Route, analysis: TripAnalysis, layout: BusLayout): string {
  const from = route.stops[0]?.stopId;
  const to = route.stops[route.stops.length - 1]?.stopId;
  const nameOf = (id?: string): string => {
    if (!id) return '?';
    try {
      return getStop(id).name;
    } catch {
      return id;
    }
  };

  const best = analysis.seats.slice(0, 6);
  const worst = analysis.seats.slice(-3).reverse();

  return [
    '',
    `  ${nameOf(from)} → ${nameOf(to)}`,
    `  ${hhmm(analysis.departure)} – ${hhmm(analysis.arrival)}  ·  ` +
      `${analysis.totalKm.toFixed(0)} km  ·  ${layout.name}`,
    '',
    `  ${analysis.verdict}`,
    '',
    `  Left in sun   ${(analysis.leftSunFraction * 100).toFixed(0).padStart(3)}%`,
    `  Right in sun  ${(analysis.rightSunFraction * 100).toFixed(0).padStart(3)}%`,
    `  Daylight      ${(analysis.daylightFraction * 100).toFixed(0).padStart(3)}%`,
    '',
    '  Sun timeline',
    renderSegments(analysis),
    '',
    '  Seat map — █ most comfortable  →  · least comfortable',
    renderSeatMap(analysis, layout),
    '',
    `  Best seats:  ${best.map((s) => `${s.seat.id} (${(s.score * 100).toFixed(0)}%)`).join(', ')}`,
    `  Avoid:       ${worst.map((s) => `${s.seat.id} (${(s.score * 100).toFixed(0)}%)`).join(', ')}`,
    '',
    ...analysis.notes.map((n) => `  · ${n}`),
    '',
  ].join('\n');
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const routes = await loadRoutes();

  if (!args.route) {
    console.log('\n  Corridors available:\n');
    for (const r of routes) {
      console.log(`    ${r.id.padEnd(20)} ${r.name}  (${r.totalKm.toFixed(0)} km)`);
    }
    console.log('\n  Usage: npm run brain -- --route <id> --at 2025-06-21T15:30\n');
    return;
  }

  const base = routes.find((r) => r.id === args.route);
  if (!base) throw new Error(`Unknown route "${args.route}"`);

  let route = base;
  if (args.from || args.to) {
    const fromId = args.from ?? base.fromStopId;
    const toId = args.to ?? base.toStopId;
    const fromKm = stopKm(base, fromId);
    const toKm = stopKm(base, toId);

    if (fromKm === null) throw new Error(`Stop "${fromId}" is not on ${base.id}`);
    if (toKm === null) throw new Error(`Stop "${toId}" is not on ${base.id}`);
    if (toKm <= fromKm) throw new Error(`"${toId}" is not after "${fromId}" on this route`);

    route = sliceRoute(base, fromKm, toKm);
  }

  const layout = getLayout(args.layout);
  const departure = parseDhakaTime(args.at ?? '2025-06-21T09:00');

  const samples = sampleTrip(route, {
    departure,
    durationMin: route.typicalDurationMin,
    stepMeters: args.step,
  });

  const analysis = analyseTrip(samples, layout);
  console.log(renderReport(route, analysis, layout));
}

await main();
