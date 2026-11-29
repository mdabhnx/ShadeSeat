import type { TripAnalysis } from '../domain/comfort.js';
import type { BusLayout } from '../domain/types.js';
import { pct, scoreColor, scoreLabel } from './format.js';

const SEAT_W = 40;
const SEAT_H = 32;
const SEAT_GAP = 6;
const AISLE_W = 26;
const LABEL_W = 26;
const PAD = 8;

/**
 * Render the seat map as inline SVG.
 *
 * Colour encodes comfort, not sun: green means "you will be in shade". Every
 * seat carries a tooltip with the numbers behind its colour so the advice is
 * checkable rather than magic.
 */
export function renderSeatMap(analysis: TripAnalysis, layout: BusLayout): string {
  const byId = new Map(analysis.seats.map((s) => [s.seat.id, s]));

  const blockW = (cols: number): number => cols * (SEAT_W + SEAT_GAP);
  const leftW = blockW(layout.leftColumns);
  const rightW = blockW(layout.rightColumns);

  const width = PAD * 2 + LABEL_W + leftW + AISLE_W + rightW;
  const height = PAD * 2 + layout.rows * (SEAT_H + SEAT_GAP) + 18;

  const parts: string[] = [];
  parts.push(
    `<svg viewBox="0 0 ${width} ${height}" role="img" ` +
      `aria-label="Seat comfort map for a ${layout.name} coach" ` +
      `class="w-full h-auto">`,
  );

  // Side headings.
  parts.push(
    `<text x="${PAD + LABEL_W + leftW / 2}" y="${PAD + 9}" text-anchor="middle" ` +
      `font-size="9" fill="currentColor" opacity="0.55">LEFT</text>`,
    `<text x="${PAD + LABEL_W + leftW + AISLE_W + rightW / 2}" y="${PAD + 9}" ` +
      `text-anchor="middle" font-size="9" fill="currentColor" opacity="0.55">RIGHT</text>`,
  );

  const seatX = (side: 'left' | 'right', index: number): number => {
    const base = PAD + LABEL_W;
    return side === 'left'
      ? base + index * (SEAT_W + SEAT_GAP)
      : base + leftW + AISLE_W + index * (SEAT_W + SEAT_GAP);
  };

  for (let row = 1; row <= layout.rows; row++) {
    const y = PAD + 18 + (row - 1) * (SEAT_H + SEAT_GAP);

    parts.push(
      `<text x="${PAD + 4}" y="${y + SEAT_H / 2 + 4}" font-size="10" ` +
        `fill="currentColor" opacity="0.45">${row}</text>`,
    );

    for (const side of ['left', 'right'] as const) {
      const rowSeats = layout.seats
        .filter((s) => s.row === row && s.side === side)
        .sort((a, b) => a.indexInRow - b.indexInRow);

      rowSeats.forEach((seat, i) => {
        const score = byId.get(seat.id)?.score ?? 0;
        const x = seatX(side, i);
        const isBest = score > 0.85;

        parts.push(
          `<g><title>${seat.id} - ${seat.kind} seat, ${side} side - ` +
            `${pct(1 - score)} of trip in sun, ${scoreLabel(score)}</title>` +
            `<rect x="${x}" y="${y}" width="${SEAT_W}" height="${SEAT_H}" rx="5" ` +
            `fill="${scoreColor(score)}" ` +
            `stroke="${isBest ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.25)'}" ` +
            `stroke-width="${isBest ? 1.5 : 1}"/>` +
            `<text x="${x + SEAT_W / 2}" y="${y + SEAT_H / 2 + 4}" text-anchor="middle" ` +
            `font-size="11" font-weight="600" fill="white">${seat.id}</text></g>`,
        );
      });
    }
  }

  // Windscreen marker so "front of the bus" is unambiguous.
  parts.push(
    `<text x="${width / 2}" y="${height - 3}" text-anchor="middle" font-size="8.5" ` +
      `fill="currentColor" opacity="0.4">▲ front of bus ▲</text>`,
  );

  parts.push('</svg>');
  return parts.join('');
}

interface SegmentView {
  label: string;
  tone: string;
  flex: number;
  title: string;
}

export function renderTimeline(analysis: TripAnalysis): string {
  const total = analysis.durationMin || 1;

  const views: SegmentView[] = analysis.segments.map((seg) => {
    const minutes = Math.max(0.5, seg.endMin - seg.startMin);
    const tone =
      seg.side === 'right'
        ? 'bg-amber-400/80'
        : seg.side === 'left'
          ? 'bg-sky-400/80'
          : 'bg-slate-600/60';

    return {
      label: `${Math.round(minutes)}m`,
      tone,
      flex: minutes / total,
      title: `${seg.side === 'none' ? 'no side sun' : `sun on ${seg.side}`} - ${Math.round(minutes)} min`,
    };
  });

  return views
    .map(
      (v) =>
        `<div class="h-full ${v.tone} border-r border-slate-900/30 last:border-r-0" ` +
        `style="flex:${v.flex.toFixed(4)}" title="${v.title}"></div>`,
    )
    .join('');
}
