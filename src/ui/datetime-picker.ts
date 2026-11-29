import { DROPDOWN_OPEN_EVENT, escapeHtml, positionDropdownPanel } from './dropdown.js';
import { defaultDhakaDepartureInput, toDhakaLocalInput } from './format.js';

/**
 * Custom Bangladesh (UTC+6) date & time picker component.
 *
 * Replaces the native <input type="datetime-local"> popup with an accessible
 * calendar + time selector while keeping the hidden <input> synced as the
 * DOM source of truth for change events and tests.
 */

export interface DateTimePickerController {
  sync: () => void;
}

interface ParsedLocalDateTime {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  hour: number; // 0..23
  minute: number; // 0..59
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const pad2 = (n: number): string => String(n).padStart(2, '0');

function parseLocalValue(value: string): ParsedLocalDateTime {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value.trim());
  if (match) {
    const year = Number(match[1]);
    const month = Math.min(12, Math.max(1, Number(match[2])));
    const day = Math.min(31, Math.max(1, Number(match[3])));
    const hour = Math.min(23, Math.max(0, Number(match[4])));
    const minute = Math.min(59, Math.max(0, Number(match[5])));
    return { year, month, day, hour, minute };
  }
  return parseLocalValue(defaultDhakaDepartureInput());
}

function formatLocalValue(dt: ParsedLocalDateTime): string {
  return `${dt.year}-${pad2(dt.month)}-${pad2(dt.day)}T${pad2(dt.hour)}:${pad2(dt.minute)}`;
}

function formatDisplay(dt: ParsedLocalDateTime): string {
  const weekdayIdx = new Date(Date.UTC(dt.year, dt.month - 1, dt.day)).getUTCDay();
  const weekday = WEEKDAYS[weekdayIdx] ?? '';
  const month = SHORT_MONTHS[dt.month - 1] ?? '';
  const period = dt.hour >= 12 ? 'PM' : 'AM';
  const hour12 = dt.hour % 12 || 12;
  return `${weekday}, ${dt.day} ${month} ${dt.year} · ${pad2(hour12)}:${pad2(dt.minute)} ${period}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function initDateTimePicker(
  input: HTMLInputElement,
  trigger: HTMLButtonElement,
  popover: HTMLDivElement,
): DateTimePickerController {
  let open = false;
  let viewYear = 2026;
  let viewMonth = 1;
  let lastInternalClick: Event | null = null;

  const labelSpan = trigger.querySelector<HTMLElement>('[data-dt-label]');
  const chevronEl = trigger.querySelector<SVGElement>('[data-dropdown-chevron]');

  const currentParts = (): ParsedLocalDateTime => parseLocalValue(input.value);

  const syncTrigger = (): void => {
    const parts = currentParts();
    if (labelSpan) {
      labelSpan.textContent = formatDisplay(parts);
    } else {
      trigger.textContent = formatDisplay(parts);
    }
  };

  const commit = (next: ParsedLocalDateTime, emit = true): void => {
    const prev = currentParts();
    const formatted = formatLocalValue(next);
    const changed = input.value !== formatted;
    input.value = formatted;
    if (prev.year !== next.year || prev.month !== next.month || prev.day !== next.day) {
      viewYear = next.year;
      viewMonth = next.month;
    }
    syncTrigger();
    if (open) renderPopover();
    if (emit && changed) {
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  };

  const ensurePopoverShell = (): void => {
    if (popover.querySelector('[data-cal-days]')) return;

    popover.innerHTML = `
      <div class="space-y-3 p-3">
        <div class="flex items-center justify-between gap-2">
          <button type="button" data-cal-nav="prev" aria-label="Previous month"
            class="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-slate-800 bg-slate-950 text-slate-300 transition-colors hover:border-slate-700 hover:text-white">
            <svg class="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fill-rule="evenodd" d="M11.78 5.22a.75.75 0 0 1 0 1.06L8.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06l-4.25-4.25a.75.75 0 0 1 0-1.06l4.25-4.25a.75.75 0 0 1 1.06 0Z" clip-rule="evenodd" />
            </svg>
          </button>
          <div class="flex items-center gap-2">
            <span data-cal-month-label class="text-xs font-semibold text-slate-100"></span>
            <button type="button" data-cal-today="true"
              class="cursor-pointer rounded-md bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-medium text-sky-300 hover:bg-slate-700">
              Today
            </button>
          </div>
          <button type="button" data-cal-nav="next" aria-label="Next month"
            class="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-slate-800 bg-slate-950 text-slate-300 transition-colors hover:border-slate-700 hover:text-white">
            <svg class="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fill-rule="evenodd" d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" />
            </svg>
          </button>
        </div>

        <div class="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-slate-500">
          ${WEEKDAYS_SHORT.map((w) => `<span>${w}</span>`).join('')}
        </div>
        <div data-cal-days class="grid grid-cols-7 gap-1"></div>

        <div class="border-t border-slate-800 pt-3">
          <div class="mb-2 flex items-center justify-between text-[11px] text-slate-400">
            <span class="font-medium text-slate-300">Time (Bangladesh · UTC+6)</span>
            <button type="button" data-dt-now="true"
              class="cursor-pointer rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300 ring-1 ring-emerald-500/30 hover:bg-emerald-500/25">
              Now
            </button>
          </div>

          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1">
              <button type="button" data-time-step="hour:-1" aria-label="Decrease hour"
                class="flex h-7 w-6 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white">−</button>
              <span data-dt-hour class="w-6 text-center text-sm font-semibold tabular-nums text-white"></span>
              <button type="button" data-time-step="hour:1" aria-label="Increase hour"
                class="flex h-7 w-6 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white">+</button>
            </div>

            <span class="text-sm font-bold text-slate-500">:</span>

            <div class="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1">
              <button type="button" data-time-step="minute:-5" aria-label="Decrease minutes by 5"
                class="flex h-7 w-6 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white">−</button>
              <span data-dt-minute class="w-6 text-center text-sm font-semibold tabular-nums text-white"></span>
              <button type="button" data-time-step="minute:5" aria-label="Increase minutes by 5"
                class="flex h-7 w-6 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white">+</button>
            </div>

            <div class="grid grid-cols-2 rounded-lg border border-slate-800 bg-slate-950 p-0.5 text-[11px] font-semibold" role="group" aria-label="AM or PM">
              <button type="button" data-dt-period="AM" aria-pressed="false"
                class="cursor-pointer rounded-md px-2 py-1.5 transition-colors text-slate-400 hover:text-white">AM</button>
              <button type="button" data-dt-period="PM" aria-pressed="false"
                class="cursor-pointer rounded-md px-2 py-1.5 transition-colors text-slate-400 hover:text-white">PM</button>
            </div>
          </div>

          <div class="mt-2.5 flex items-center justify-between gap-1.5">
            <div class="flex flex-wrap gap-1">
              ${[
                { label: '07:00', h: 7, m: 0 },
                { label: '12:00', h: 12, m: 0 },
                { label: '15:00', h: 15, m: 0 },
                { label: '22:00', h: 22, m: 0 },
              ]
                .map(
                  (p) =>
                    `<button type="button" data-dt-preset="${p.h}:${p.m}" ` +
                    `class="cursor-pointer rounded-md border border-slate-800 bg-slate-950 px-2 py-1 text-[10px] font-medium tabular-nums text-slate-300 transition-colors hover:border-slate-700 hover:bg-slate-800 hover:text-white">${p.label}</button>`,
                )
                .join('')}
            </div>
            <button type="button" data-dt-done="true"
              class="cursor-pointer rounded-md bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-100 hover:bg-slate-700">
              Done
            </button>
          </div>
        </div>
      </div>
    `;
  };

  const renderPopover = (): void => {
    ensurePopoverShell();

    const sel = currentParts();
    const today = parseLocalValue(toDhakaLocalInput(new Date()));
    const todayIso = `${today.year}-${pad2(today.month)}-${pad2(today.day)}`;
    const selIso = `${sel.year}-${pad2(sel.month)}-${pad2(sel.day)}`;

    const firstWeekday = new Date(Date.UTC(viewYear, viewMonth - 1, 1)).getUTCDay();
    const totalDays = daysInMonth(viewYear, viewMonth);
    const monthLabel = `${MONTH_NAMES[viewMonth - 1]} ${viewYear}`;

    const dayCells: string[] = [];
    for (let i = 0; i < firstWeekday; i++) {
      dayCells.push('<span aria-hidden="true"></span>');
    }
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${viewYear}-${pad2(viewMonth)}-${pad2(d)}`;
      const isSelected = iso === selIso;
      const isToday = iso === todayIso;
      const cls = isSelected
        ? 'bg-sky-500 font-semibold text-slate-950 shadow-sm'
        : isToday
          ? 'text-sky-300 ring-1 ring-sky-400/60 hover:bg-slate-800'
          : 'text-slate-200 hover:bg-slate-800';

      dayCells.push(
        `<button type="button" data-cal-day="${d}" aria-label="${escapeHtml(iso)}" ` +
          `aria-pressed="${isSelected ? 'true' : 'false'}" ` +
          `class="flex h-8 w-full cursor-pointer items-center justify-center rounded-lg text-xs transition-colors ${cls}">${d}</button>`,
      );
    }

    const monthLabelEl = popover.querySelector<HTMLElement>('[data-cal-month-label]');
    if (monthLabelEl) monthLabelEl.textContent = monthLabel;

    const daysEl = popover.querySelector<HTMLElement>('[data-cal-days]');
    if (daysEl) {
      const focusedDay =
        document.activeElement instanceof HTMLElement
          ? document.activeElement.closest<HTMLElement>('[data-cal-day]')?.getAttribute('data-cal-day')
          : null;
      daysEl.innerHTML = dayCells.join('');
      if (focusedDay) {
        daysEl.querySelector<HTMLButtonElement>(`[data-cal-day="${focusedDay}"]`)?.focus();
      }
    }

    const hour12 = sel.hour % 12 || 12;
    const isPm = sel.hour >= 12;

    const hourEl = popover.querySelector<HTMLElement>('[data-dt-hour]');
    if (hourEl) hourEl.textContent = pad2(hour12);

    const minuteEl = popover.querySelector<HTMLElement>('[data-dt-minute]');
    if (minuteEl) minuteEl.textContent = pad2(sel.minute);

    const amBtn = popover.querySelector<HTMLButtonElement>('[data-dt-period="AM"]');
    const pmBtn = popover.querySelector<HTMLButtonElement>('[data-dt-period="PM"]');
    const activePeriodCls = ['bg-sky-500', 'text-slate-950'];
    const inactivePeriodCls = ['text-slate-400', 'hover:text-white'];

    if (amBtn) {
      amBtn.setAttribute('aria-pressed', String(!isPm));
      amBtn.classList.remove(...(!isPm ? inactivePeriodCls : activePeriodCls));
      amBtn.classList.add(...(!isPm ? activePeriodCls : inactivePeriodCls));
    }
    if (pmBtn) {
      pmBtn.setAttribute('aria-pressed', String(isPm));
      pmBtn.classList.remove(...(isPm ? inactivePeriodCls : activePeriodCls));
      pmBtn.classList.add(...(isPm ? activePeriodCls : inactivePeriodCls));
    }
  };

  const openPopover = (): void => {
    if (open) return;
    document.dispatchEvent(new CustomEvent(DROPDOWN_OPEN_EVENT, { detail: { source: trigger } }));
    const parts = currentParts();
    viewYear = parts.year;
    viewMonth = parts.month;
    open = true;
    positionDropdownPanel(trigger, popover, 330);
    popover.classList.remove('hidden');
    trigger.setAttribute('aria-expanded', 'true');
    chevronEl?.classList.add('rotate-180');
    renderPopover();
  };

  const closePopover = (): void => {
    if (!open) return;
    open = false;
    popover.classList.add('hidden');
    trigger.setAttribute('aria-expanded', 'false');
    chevronEl?.classList.remove('rotate-180');
  };

  trigger.addEventListener('click', () => {
    if (open) {
      closePopover();
    } else {
      openPopover();
    }
  });

  trigger.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!open) openPopover();
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      closePopover();
    }
  });

  popover.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closePopover();
      trigger.focus();
    }
  });

  popover.addEventListener('click', (event) => {
    lastInternalClick = event;
    const target = event.target as HTMLElement;

    const nav = target.closest('[data-cal-nav]')?.getAttribute('data-cal-nav');
    if (nav === 'prev') {
      viewMonth--;
      if (viewMonth < 1) {
        viewMonth = 12;
        viewYear--;
      }
      renderPopover();
      return;
    }
    if (nav === 'next') {
      viewMonth++;
      if (viewMonth > 12) {
        viewMonth = 1;
        viewYear++;
      }
      renderPopover();
      return;
    }

    if (target.closest('[data-cal-today]')) {
      const now = parseLocalValue(toDhakaLocalInput(new Date()));
      const cur = currentParts();
      commit({ ...cur, year: now.year, month: now.month, day: now.day });
      return;
    }

    const dayStr = target.closest('[data-cal-day]')?.getAttribute('data-cal-day');
    if (dayStr) {
      const cur = currentParts();
      commit({ ...cur, year: viewYear, month: viewMonth, day: Number(dayStr) });
      return;
    }

    if (target.closest('[data-dt-now]')) {
      commit(parseLocalValue(toDhakaLocalInput(new Date())));
      return;
    }

    const stepStr = target.closest('[data-time-step]')?.getAttribute('data-time-step');
    if (stepStr) {
      const [unit, deltaRaw] = stepStr.split(':');
      const delta = Number(deltaRaw);
      const cur = currentParts();
      if (unit === 'hour') {
        commit({ ...cur, hour: (cur.hour + delta + 24) % 24 });
      } else if (unit === 'minute') {
        const nextMinute = (cur.minute + delta + 60) % 60;
        commit({ ...cur, minute: nextMinute });
      }
      return;
    }

    const period = target.closest('[data-dt-period]')?.getAttribute('data-dt-period');
    if (period === 'AM' || period === 'PM') {
      const cur = currentParts();
      const isPm = cur.hour >= 12;
      if (period === 'AM' && isPm) {
        commit({ ...cur, hour: cur.hour - 12 });
      } else if (period === 'PM' && !isPm) {
        commit({ ...cur, hour: cur.hour + 12 });
      }
      return;
    }

    const preset = target.closest('[data-dt-preset]')?.getAttribute('data-dt-preset');
    if (preset) {
      const [h, m] = preset.split(':').map(Number);
      const cur = currentParts();
      commit({ ...cur, hour: h ?? cur.hour, minute: m ?? cur.minute });
      return;
    }

    if (target.closest('[data-dt-done]')) {
      closePopover();
      trigger.focus();
    }
  });

  document.addEventListener('click', (event) => {
    if (event === lastInternalClick) {
      lastInternalClick = null;
      return;
    }
    if (
      open &&
      event.target instanceof Node &&
      !trigger.contains(event.target) &&
      !popover.contains(event.target)
    ) {
      closePopover();
    }
  });

  document.addEventListener(DROPDOWN_OPEN_EVENT, (event) => {
    const detail = (event as CustomEvent<{ source: HTMLElement }>).detail;
    if (detail?.source !== trigger) {
      closePopover();
    }
  });

  input.addEventListener('change', () => {
    syncTrigger();
    if (open) renderPopover();
  });

  syncTrigger();

  return {
    sync: () => {
      syncTrigger();
      if (open) renderPopover();
    },
  };
}
