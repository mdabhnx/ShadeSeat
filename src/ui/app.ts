import { analyseTrip } from '../domain/comfort.js';
import type { SeatScore, TripAnalysis } from '../domain/comfort.js';
import { getLayout } from '../domain/layout.js';
import { sampleTrip } from '../domain/trip.js';
import type { BusLayout } from '../domain/types.js';
import { escapeHtml } from './dropdown.js';
import { hhmm, parseDhakaLocal, pct, scoreColor, scoreLabel } from './format.js';
import { renderSeatMap, renderTimeline } from './seatmap.js';
import { el, formatDuration, initTripControls } from './trip-controls.js';
import { buildTripSearchParams, resolveInitialTripParams } from './trip-params.js';

const detailsEl = el<HTMLDetailsElement>('trip-options-details');
const summaryRouteEl = el<HTMLElement>('summary-route');
const summaryMetaEl = el<HTMLElement>('summary-meta');
const tripHeadingEl = document.getElementById('trip-heading');

const errorBox = el<HTMLDivElement>('error');
const resultBox = el<HTMLDivElement>('result');
const verdictEl = el<HTMLParagraphElement>('verdict');
const metaEl = el<HTMLDivElement>('meta');
const statsEl = el<HTMLDivElement>('stats');
const timelineEl = el<HTMLDivElement>('timeline');
const timelineLabelsEl = el<HTMLDivElement>('timeline-labels');
const timelineDurationEl = el<HTMLSpanElement>('timeline-duration');
const seatmapEl = el<HTMLDivElement>('seatmap');
const seatDetailEl = el<HTMLDivElement>('seat-detail');
const bestEl = el<HTMLDivElement>('best');
const notesEl = el<HTMLUListElement>('notes');

let currentAnalysis: TripAnalysis | null = null;
let selectedSeatId: string | null = null;
let updateSeq = 0;

function showError(message: string): void {
  errorBox.textContent = message;
  errorBox.classList.remove('hidden');
  resultBox.classList.add('hidden');
  detailsEl.open = true;
}

function clearError(): void {
  errorBox.classList.add('hidden');
  resultBox.classList.remove('hidden');
}

function statRow(label: string, value: number, tone: string): string {
  return `
    <div>
      <div class="mb-1.5 flex items-baseline justify-between gap-2 text-xs text-slate-400">
        <span>${label}</span><span class="font-medium tabular-nums text-slate-100">${pct(value)}</span>
      </div>
      <div class="h-1.5 overflow-hidden rounded-full bg-slate-800">
        <div class="h-full rounded-full ${tone}" style="width:${(value * 100).toFixed(1)}%"></div>
      </div>
    </div>`;
}

function renderSeatDetail(seatScore: SeatScore, isTopPick: boolean): string {
  const { seat } = seatScore;
  const sideLabel = seat.side === 'left' ? 'Left side' : 'Right side';
  const kindLabel = seat.kind.charAt(0).toUpperCase() + seat.kind.slice(1);
  const color = scoreColor(seatScore.score);
  const shadePct = Math.max(0, Math.min(100, Math.round((1 - seatScore.sunFraction) * 100)));
  const ridePct = Math.max(0, Math.min(100, Math.round(seatScore.rowComfort * 100)));

  return `
    <div class="flex items-start justify-between gap-2">
      <div class="flex items-center gap-2.5">
        <span
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white ring-1 ring-white/15"
          style="background:${color}"
        >${escapeHtml(seat.id)}</span>
        <div>
          <div class="flex items-center gap-1.5">
            <span class="text-sm font-semibold text-white">Row ${seat.row}</span>
            ${
              isTopPick
                ? '<span class="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300 ring-1 ring-emerald-500/30">Top pick</span>'
                : ''
            }
          </div>
          <p class="text-[11px] text-slate-400">${sideLabel} · ${kindLabel} seat</p>
        </div>
      </div>
      <div class="text-right">
        <div class="text-sm font-semibold tabular-nums text-slate-100">${pct(seatScore.score)}</div>
        <div class="text-[10px] text-slate-400">${escapeHtml(scoreLabel(seatScore.score))}</div>
      </div>
    </div>

    <div class="space-y-2 rounded-lg border border-slate-800/80 bg-slate-900/60 p-2.5">
      <div>
        <div class="mb-1 flex justify-between text-[11px] text-slate-400">
          <span>Shade along trip</span>
          <span class="tabular-nums text-slate-200">${shadePct}% shaded</span>
        </div>
        <div class="h-1.5 overflow-hidden rounded-full bg-slate-800">
          <div class="h-full rounded-full bg-emerald-400" style="width:${shadePct}%"></div>
        </div>
      </div>
      <div>
        <div class="mb-1 flex justify-between text-[11px] text-slate-400">
          <span>Ride smoothness</span>
          <span class="tabular-nums text-slate-200">${ridePct}%</span>
        </div>
        <div class="h-1.5 overflow-hidden rounded-full bg-slate-800">
          <div class="h-full rounded-full bg-sky-400" style="width:${ridePct}%"></div>
        </div>
      </div>
    </div>

    <ul class="space-y-1 text-[11px] leading-relaxed text-slate-300">
      ${seatScore.reasons.map((r) => `<li class="flex gap-1.5"><span class="text-slate-500">•</span><span>${escapeHtml(r)}</span></li>`).join('')}
    </ul>
    <p class="text-[10px] text-slate-500">Hover or tap any seat in the cabin to inspect.</p>
  `;
}

function selectSeat(seatId: string): void {
  if (!currentAnalysis) return;
  const seatScore = currentAnalysis.seats.find((s) => s.seat.id === seatId);
  if (!seatScore) return;

  selectedSeatId = seatId;
  const topSeatId = currentAnalysis.seats[0]?.seat.id;
  seatDetailEl.innerHTML = renderSeatDetail(seatScore, seatId === topSeatId);

  const topIds = new Set(currentAnalysis.seats.slice(0, 4).map((s) => s.seat.id));
  const scoresById = new Map(currentAnalysis.seats.map((s) => [s.seat.id, s.score]));

  seatmapEl.querySelectorAll<SVGGElement>('[data-seat-trigger]').forEach((group) => {
    const id = group.getAttribute('data-seat-trigger');
    const isSel = id === seatId;
    group.setAttribute('aria-pressed', isSel ? 'true' : 'false');
    const rect = group.querySelector<SVGRectElement>('rect[data-seat]');
    if (!rect || !id) return;
    const score = scoresById.get(id) ?? 0;
    const isTop = topIds.has(id) && score > 0.72;
    rect.setAttribute(
      'stroke',
      isSel ? '#f8fafc' : isTop ? 'rgba(167,243,208,0.85)' : 'rgba(2,6,23,0.45)',
    );
    rect.setAttribute('stroke-width', isSel ? '2.2' : isTop ? '1.4' : '1');
  });

  bestEl.querySelectorAll<HTMLButtonElement>('[data-best-seat]').forEach((btn) => {
    const isSel = btn.getAttribute('data-best-seat') === seatId;
    btn.classList.toggle('ring-2', isSel);
    btn.classList.toggle('ring-emerald-300', isSel);
    btn.classList.toggle('bg-emerald-500/20', isSel);
  });
}

function render(analysis: TripAnalysis, layout: BusLayout, approximate: boolean): void {
  clearError();
  currentAnalysis = analysis;

  verdictEl.textContent = analysis.verdict;
  verdictEl.className =
    analysis.bestSide === 'either'
      ? 'text-xl font-semibold leading-snug text-slate-100'
      : 'text-xl font-semibold leading-snug text-emerald-300';

  metaEl.textContent =
    `${hhmm(analysis.departure)} – ${hhmm(analysis.arrival)}  ·  ` +
    `${analysis.totalKm.toFixed(0)} km  ·  ${layout.name}`;

  statsEl.innerHTML = [
    statRow('Left side in sun', analysis.leftSunFraction, 'bg-sky-400'),
    statRow('Right side in sun', analysis.rightSunFraction, 'bg-amber-400'),
    statRow('Journey in daylight', analysis.daylightFraction, 'bg-emerald-400/80'),
  ].join('');

  timelineEl.innerHTML = renderTimeline(analysis);
  timelineDurationEl.textContent = formatDuration(analysis.durationMin);
  timelineLabelsEl.innerHTML =
    `<span>Departs ${hhmm(analysis.departure)}</span>` +
    `<span>Arrives ${hhmm(analysis.arrival)}</span>`;

  const topSeat = analysis.seats[0];
  const initialSeatId =
    selectedSeatId && analysis.seats.some((s) => s.seat.id === selectedSeatId)
      ? selectedSeatId
      : topSeat?.seat.id ?? null;

  seatmapEl.innerHTML = renderSeatMap(analysis, layout, initialSeatId ?? undefined);

  const best = analysis.seats.slice(0, 6);
  bestEl.innerHTML = best
    .map(
      (s) =>
        `<button type="button" data-best-seat="${escapeHtml(s.seat.id)}" ` +
        `class="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-emerald-500/10 ` +
        `px-2.5 py-1 text-xs text-emerald-200 ring-1 ring-emerald-500/25 transition-colors hover:bg-emerald-500/20">` +
        `<b class="font-semibold">${escapeHtml(s.seat.id)}</b>` +
        `<span class="text-emerald-400/80">${escapeHtml(s.seat.kind)}</span></button>`,
    )
    .join('');

  if (initialSeatId) {
    selectSeat(initialSeatId);
  }

  const notes = approximate
    ? [
        'Uses estimated highway distance and direct bearing between these two districts.',
        ...analysis.notes,
      ]
    : analysis.notes;

  notesEl.innerHTML = notes.map((n) => `<li>${escapeHtml(n)}</li>`).join('');
}

const initialParams = resolveInitialTripParams(window.location.search);

const controls = initTripControls(initialParams, (source) => {
  if (source === 'corridor' || source === 'layout') {
    selectedSeatId = null;
  }
  syncSummaryAndUrl();
  void update();
});

function syncSummaryAndUrl(): void {
  const { routeText, corridorText, whenText, layoutText } = controls.getDisplaySummary();
  summaryRouteEl.textContent = routeText;
  summaryMetaEl.textContent = `${corridorText} · ${whenText} · ${layoutText}`;
  if (tripHeadingEl) {
    tripHeadingEl.textContent = routeText;
  }
  document.title = `${routeText} — Road Tracker`;

  const query = buildTripSearchParams(controls.getParams()).toString();
  const nextUrl = `${window.location.pathname}?${query}${window.location.hash}`;
  window.history.replaceState(null, '', nextUrl);
}

async function update(): Promise<void> {
  const seq = ++updateSeq;
  try {
    const resolved = await controls.validate();
    if (seq !== updateSeq) return;
    if (!resolved.ok) {
      showError(resolved.error);
      return;
    }

    const params = controls.getParams();
    const layout = getLayout(params.layout);
    const departure = parseDhakaLocal(params.when);

    const samples = sampleTrip(resolved.route, {
      departure,
      durationMin: resolved.route.typicalDurationMin,
      stepMeters: 250,
    });

    if (seq !== updateSeq) return;
    render(analyseTrip(samples, layout), layout, resolved.route.approximate);
  } catch (err) {
    if (seq !== updateSeq) return;
    showError((err as Error).message);
  }
}

seatmapEl.addEventListener('click', (event) => {
  const seatGroup = (event.target as Element).closest?.('[data-seat-trigger]');
  const seatId = seatGroup?.getAttribute('data-seat-trigger');
  if (seatId) selectSeat(seatId);
});

seatmapEl.addEventListener('mouseover', (event) => {
  const seatGroup = (event.target as Element).closest?.('[data-seat-trigger]');
  const seatId = seatGroup?.getAttribute('data-seat-trigger');
  if (seatId && seatId !== selectedSeatId) selectSeat(seatId);
});

seatmapEl.addEventListener('focusin', (event) => {
  const seatGroup = (event.target as Element).closest?.('[data-seat-trigger]');
  const seatId = seatGroup?.getAttribute('data-seat-trigger');
  if (seatId) selectSeat(seatId);
});

seatmapEl.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const seatGroup = (event.target as Element).closest?.('[data-seat-trigger]');
  const seatId = seatGroup?.getAttribute('data-seat-trigger');
  if (seatId) {
    event.preventDefault();
    selectSeat(seatId);
  }
});

bestEl.addEventListener('click', (event) => {
  const chip = (event.target as Element).closest?.('[data-best-seat]');
  const seatId = chip?.getAttribute('data-best-seat');
  if (seatId) selectSeat(seatId);
});

syncSummaryAndUrl();
void update();
