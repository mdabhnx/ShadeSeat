import { loadRoute } from '../data/browser.js';
import { CORRIDORS } from '../data/corridors.js';
import { STOPS, getStop } from '../data/stops.js';
import { LAYOUTS } from '../domain/layout.js';
import { buildDirectRoute, reverseRoute, sliceRoute, stopKm } from '../domain/route.js';
import type { Route } from '../domain/types.js';
import { initLocationSelect } from './combobox.js';
import { initDateTimePicker } from './datetime-picker.js';
import { escapeHtml, initCustomSelect } from './dropdown.js';
import { isValidLocalDateTime, ALL_DISTRICTS_ID, DEFAULT_FROM_ID, DEFAULT_TO_ID } from './trip-params.js';
import type { TripParams } from './trip-params.js';

export function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element #${id}`);
  return node as T;
}

export function stopInfo(id: string): { name: string; hint: string } {
  try {
    const s = getStop(id);
    const parts = [s.nameBn, `${s.division} Division`].filter(Boolean);
    return { name: s.name, hint: parts.join(' · ') };
  } catch {
    return { name: id, hint: '' };
  }
}

export const stopName = (id: string): string => stopInfo(id).name;

export function formatDuration(min: number): string {
  const rounded = Math.round(min);
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function findCorridor(id: string): (typeof CORRIDORS)[number] | null {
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

export type RouteResolution = { ok: true; route: Route } | { ok: false; error: string };

export async function resolveRouteSelection(
  corridorId: string,
  fromId: string,
  toId: string,
): Promise<RouteResolution> {
  const explicit = findCorridor(corridorId);

  if (explicit) {
    const base = await loadRoute(explicit.id);
    const fromKm = stopKm(base, fromId);
    const toKm = stopKm(base, toId);

    if (fromKm === null || toKm === null) {
      return { ok: false, error: 'That stop is not on this corridor.' };
    }
    if (toKm <= fromKm) {
      return {
        ok: false,
        error: `Pick a destination after ${stopName(fromId)} — the bus runs ${explicit.name}.`,
      };
    }
    return { ok: true, route: sliceRoute(base, fromKm, toKm) };
  }

  if (fromId === toId) {
    return { ok: false, error: 'Pick a destination different from your boarding stop.' };
  }

  // Check if any cached OSRM corridor links these two stops (forward or reverse).
  const matched = CORRIDORS.find((c) => c.via.includes(fromId) && c.via.includes(toId));
  if (matched) {
    const base = await loadRoute(matched.id);
    const fromKm = stopKm(base, fromId);
    const toKm = stopKm(base, toId);
    if (fromKm !== null && toKm !== null) {
      if (toKm > fromKm) return { ok: true, route: sliceRoute(base, fromKm, toKm) };
      if (fromKm > toKm) return { ok: true, route: reverseRoute(sliceRoute(base, toKm, fromKm)) };
    }
  }

  return { ok: true, route: buildDirectRoute(getStop(fromId), getStop(toId)) };
}

export interface TripControlsController {
  getParams: () => TripParams;
  getDisplaySummary: () => {
    routeText: string;
    corridorText: string;
    whenText: string;
    layoutText: string;
  };
  validate: () => Promise<RouteResolution>;
}

export function initTripControls(
  initial: TripParams,
  onChange?: (source: 'corridor' | 'from' | 'to' | 'when' | 'layout' | 'swap') => void,
): TripControlsController {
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

  const fillCorridors = (): void => {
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
    corridorSel.value = initial.corridor;
  };

  const fillLayouts = (): void => {
    layoutSel.innerHTML = Object.values(LAYOUTS)
      .map((l) => {
        const badge = `${l.seats.length} seats`;
        return (
          `<option value="${escapeHtml(l.id)}" data-badge="${escapeHtml(badge)}" ` +
          `data-hint="${escapeHtml(l.description)}">${escapeHtml(l.name)}</option>`
        );
      })
      .join('');
    layoutSel.value = initial.layout;
  };

  const fillStops = (preserveFrom?: string, preserveTo?: string): void => {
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
      fromSel.value = corridor ? corridor.via[0]! : DEFAULT_FROM_ID;
    }

    if (preserveTo && stopIds.includes(preserveTo)) {
      toSel.value = preserveTo;
    } else {
      toSel.value = corridor ? corridor.via[corridor.via.length - 1]! : DEFAULT_TO_ID;
    }
  };

  fillCorridors();
  fillLayouts();
  fillStops(initial.from, initial.to);
  whenInput.value = initial.when;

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
    onChange?.('corridor');
  });
  fromSel.addEventListener('change', () => onChange?.('from'));
  toSel.addEventListener('change', () => onChange?.('to'));
  whenInput.addEventListener('change', () => onChange?.('when'));
  layoutSel.addEventListener('change', () => onChange?.('layout'));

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
    onChange?.('swap');
  });

  const getParams = (): TripParams => ({
    corridor: corridorSel.value,
    from: fromSel.value,
    to: toSel.value,
    when: whenInput.value.trim(),
    layout: layoutSel.value,
  });

  const getDisplaySummary = () => {
    const params = getParams();
    const corridor = findCorridor(params.corridor);
    const corridorText = corridor ? corridor.name : 'All 64 districts';
    const routeText = `${stopName(params.from)} → ${stopName(params.to)}`;
    const whenText =
      whenTrigger.querySelector('[data-dt-label]')?.textContent?.trim() || params.when;
    const layoutText =
      layoutTrigger.querySelector('[data-dropdown-label]')?.textContent?.trim() || params.layout;
    return { routeText, corridorText, whenText, layoutText };
  };

  const validate = async (): Promise<RouteResolution> => {
    const params = getParams();
    if (!params.when || !isValidLocalDateTime(params.when)) {
      return { ok: false, error: 'Choose a departure date and time to calculate sun positions.' };
    }
    return resolveRouteSelection(params.corridor, params.from, params.to);
  };

  return { getParams, getDisplaySummary, validate };
}
