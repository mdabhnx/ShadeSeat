import { loadRoute } from '../data/browser.js';
import { CORRIDORS } from '../data/corridors.js';
import { STOPS, getStop } from '../data/stops.js';
import { analyseTrip } from '../domain/comfort.js';
import type { SeatScore, TripAnalysis } from '../domain/comfort.js';
import { LAYOUTS, getLayout } from '../domain/layout.js';
import { buildDirectRoute, reverseRoute, sliceRoute, stopKm } from '../domain/route.js';
import { sampleTrip } from '../domain/trip.js';
import type { BusLayout, Route } from '../domain/types.js';
import { initLocationSelect } from './combobox.js';
import { initDateTimePicker } from './datetime-picker.js';
import { escapeHtml, initCustomSelect } from './dropdown.js';
import { hhmm, parseDhakaLocal, pct, scoreColor, scoreLabel, toDhakaLocalInput } from './format.js';
import { renderSeatMap, renderTimeline } from './seatmap.js';

const ALL_DISTRICTS_ID = 'all-districts';

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element #${id}`);
  return node as T;
}

const corridorSel = el<HTMLSelectElement>('corridor');
const corridorTrigger = el<HTMLButtonElement>('corridor-trigger');
const corridorListbox = el<HTMLUListElement>('corridor-listbox');

const fromSel = el<HTMLSelectElement>('from-stop');
const toSel = el<HTMLSelectElement>('to-stop');
const fromInput = el<HTMLInputElement>('from-stop-input');
const toInput = el<HTMLInputElement>('to-stop-input');
const fromToggle = el<HTMLButtonElement>('from-stop-toggle');
const toToggle = el<HTMLButtonElement>('to-stop-toggle');
const fromListbox = el<HTMLUListElement>('from-stop-listbox');
const toListbox = el<HTMLUListElement>('to-stop-listbox');
const swapBtn = el<HTMLButtonElement>('swap-stops');

const whenInput = el<HTMLInputElement>('when');
const whenTrigger = el<HTMLButtonElement>('when-trigger');
const whenPopover = el<HTMLDivElement>('when-popover');

const layoutSel = el<HTMLSelectElement>('layout');
const layoutTrigger = el<HTMLButtonElement>('layout-trigger');
const layoutListbox = el<HTMLUListElement>('layout-listbox');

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

const stopInfo = (id: string): { name: string; hint: string } => {
  try {
    const s = getStop(id);
    const parts = [s.nameBn, `${s.division} Division`].filter(Boolean);
    return { name: s.name, hint: parts.join(' · ') };
  } catch {
    return { name: id, hint: '' };
  }
};

const stopName = (id: string): string => stopInfo(id).name;

function formatDuration(min: number): string {
  const rounded = Math.round(min);
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function fillCorridors(): void {
  const allOption =
    `<option value="${ALL_DISTRICTS_ID}" data-badge="64 districts" ` +
    `data-hint="Pick any origin and destination across Bangladesh">All 64 districts (Any → Any)</option>`;

  const corridorOptions = CORRIDORS.map((c) => {
    const badge = `${c.via.length} stops`;
    const hint = `~${formatDuration(c.typicalDurationMin)} · ${c.operators.slice(0, 3).join(', ')}`;
    return (
      `<option value="${escapeHtml(c.id)}" data-badge="${escapeHtml(badge)}" ` +
      `data-hint="${escapeHtml(hint)}">${escapeHtml(c.name)}</option>`
    );
  }).join('');

  corridorSel.innerHTML = allOption + corridorOptions;
  corridorSel.value = ALL_DISTRICTS_ID;
}

function fillLayouts(): void {
  layoutSel.innerHTML = Object.values(LAYOUTS)
    .map((l) => {
      const badge = `${l.seats.length} seats`;
      return (
        `<option value="${escapeHtml(l.id)}" data-badge="${escapeHtml(badge)}" ` +
        `data-hint="${escapeHtml(l.description)}">${escapeHtml(l.name)}</option>`
      );
    })
    .join('');
}

function findCorridor(id: string): (typeof CORRIDORS)[number] | null {
  return CORRIDORS.find((c) => c.id === id) ?? null;
}

function sortedAllStopIds(): string[] {
  const dhakaIds = ['dhaka-mohakhali', 'dhaka-gabtoli', 'dhaka-sayedabad'];
  const rest = STOPS.filter((s) => !dhakaIds.includes(s.id))
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((s) => s.id);
  return [...dhakaIds, ...rest];
}

function fillStops(preserveFrom?: string, preserveTo?: string): void {
  const corridor = findCorridor(corridorSel.value);
  const stopIds = corridor ? corridor.via : sortedAllStopIds();

  const options = stopIds
    .map((id) => {
      const info = stopInfo(id);
      return (
        `<option value="${escapeHtml(id)}" data-hint="${escapeHtml(info.hint)}">` +
        `${escapeHtml(info.name)}</option>`
      );
    })
    .join('');

  fromSel.innerHTML = options;
  toSel.innerHTML = options;

  if (preserveFrom && stopIds.includes(preserveFrom)) {
    fromSel.value = preserveFrom;
  } else {
    fromSel.value = corridor ? corridor.via[0]! : 'dhaka-mohakhali';
  }

  if (preserveTo && stopIds.includes(preserveTo)) {
    toSel.value = preserveTo;
  } else {
    toSel.value = corridor ? corridor.via[corridor.via.length - 1]! : 'chattogram-agrabad';
  }
}

function showError(message: string): void {
  errorBox.textContent = message;
  errorBox.classList.remove('hidden');
  resultBox.classList.add('hidden');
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

async function resolveRoute(fromId: string, toId: string): Promise<Route | null> {
  const explicit = findCorridor(corridorSel.value);

  if (explicit) {
    const base = await loadRoute(explicit.id);
    const fromKm = stopKm(base, fromId);
    const toKm = stopKm(base, toId);

    if (fromKm === null || toKm === null) {
      showError('That stop is not on this corridor.');
      return null;
    }
    if (toKm <= fromKm) {
      showError(
        `Pick a destination after ${stopName(fromId)} — the bus runs ${explicit.name}.`,
      );
      return null;
    }
    return sliceRoute(base, fromKm, toKm);
  }

  if (fromId === toId) {
    showError('Pick a destination different from your boarding stop.');
    return null;
  }

  // Check if any cached OSRM corridor links these two stops (forward or reverse).
  const matched = CORRIDORS.find((c) => c.via.includes(fromId) && c.via.includes(toId));
  if (matched) {
    const base = await loadRoute(matched.id);
    const fromKm = stopKm(base, fromId);
    const toKm = stopKm(base, toId);
    if (fromKm !== null && toKm !== null) {
      if (toKm > fromKm) return sliceRoute(base, fromKm, toKm);
      if (fromKm > toKm) return reverseRoute(sliceRoute(base, toKm, fromKm));
    }
  }

  return buildDirectRoute(getStop(fromId), getStop(toId));
}

async function update(): Promise<void> {
  const seq = ++updateSeq;
  try {
    const route = await resolveRoute(fromSel.value, toSel.value);
    if (seq !== updateSeq || !route) return;

    if (!whenInput.value.trim()) {
      showError('Choose a departure date and time to calculate sun positions.');
      return;
    }

    const layout = getLayout(layoutSel.value);
    const departure = parseDhakaLocal(whenInput.value);

    const samples = sampleTrip(route, {
      departure,
      durationMin: route.typicalDurationMin,
      stepMeters: 250,
    });

    if (seq !== updateSeq) return;
    render(analyseTrip(samples, layout), layout, route.approximate);
  } catch (err) {
    if (seq !== updateSeq) return;
    showError((err as Error).message);
  }
}

function resetWhen(): void {
  whenInput.value = toDhakaLocalInput(new Date());
}

fillCorridors();
fillLayouts();
fillStops();
resetWhen();

const corridorSelect = initCustomSelect(corridorSel, corridorTrigger, corridorListbox);
initCustomSelect(layoutSel, layoutTrigger, layoutListbox);
const fromCombo = initLocationSelect(fromSel, fromInput, fromListbox, fromToggle);
const toCombo = initLocationSelect(toSel, toInput, toListbox, toToggle);
initDateTimePicker(whenInput, whenTrigger, whenPopover);

const syncLocationInputs = (): void => {
  fromCombo.sync();
  toCombo.sync();
};

corridorSel.addEventListener('change', () => {
  fillStops();
  syncLocationInputs();
  selectedSeatId = null;
  void update();
});
fromSel.addEventListener('change', () => void update());
toSel.addEventListener('change', () => void update());
whenInput.addEventListener('change', () => void update());
layoutSel.addEventListener('change', () => {
  selectedSeatId = null;
  void update();
});

swapBtn.addEventListener('click', () => {
  const nextFrom = toSel.value;
  const nextTo = fromSel.value;
  if (corridorSel.value !== ALL_DISTRICTS_ID) {
    corridorSel.value = ALL_DISTRICTS_ID;
    corridorSelect.sync();
    fillStops(nextFrom, nextTo);
  } else {
    fromSel.value = nextFrom;
    toSel.value = nextTo;
  }
  syncLocationInputs();
  void update();
});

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

void update();
