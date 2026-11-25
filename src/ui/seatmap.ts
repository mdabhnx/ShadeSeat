import { rowRideComfort } from '../domain/comfort.js';
import type { SeatScore, TripAnalysis } from '../domain/comfort.js';
import type { BusLayout } from '../domain/types.js';
import { escapeHtml } from './dropdown.js';
import { hhmm, pct, scoreColor, scoreLabel } from './format.js';

const SEAT_W = 42;
const SEAT_H = 36;
const SEAT_GAP_X = 6;
const SEAT_GAP_Y = 8;
const AISLE_W = 30;
const WALL_PAD = 16;
const OUTER_X = 22;
const TOP_PAD = 24;
const COCKPIT_H = 62;
const REAR_H = 18;
const BOTTOM_PAD = 18;

function blockWidth(cols: number): number {
  return cols * SEAT_W + Math.max(0, cols - 1) * SEAT_GAP_X;
}

/**
 * Render the bus cabin and seat comfort map as inline SVG.
 *
 * Colour encodes overall comfort: shade is the biggest factor, with mid-cabin
 * rows slightly preferred over the bouncier front and back. Side window walls
 * reflect sun exposure so the shaded vs sunny side is clear at a glance.
 */
export function renderSeatMap(
  analysis: TripAnalysis,
  layout: BusLayout,
  selectedSeatId?: string,
): string {
  const byId = new Map<string, SeatScore>(analysis.seats.map((s) => [s.seat.id, s]));
  const topIds = new Set(analysis.seats.slice(0, 4).map((s) => s.seat.id));

  const leftW = blockWidth(layout.leftColumns);
  const rightW = blockWidth(layout.rightColumns);
  const bodyW = WALL_PAD * 2 + leftW + AISLE_W + rightW;
  const rowsH = layout.rows * SEAT_H + Math.max(0, layout.rows - 1) * SEAT_GAP_Y;
  const bodyH = COCKPIT_H + rowsH + REAR_H;

  const width = OUTER_X * 2 + bodyW;
  const height = TOP_PAD + bodyH + BOTTOM_PAD;

  const bodyX = OUTER_X;
  const bodyY = TOP_PAD;
  const seatsStartY = bodyY + COCKPIT_H;
  const aisleCenterX = bodyX + WALL_PAD + leftW + AISLE_W / 2;
  const leftCenterX = bodyX + WALL_PAD + leftW / 2;
  const rightCenterX = bodyX + WALL_PAD + leftW + AISLE_W + rightW / 2;

  const seatX = (side: 'left' | 'right', index: number): number => {
    const start = bodyX + WALL_PAD;
    return side === 'left'
      ? start + index * (SEAT_W + SEAT_GAP_X)
      : start + leftW + AISLE_W + index * (SEAT_W + SEAT_GAP_X);
  };

  const parts: string[] = [];
  parts.push(
    `<svg viewBox="0 0 ${width} ${height}" role="img" ` +
      `aria-label="Seat comfort map for a ${escapeHtml(layout.name)} coach" ` +
      `style="max-width:${Math.round(width * 1.18)}px" ` +
      `class="mx-auto block w-full h-auto select-none">`,
  );

  // Subtle gradients for sun-lit window walls.
  const leftSun = analysis.leftSunFraction;
  const rightSun = analysis.rightSunFraction;
  const leftHighlight = leftSun >= 0.15;
  const rightHighlight = rightSun >= 0.15;

  parts.push(
    '<defs>' +
      '<linearGradient id="cabin-shell" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#1e293b" stop-opacity="0.92" />' +
      '<stop offset="100%" stop-color="#0f172a" stop-opacity="0.96" />' +
      '</linearGradient>' +
      '<linearGradient id="windscreen-glow" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#38bdf8" stop-opacity="0.22" />' +
      '<stop offset="100%" stop-color="#38bdf8" stop-opacity="0.02" />' +
      '</linearGradient>' +
      '</defs>',
  );

  // Top orientation headers above the bus nose (never collides with cockpit).
  parts.push(
    `<text x="${leftCenterX}" y="14" text-anchor="middle" font-size="8.5" font-weight="600" ` +
      `letter-spacing="0.08em" fill="${leftHighlight ? '#7dd3fc' : '#94a3b8'}" opacity="0.9">LEFT</text>`,
    `<text x="${bodyX + bodyW / 2}" y="14" text-anchor="middle" font-size="8" font-weight="600" ` +
      `letter-spacing="0.08em" fill="#94a3b8" opacity="0.65">▲ FRONT</text>`,
    `<text x="${rightCenterX}" y="14" text-anchor="middle" font-size="8.5" font-weight="600" ` +
      `letter-spacing="0.08em" fill="${rightHighlight ? '#fcd34d' : '#94a3b8'}" opacity="0.9">RIGHT</text>`,
  );

  // Side mirrors.
  parts.push(
    `<rect x="${bodyX - 7}" y="${bodyY + 18}" width="7" height="14" rx="3" ` +
      `fill="#1e293b" stroke="rgba(148,163,184,0.35)" stroke-width="1"/>`,
    `<rect x="${bodyX + bodyW}" y="${bodyY + 18}" width="7" height="14" rx="3" ` +
      `fill="#1e293b" stroke="rgba(148,163,184,0.35)" stroke-width="1"/>`,
  );

  // Sun-exposure aura along outer walls when sun hits that side significantly.
  if (leftHighlight) {
    const opacity = (0.18 + Math.min(0.45, leftSun * 0.55)).toFixed(2);
    parts.push(
      `<rect x="${bodyX - 8}" y="${seatsStartY}" width="6" height="${rowsH}" rx="3" ` +
        `fill="#38bdf8" opacity="${opacity}"><title>Sun hits left windows ${pct(leftSun)} of the trip</title></rect>`,
    );
  }
  if (rightHighlight) {
    const opacity = (0.18 + Math.min(0.45, rightSun * 0.55)).toFixed(2);
    parts.push(
      `<rect x="${bodyX + bodyW + 2}" y="${seatsStartY}" width="6" height="${rowsH}" rx="3" ` +
        `fill="#fbbf24" opacity="${opacity}"><title>Sun hits right windows ${pct(rightSun)} of the trip</title></rect>`,
    );
  }

  // Coach body shell.
  parts.push(
    `<rect x="${bodyX}" y="${bodyY}" width="${bodyW}" height="${bodyH}" rx="22" ` +
      `fill="url(#cabin-shell)" stroke="rgba(148,163,184,0.32)" stroke-width="1.25"/>`,
  );

  // Curved front windscreen band.
  parts.push(
    `<path d="M ${bodyX + 16} ${bodyY + 16} Q ${bodyX + bodyW / 2} ${bodyY + 3} ${bodyX + bodyW - 16} ${bodyY + 16} ` +
      `L ${bodyX + bodyW - 20} ${bodyY + 23} Q ${bodyX + bodyW / 2} ${bodyY + 11} ${bodyX + 20} ${bodyY + 23} Z" ` +
      `fill="url(#windscreen-glow)" stroke="rgba(125,211,252,0.28)" stroke-width="0.8"/>`,
  );

  // Window glazing strips along passenger cabin walls.
  parts.push(
    `<rect x="${bodyX + 4}" y="${seatsStartY}" width="4" height="${rowsH}" rx="2" ` +
      `fill="${leftHighlight ? '#38bdf8' : '#334155'}" opacity="${leftHighlight ? '0.85' : '0.55'}"/>`,
    `<rect x="${bodyX + bodyW - 8}" y="${seatsStartY}" width="4" height="${rowsH}" rx="2" ` +
      `fill="${rightHighlight ? '#fbbf24' : '#334155'}" opacity="${rightHighlight ? '0.85' : '0.55'}"/>`,
  );

  // Aisle carpet runner.
  parts.push(
    `<rect x="${aisleCenterX - 9}" y="${seatsStartY - 2}" width="18" height="${rowsH + 4}" rx="6" ` +
      `fill="rgba(15,23,42,0.65)" stroke="rgba(51,65,85,0.45)" stroke-width="0.75"/>`,
  );

  // Front-left passenger boarding door step indicator.
  const doorX = bodyX + WALL_PAD;
  const doorY = bodyY + 28;
  parts.push(
    `<g opacity="0.65"><title>Passenger entry door — front-left</title>` +
      `<rect x="${doorX}" y="${doorY}" width="24" height="22" rx="4" ` +
      `fill="rgba(15,23,42,0.6)" stroke="rgba(148,163,184,0.25)" stroke-dasharray="2 2" stroke-width="1"/>` +
      `<text x="${doorX + 12}" y="${doorY + 13.5}" text-anchor="middle" font-size="6" font-weight="600" fill="#94a3b8">DOOR</text></g>`,
  );

  // Driver seat (front-right in Bangladesh right-hand-drive coaches).
  const driverX = seatX('right', layout.rightColumns - 1);
  const driverY = bodyY + 24;
  const driverH = 28;
  const wheelCx = driverX + SEAT_W / 2;
  const wheelCy = driverY + 9;
  parts.push(
    `<g><title>Driver seat — front-right of the bus</title>` +
      `<rect x="${driverX}" y="${driverY}" width="${SEAT_W}" height="${driverH}" rx="6" ` +
      `fill="rgba(30,41,59,0.9)" stroke="rgba(148,163,184,0.38)" stroke-width="1" data-driver="true"/>` +
      `<circle cx="${wheelCx}" cy="${wheelCy}" r="4.2" fill="none" stroke="#94a3b8" stroke-width="1.2"/>` +
      `<line x1="${wheelCx - 3.5}" y1="${wheelCy}" x2="${wheelCx + 3.5}" y2="${wheelCy}" stroke="#94a3b8" stroke-width="1"/>` +
      `<line x1="${wheelCx}" y1="${wheelCy}" x2="${wheelCx}" y2="${wheelCy + 3.5}" stroke="#94a3b8" stroke-width="1"/>` +
      `<text x="${driverX + SEAT_W / 2}" y="${driverY + driverH - 5}" text-anchor="middle" ` +
      `font-size="6.2" font-weight="600" letter-spacing="0.06em" fill="#cbd5e1" opacity="0.8">DRIVER</text></g>`,
  );

  // Cockpit bulkhead divider.
  parts.push(
    `<line x1="${bodyX + 12}" y1="${seatsStartY - 6}" x2="${bodyX + bodyW - 12}" y2="${seatsStartY - 6}" ` +
      `stroke="rgba(148,163,184,0.18)" stroke-width="1" stroke-dasharray="3 3"/>`,
  );

  // Passenger rows.
  for (let row = 1; row <= layout.rows; row++) {
    const y = seatsStartY + (row - 1) * (SEAT_H + SEAT_GAP_Y);
    const ride = rowRideComfort(row, layout.rows);
    const smoothRow = ride >= 0.85;

    // Row number centered in the aisle.
    parts.push(
      `<text x="${aisleCenterX}" y="${y + SEAT_H / 2 + 3.5}" text-anchor="middle" ` +
        `font-size="9" font-weight="${smoothRow ? '700' : '500'}" ` +
        `fill="${smoothRow ? '#6ee7b7' : '#94a3b8'}" opacity="${smoothRow ? '0.9' : '0.55'}">${row}</text>`,
    );

    for (const side of ['left', 'right'] as const) {
      const rowSeats = layout.seats
        .filter((s) => s.row === row && s.side === side)
        .sort((a, b) => a.indexInRow - b.indexInRow);

      rowSeats.forEach((seat, i) => {
        const seatScore = byId.get(seat.id);
        const score = seatScore?.score ?? 0;
        const sunFrac = seatScore?.sunFraction ?? 0;
        const x = seatX(side, i);
        const isSelected = selectedSeatId === seat.id;
        const isTop = topIds.has(seat.id) && score > 0.72;
        const strokeColor = isSelected
          ? '#f8fafc'
          : isTop
            ? 'rgba(167,243,208,0.85)'
            : 'rgba(2,6,23,0.45)';
        const strokeWidth = isSelected ? 2.2 : isTop ? 1.4 : 1;
        const ariaLabel =
          `Seat ${seat.id}, ${seat.kind} seat, ${side} side, ` +
          `${pct(score)} comfort, ${pct(sunFrac)} of trip in sun`;

        parts.push(
          `<g class="seat-node cursor-pointer focus:outline-none" tabindex="0" role="button" ` +
            `data-seat-trigger="${seat.id}" aria-label="${escapeHtml(ariaLabel)}" ` +
            `aria-pressed="${isSelected ? 'true' : 'false'}">` +
            `<title>${seat.id} — ${seat.kind} seat, ${side} side · ` +
            `${pct(score)} comfort (${scoreLabel(score)}), ${pct(sunFrac)} sun</title>` +
            `<rect x="${x}" y="${y}" width="${SEAT_W}" height="${SEAT_H}" rx="7" ` +
            `fill="${scoreColor(score)}" stroke="${strokeColor}" stroke-width="${strokeWidth}" ` +
            `data-seat="${seat.id}"/>` +
            // Forward-facing backrest cushion at bottom of seat tile.
            `<rect x="${x + 5}" y="${y + SEAT_H - 9}" width="${SEAT_W - 10}" height="5" rx="2.5" ` +
            `fill="rgba(2,6,23,0.32)" pointer-events="none"/>` +
            // Subtle top pick pip.
            (isTop
              ? `<circle cx="${x + SEAT_W - 6}" cy="${y + 6}" r="2.3" fill="#ecfdf5" opacity="0.9" pointer-events="none"/>`
              : '') +
            `<text x="${x + SEAT_W / 2}" y="${y + SEAT_H / 2 + 1}" text-anchor="middle" ` +
            `font-size="11" font-weight="700" fill="#ffffff" ` +
            `stroke="rgba(2,6,23,0.6)" stroke-width="2.4" paint-order="stroke" pointer-events="none">${seat.id}</text>` +
            `</g>`,
        );
      });
    }
  }

  // Rear marker below the bus shell.
  parts.push(
    `<text x="${bodyX + bodyW / 2}" y="${bodyY + bodyH + 13}" text-anchor="middle" ` +
      `font-size="8" font-weight="600" letter-spacing="0.08em" fill="#94a3b8" opacity="0.55">▼ BACK</text>`,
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
        ? 'bg-amber-400/85 hover:bg-amber-300'
        : seg.side === 'left'
          ? 'bg-sky-400/85 hover:bg-sky-300'
          : 'bg-slate-600/70 hover:bg-slate-500/80';

    const range = `${hhmm(seg.start)}–${hhmm(seg.end)}`;
    return {
      label: `${Math.round(minutes)}m`,
      tone,
      flex: minutes / total,
      title: `${range} · ${seg.side === 'none' ? 'no side sun' : `sun on ${seg.side}`} (${Math.round(minutes)} min)`,
    };
  });

  return views
    .map(
      (v) =>
        `<div class="h-full ${v.tone} border-r border-slate-950/50 transition-colors last:border-r-0" ` +
        `style="flex:${v.flex.toFixed(4)}" title="${escapeHtml(v.title)}"></div>`,
    )
    .join('');
}
