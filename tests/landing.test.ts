// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { initLanding } from '../src/ui/landing.js';

const LANDING_MARKUP = `
  <form id="trip-form" action="/trip" method="GET">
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

    <div id="error" class="hidden"></div>
    <button id="submit-trip" type="submit">Find shaded seats</button>
  </form>
`;

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

describe('landing page route intake', () => {
  it('validates route selection before navigating and passes trip info via URL', async () => {
    document.body.innerHTML = LANDING_MARKUP;
    const navigate = vi.fn();
    initLanding(navigate);

    // Invalid: same origin and destination under all-districts
    $<HTMLSelectElement>('to-stop').value = $<HTMLSelectElement>('from-stop').value;
    $<HTMLFormElement>('trip-form').dispatchEvent(new Event('submit', { cancelable: true }));

    await vi.waitFor(() => {
      expect($('error').classList.contains('hidden')).toBe(false);
    });
    expect($('error').textContent).toMatch(/different from your boarding stop/);
    expect(navigate).not.toHaveBeenCalled();

    // Fix selection and submit valid trip
    $<HTMLSelectElement>('from-stop').value = 'barishal';
    $<HTMLSelectElement>('to-stop').value = 'rangpur';
    $<HTMLInputElement>('when').value = '2026-06-21T15:30';
    $<HTMLSelectElement>('layout').value = 'sleeper';
    $<HTMLFormElement>('trip-form').dispatchEvent(new Event('submit', { cancelable: true }));

    await vi.waitFor(() => {
      expect(navigate).toHaveBeenCalledTimes(1);
    });

    const targetUrl = navigate.mock.calls[0]![0] as string;
    expect(targetUrl).toMatch(/^\/trip\?/);
    const params = new URLSearchParams(targetUrl.split('?')[1]);
    expect(params.get('corridor')).toBe('all-districts');
    expect(params.get('from')).toBe('barishal');
    expect(params.get('to')).toBe('rangpur');
    expect(params.get('when')).toBe('2026-06-21T15:30');
    expect(params.get('layout')).toBe('sleeper');
  });
});
