// @vitest-environment happy-dom
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { defaultDhakaDepartureInput } from '../src/ui/format.js';

const MARKUP = `
  <h1 id="trip-heading">Trip seat recommendation</h1>
  <details id="trip-options-details">
    <summary id="trip-options-summary">
      <span id="summary-route"></span>
      <span id="summary-meta"></span>
    </summary>
    <div>
      <button id="corridor-trigger" type="button" role="combobox" aria-expanded="false">
        <span data-dropdown-label></span>
        <span data-dropdown-badge></span>
      </button>
      <ul id="corridor-listbox" role="listbox" class="hidden"></ul>
      <select id="corridor" name="corridor" class="hidden"></select>

      <select id="from-stop" name="from" class="hidden"></select>
      <input id="from-stop-input" />
      <button id="from-stop-toggle" type="button"></button>
      <ul id="from-stop-listbox" class="hidden"></ul>

      <button id="swap-stops" type="button"></button>

      <select id="to-stop" name="to" class="hidden"></select>
      <input id="to-stop-input" />
      <button id="to-stop-toggle" type="button"></button>
      <ul id="to-stop-listbox" class="hidden"></ul>

      <button id="when-trigger" type="button" aria-expanded="false">
        <span data-dt-label></span>
      </button>
      <div id="when-popover" role="dialog" class="hidden"></div>
      <input id="when" name="when" type="datetime-local" class="hidden" />

      <button id="layout-trigger" type="button" role="combobox" aria-expanded="false">
        <span data-dropdown-label></span>
        <span data-dropdown-badge></span>
      </button>
      <ul id="layout-listbox" role="listbox" class="hidden"></ul>
      <select id="layout" name="layout" class="hidden"></select>
    </div>
  </details>

  <div id="error" class="hidden"></div>
  <div id="result">
    <p id="verdict"></p>
    <div id="meta"></div>
    <div id="stats"></div>
    <span id="timeline-duration"></span>
    <div id="timeline"></div>
    <div id="timeline-labels"></div>
    <div id="seatmap"></div>
    <div id="seat-detail"></div>
    <div id="best"></div>
    <ul id="notes"></ul>
  </div>
`;

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const fire = (id: string): void => {
  $(id).dispatchEvent(new Event('change'));
};

/** Wait until the async update() has rendered something. */
async function waitForVerdict(): Promise<string> {
  await vi.waitFor(
    () => {
      const text = $('verdict').textContent ?? '';
      if (text.trim().length === 0) throw new Error('verdict not rendered yet');
    },
    { timeout: 10_000, interval: 25 },
  );
  return $('verdict').textContent ?? '';
}

describe('browser app', () => {
  beforeAll(async () => {
    window.history.replaceState(
      null,
      '',
      `/trip?corridor=all-districts&from=dhaka-mohakhali&to=chattogram-agrabad&when=${encodeURIComponent(defaultDhakaDepartureInput())}&layout=ac-2-2`,
    );
    document.body.innerHTML = MARKUP;
    // app.ts runs its bootstrap on import, so the DOM must exist first.
    await import('../src/ui/app.js');
    await waitForVerdict();
  });

  it('starts with trip options collapsed and displays trip summary', () => {
    const details = $<HTMLDetailsElement>('trip-options-details');
    expect(details.open).toBe(false);
    expect($('summary-route').textContent).toContain('Dhaka');
    expect($('summary-route').textContent).toContain('Chattogram');
    expect($('summary-meta').textContent).toContain('AC Coach 2+2');
    expect($('trip-heading').textContent).toContain('Dhaka');
  });

  it('populates the corridor and layout selects and custom triggers', () => {
    expect($<HTMLSelectElement>('corridor').options.length).toBeGreaterThanOrEqual(6);
    expect($<HTMLSelectElement>('layout').options.length).toBeGreaterThanOrEqual(5);
    expect($('corridor-trigger').textContent).toContain('All 64 districts');
    expect($('layout-trigger').textContent).toContain('AC Coach 2+2');
  });

  it('exposes all 64 districts in from/to stops on initial load', () => {
    const from = $<HTMLSelectElement>('from-stop');
    const to = $<HTMLSelectElement>('to-stop');

    expect(from.options.length).toBeGreaterThanOrEqual(64);
    expect(to.options.length).toBeGreaterThanOrEqual(64);
    expect(from.value).toBe('dhaka-mohakhali');
    expect(to.value).toBe('chattogram-agrabad');
  });

  it('shows all stops when opening the stop combobox before typing', () => {
    const toInput = $<HTMLInputElement>('to-stop-input');
    const toListbox = $('to-stop-listbox');

    toInput.dispatchEvent(new Event('focus'));
    expect(toListbox.classList.contains('hidden')).toBe(false);
    expect(toListbox.querySelectorAll('[role="option"]').length).toBe(
      $<HTMLSelectElement>('to-stop').options.length,
    );

    toInput.value = 'barishal';
    toInput.dispatchEvent(new Event('input'));
    const divisionMatches = toListbox.querySelectorAll('[role="option"]');
    expect(divisionMatches.length).toBe(6);

    toInput.value = 'panchagarh';
    toInput.dispatchEvent(new Event('input'));
    const filtered = toListbox.querySelectorAll('[role="option"]');
    expect(filtered.length).toBe(1);
    expect(filtered[0]!.getAttribute('data-value')).toBe('panchagarh');

    toInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(toListbox.classList.contains('hidden')).toBe(true);
  });

  it('supports routing between any of the 64 districts and swapping stops', async () => {
    const from = $<HTMLSelectElement>('from-stop');
    const to = $<HTMLSelectElement>('to-stop');

    from.value = 'barishal';
    to.value = 'rangpur';
    fire('to-stop');

    await vi.waitFor(
      () => {
        expect($('notes').textContent).toContain('estimated highway distance');
      },
      { timeout: 10_000, interval: 25 },
    );

    $('swap-stops').click();
    expect(from.value).toBe('rangpur');
    expect(to.value).toBe('barishal');

    // Restore default pair for downstream tests.
    from.value = 'dhaka-mohakhali';
    to.value = 'chattogram-agrabad';
    fire('to-stop');
    await vi.waitFor(
      () => {
        expect($('notes').textContent).not.toContain('estimated highway distance');
      },
      { timeout: 10_000, interval: 25 },
    );
  });

  it('uses the custom date and time picker component', async () => {
    const trigger = $('when-trigger');
    const popover = $('when-popover');
    const whenInput = $<HTMLInputElement>('when');

    expect(whenInput.value).toBe(defaultDhakaDepartureInput());
    expect(trigger.textContent?.trim().length).toBeGreaterThan(0);

    trigger.click();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(popover.classList.contains('hidden')).toBe(false);
    expect(popover.querySelectorAll('[data-cal-day]').length).toBeGreaterThanOrEqual(28);

    // Changing month must keep the modal open.
    const monthLabelBefore = popover.querySelector('[data-cal-month-label]')?.textContent;
    popover.querySelector<HTMLButtonElement>('[data-cal-nav="next"]')!.click();
    expect(popover.classList.contains('hidden')).toBe(false);
    expect(popover.querySelector('[data-cal-month-label]')?.textContent).not.toBe(monthLabelBefore);

    popover.querySelector<HTMLButtonElement>('[data-cal-nav="prev"]')!.click();
    expect(popover.classList.contains('hidden')).toBe(false);
    expect(popover.querySelector('[data-cal-month-label]')?.textContent).toBe(monthLabelBefore);

    // Adjusting hour, minute, AM/PM, or presets must keep the modal open.
    popover.querySelector<HTMLButtonElement>('[data-time-step="hour:1"]')!.click();
    expect(popover.classList.contains('hidden')).toBe(false);
    expect(whenInput.value).toMatch(/T10:00$/);

    popover.querySelector<HTMLButtonElement>('[data-time-step="minute:5"]')!.click();
    expect(popover.classList.contains('hidden')).toBe(false);
    expect(whenInput.value).toMatch(/T10:05$/);

    popover.querySelector<HTMLButtonElement>('[data-dt-period="PM"]')!.click();
    expect(popover.classList.contains('hidden')).toBe(false);
    expect(whenInput.value).toMatch(/T22:05$/);

    // Clicking a calendar day must also keep the modal open.
    popover.querySelector<HTMLButtonElement>('[data-cal-day="15"]')!.click();
    expect(popover.classList.contains('hidden')).toBe(false);
    expect(whenInput.value).toMatch(/-15T22:05$/);

    const morningPreset = popover.querySelector<HTMLButtonElement>('[data-dt-preset="7:0"]');
    expect(morningPreset).not.toBeNull();
    morningPreset!.click();
    expect(popover.classList.contains('hidden')).toBe(false);

    expect(whenInput.value).toMatch(/T07:00$/);

    const doneBtn = popover.querySelector<HTMLButtonElement>('[data-dt-done]');
    doneBtn!.click();
    expect(popover.classList.contains('hidden')).toBe(true);

    // Clicking outside closes an open picker.
    trigger.click();
    expect(popover.classList.contains('hidden')).toBe(false);
    document.body.click();
    expect(popover.classList.contains('hidden')).toBe(true);

    await vi.waitFor(
      () => {
        expect($('meta').textContent).toMatch(/07:00/);
      },
      { timeout: 10_000, interval: 25 },
    );
  });

  it('switches layout via the custom dropdown component', async () => {
    const trigger = $('layout-trigger');
    const listbox = $('layout-listbox');

    trigger.click();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(listbox.classList.contains('hidden')).toBe(false);

    const sleeperOpt = listbox.querySelector('[data-value="sleeper"]');
    expect(sleeperOpt).not.toBeNull();
    sleeperOpt!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));

    expect($<HTMLSelectElement>('layout').value).toBe('sleeper');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.textContent).toContain('Sleeper');

    // Sleeper is 1+1 over 10 rows = 20 seats.
    await vi.waitFor(
      () => {
        expect($('seatmap').querySelectorAll('rect[data-seat]')).toHaveLength(20);
      },
      { timeout: 10_000, interval: 25 },
    );

    // Restore default layout for subsequent assertions.
    $<HTMLSelectElement>('layout').value = 'ac-2-2';
    fire('layout');
    await vi.waitFor(
      () => {
        expect($('seatmap').querySelectorAll('rect[data-seat]')).toHaveLength(48);
      },
      { timeout: 10_000, interval: 25 },
    );
  });

  it('renders a verdict, meta line and stats', async () => {
    const verdict = await waitForVerdict();
    expect(verdict).toMatch(/Sit on the (LEFT|RIGHT)|Both sides|after dark/);
    expect($('meta').textContent).toMatch(/\d{2}:\d{2}.*–.*\d{2}:\d{2}/);
    expect($('stats').querySelectorAll('div').length).toBeGreaterThan(0);
  });

  it('renders one seat per seat in the layout plus a driver seat', async () => {
    const svg = $('seatmap').querySelector('svg');
    expect(svg).not.toBeNull();

    // Default layout is AC 2+2 with 12 rows = 48 passenger seats.
    expect($('seatmap').querySelectorAll('rect[data-seat]')).toHaveLength(48);
    expect($('seatmap').querySelector('rect[data-driver]')).not.toBeNull();
    expect(svg!.getAttribute('aria-label')).toMatch(/Seat comfort map/);
  });

  it('updates the seat inspector when clicking a seat', () => {
    expect($('seat-detail').textContent).toContain('Shade along trip');

    const seat = $('seatmap').querySelector('[data-seat-trigger="1D"]');
    expect(seat).not.toBeNull();
    seat!.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect($('seat-detail').textContent).toContain('1D');
    expect($('seat-detail').textContent).toContain('Right side');
    expect(seat!.getAttribute('aria-pressed')).toBe('true');
  });

  it('renders a timeline that covers the trip', () => {
    const bars = $('timeline').children;
    expect(bars.length).toBeGreaterThan(0);

    const total = [...bars].reduce((sum, bar) => {
      const style = (bar as HTMLElement).style.flex;
      return sum + Number.parseFloat(style || '0');
    }, 0);
    expect(total).toBeCloseTo(1, 2);
    expect($('timeline-labels').textContent).toMatch(/Departs \d{2}:\d{2}/);
  });

  it('suggests seats and lists caveats', () => {
    expect($('best').querySelectorAll('span').length).toBeGreaterThan(0);
    expect($('notes').querySelectorAll('li').length).toBeGreaterThan(0);
  });

  it('recomputes when the departure time changes', async () => {
    $<HTMLInputElement>('when').value = '2025-06-21T07:00';
    fire('when');

    await vi.waitFor(
      () => {
        expect($('meta').textContent).toMatch(/07:00/);
      },
      { timeout: 10_000, interval: 25 },
    );

    const morningVerdict = $('verdict').textContent;

    $<HTMLInputElement>('when').value = '2025-06-21T15:00';
    fire('when');

    await vi.waitFor(
      () => {
        expect($('meta').textContent).toMatch(/15:00/);
      },
      { timeout: 10_000, interval: 25 },
    );

    expect($('verdict').textContent).not.toBe(morningVerdict);
    expect($('error').classList.contains('hidden')).toBe(true);
  });

  it('recomputes when the layout changes', async () => {
    $<HTMLSelectElement>('layout').value = 'ac-2-1';
    fire('layout');

    // 2+1 over 11 rows = 33 passenger seats.
    await vi.waitFor(
      () => {
        expect($('seatmap').querySelectorAll('rect[data-seat]')).toHaveLength(33);
      },
      { timeout: 10_000, interval: 25 },
    );
  });

  it('switches corridor, validates stop order, and recovers', async () => {
    const corridor = $<HTMLSelectElement>('corridor');
    corridor.value = 'dhaka-sylhet';
    fire('corridor');

    await vi.waitFor(
      () => {
        expect($<HTMLSelectElement>('from-stop').options[0]!.value).toBe('dhaka-mohakhali');
        expect(($('verdict').textContent ?? '').length).toBeGreaterThan(0);
      },
      { timeout: 10_000, interval: 25 },
    );

    const to = $<HTMLSelectElement>('to-stop');
    expect(to.value).toBe('sylhet');

    // Invalid stop order on a fixed corridor.
    to.value = $<HTMLSelectElement>('from-stop').value;
    fire('to-stop');

    await vi.waitFor(
      () => {
        expect($('error').classList.contains('hidden')).toBe(false);
      },
      { timeout: 10_000, interval: 25 },
    );

    expect($('error').textContent).toMatch(/Pick a destination after/);
    expect($('result').classList.contains('hidden')).toBe(true);

    // Recover when a valid destination is chosen again.
    to.value = to.options[to.options.length - 1]!.value;
    fire('to-stop');

    await vi.waitFor(
      () => {
        expect($('error').classList.contains('hidden')).toBe(true);
        expect(($('verdict').textContent ?? '').length).toBeGreaterThan(0);
      },
      { timeout: 10_000, interval: 25 },
    );
    expect($('result').classList.contains('hidden')).toBe(false);

    // URL query parameters stay synced with edits for refresh persistence.
    const urlParams = new URLSearchParams(window.location.search);
    expect(urlParams.get('corridor')).toBe('dhaka-sylhet');
    expect(urlParams.get('from')).toBe('dhaka-mohakhali');
    expect(urlParams.get('to')).toBe('sylhet');
  });
});
