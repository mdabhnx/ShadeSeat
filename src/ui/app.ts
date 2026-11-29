import { loadRoute } from '../data/browser.js';
import { CORRIDORS } from '../data/corridors.js';
import { getStop } from '../data/stops.js';
import { analyseTrip } from '../domain/comfort.js';
import type { TripAnalysis } from '../domain/comfort.js';
import { LAYOUTS, getLayout } from '../domain/layout.js';
import { sliceRoute, stopKm } from '../domain/route.js';
import { sampleTrip } from '../domain/trip.js';
import type { BusLayout, Route } from '../domain/types.js';
import { hhmm, parseDhakaLocal, pct, toDhakaLocalInput } from './format.js';
import { renderSeatMap, renderTimeline } from './seatmap.js';

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element #${id}`);
  return node as T;
}

const corridorSel = el<HTMLSelectElement>('corridor');
const fromSel = el<HTMLSelectElement>('from-stop');
const toSel = el<HTMLSelectElement>('to-stop');
const whenInput = el<HTMLInputElement>('when');
const layoutSel = el<HTMLSelectElement>('layout');

const errorBox = el<HTMLDivElement>('error');
const resultBox = el<HTMLDivElement>('result');
const verdictEl = el<HTMLParagraphElement>('verdict');
const metaEl = el<HTMLDivElement>('meta');
const statsEl = el<HTMLDivElement>('stats');
const timelineEl = el<HTMLDivElement>('timeline');
const seatmapEl = el<HTMLDivElement>('seatmap');
const bestEl = el<HTMLDivElement>('best');
const notesEl = el<HTMLUListElement>('notes');

const stopName = (id: string): string => {
  try {
    return getStop(id).name;
  } catch {
    return id;
  }
};

function fillCorridors(): void {
  corridorSel.innerHTML = CORRIDORS.map(
    (c) => `<option value="${c.id}">${c.name}</option>`,
  ).join('');
}

function fillLayouts(): void {
  layoutSel.innerHTML = Object.values(LAYOUTS)
    .map((l) => `<option value="${l.id}">${l.name}</option>`)
    .join('');
}

function currentCorridor(): (typeof CORRIDORS)[number] {
  const found = CORRIDORS.find((c) => c.id === corridorSel.value);
  if (!found) throw new Error(`Unknown corridor ${corridorSel.value}`);
  return found;
}

function fillStops(): void {
  const corridor = currentCorridor();
  const options = corridor.via
    .map((id) => `<option value="${id}">${stopName(id)}</option>`)
    .join('');

  fromSel.innerHTML = options;
  toSel.innerHTML = options;

  fromSel.value = corridor.via[0]!;
  toSel.value = corridor.via[corridor.via.length - 1]!;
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
      <div class="flex justify-between text-xs text-slate-400 mb-1">
        <span>${label}</span><span class="tabular-nums text-slate-200">${pct(value)}</span>
      </div>
      <div class="h-1.5 rounded-full bg-slate-800 overflow-hidden">
        <div class="h-full ${tone}" style="width:${(value * 100).toFixed(1)}%"></div>
      </div>
    </div>`;
}

function render(analysis: TripAnalysis, layout: BusLayout): void {
  clearError();

  verdictEl.textContent = analysis.verdict;
  verdictEl.className =
    analysis.bestSide === 'either'
      ? 'text-xl font-semibold text-slate-200'
      : 'text-xl font-semibold text-emerald-300';

  metaEl.textContent =
    `${hhmm(analysis.departure)} – ${hhmm(analysis.arrival)}  ·  ` +
    `${analysis.totalKm.toFixed(0)} km  ·  ${layout.name}`;

  statsEl.innerHTML = [
    statRow('Left side in sun', analysis.leftSunFraction, 'bg-sky-400'),
    statRow('Right side in sun', analysis.rightSunFraction, 'bg-amber-400'),
    statRow('Journey in daylight', analysis.daylightFraction, 'bg-slate-500'),
  ].join('');

  timelineEl.innerHTML = renderTimeline(analysis);
  seatmapEl.innerHTML = renderSeatMap(analysis, layout);

  const best = analysis.seats.slice(0, 6);
  bestEl.innerHTML = best
    .map(
      (s) =>
        `<span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 ` +
        `px-2.5 py-1 text-xs text-emerald-200 ring-1 ring-emerald-500/25">` +
        `<b class="font-semibold">${s.seat.id}</b>` +
        `<span class="text-emerald-400/70">${s.seat.kind}</span></span>`,
    )
    .join('');

  notesEl.innerHTML = analysis.notes.map((n) => `<li>${n}</li>`).join('');
}

async function update(): Promise<void> {
  try {
    const corridor = currentCorridor();
    const base: Route = await loadRoute(corridor.id);

    const fromKm = stopKm(base, fromSel.value);
    const toKm = stopKm(base, toSel.value);

    if (fromKm === null || toKm === null) {
      showError('That stop is not on this corridor.');
      return;
    }
    if (toKm <= fromKm) {
      showError(
        `Pick a destination after ${stopName(fromSel.value)} — the bus runs ${corridor.name}.`,
      );
      return;
    }

    const route = sliceRoute(base, fromKm, toKm);
    const layout = getLayout(layoutSel.value);
    const departure = parseDhakaLocal(whenInput.value);

    const samples = sampleTrip(route, {
      departure,
      durationMin: route.typicalDurationMin,
      stepMeters: 250,
    });

    render(analyseTrip(samples, layout), layout);
  } catch (err) {
    showError((err as Error).message);
  }
}

function resetWhen(): void {
  const todayLocal = toDhakaLocalInput(new Date()).slice(0, 10);
  whenInput.value = `${todayLocal}T15:00`;
}

fillCorridors();
fillLayouts();
fillStops();
resetWhen();

corridorSel.addEventListener('change', () => {
  fillStops();
  void update();
});
fromSel.addEventListener('change', () => void update());
toSel.addEventListener('change', () => void update());
whenInput.addEventListener('change', () => void update());
layoutSel.addEventListener('change', () => void update());

void update();
