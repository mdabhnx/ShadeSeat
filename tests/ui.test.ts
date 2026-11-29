// @vitest-environment happy-dom
import { beforeAll, describe, expect, it, vi } from 'vitest';

const MARKUP = `
  <select id="corridor"></select>
  <select id="from-stop"></select>
  <select id="to-stop"></select>
  <input id="when" type="datetime-local" />
  <select id="layout"></select>
  <div id="error" class="hidden"></div>
  <div id="result">
    <p id="verdict"></p>
    <div id="meta"></div>
    <div id="stats"></div>
    <div id="timeline"></div>
    <div id="seatmap"></div>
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
    document.body.innerHTML = MARKUP;
    // app.ts runs its bootstrap on import, so the DOM must exist first.
    await import('../src/ui/app.js');
    await waitForVerdict();
  });

  it('populates the corridor and layout selects', () => {
    expect($<HTMLSelectElement>('corridor').options.length).toBeGreaterThanOrEqual(5);
    expect($<HTMLSelectElement>('layout').options.length).toBeGreaterThanOrEqual(5);
  });

  it('populates from/to stops and defaults to the full corridor', () => {
    const from = $<HTMLSelectElement>('from-stop');
    const to = $<HTMLSelectElement>('to-stop');

    expect(from.options.length).toBeGreaterThanOrEqual(2);
    expect(from.value).toBe(from.options[0]!.value);
    expect(to.value).toBe(to.options[to.options.length - 1]!.value);
  });

  it('renders a verdict, meta line and stats', async () => {
    const verdict = await waitForVerdict();
    expect(verdict).toMatch(/Sit on the (LEFT|RIGHT)|Both sides|after dark/);
    expect($('meta').textContent).toMatch(/\d{2}:\d{2}.*–.*\d{2}:\d{2}/);
    expect($('stats').querySelectorAll('div').length).toBeGreaterThan(0);
  });

  it('renders one seat per seat in the layout', async () => {
    const svg = $('seatmap').querySelector('svg');
    expect(svg).not.toBeNull();

    // Default layout is AC 2+2 with 12 rows = 48 seats.
    expect($('seatmap').querySelectorAll('rect')).toHaveLength(48);
    expect(svg!.getAttribute('aria-label')).toMatch(/Seat comfort map/);
  });

  it('renders a timeline that covers the trip', () => {
    const bars = $('timeline').children;
    expect(bars.length).toBeGreaterThan(0);

    const total = [...bars].reduce((sum, bar) => {
      const style = (bar as HTMLElement).style.flex;
      return sum + Number.parseFloat(style || '0');
    }, 0);
    expect(total).toBeCloseTo(1, 2);
  });

  it('suggests seats and lists caveats', () => {
    expect($('best').querySelectorAll('span').length).toBeGreaterThan(0);
    expect($('notes').querySelectorAll('li').length).toBeGreaterThan(0);
  });

  it('recomputes when the departure time changes', async () => {
    const before = $('verdict').textContent;

    $<HTMLInputElement>('when').value = '2025-01-15T07:00';
    fire('when');

    await vi.waitFor(
      () => {
        expect($('meta').textContent).toMatch(/07:00/);
      },
      { timeout: 10_000, interval: 25 },
    );

    expect($('verdict').textContent).not.toBe(before);
    expect($('error').classList.contains('hidden')).toBe(true);
  });

  it('recomputes when the layout changes', async () => {
    $<HTMLSelectElement>('layout').value = 'ac-2-1';
    fire('layout');

    // 2+1 over 11 rows = 33 seats.
    await vi.waitFor(
      () => {
        expect($('seatmap').querySelectorAll('rect')).toHaveLength(33);
      },
      { timeout: 10_000, interval: 25 },
    );
  });

  it('explains an invalid stop order instead of rendering nonsense', async () => {
    $<HTMLSelectElement>('layout').value = 'ac-2-2';
    fire('layout');

    const to = $<HTMLSelectElement>('to-stop');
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
  });

  it('recovers when a valid destination is chosen again', async () => {
    const to = $<HTMLSelectElement>('to-stop');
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
  });

  it('switches corridor and rebuilds the stop lists', async () => {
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
  });
});
