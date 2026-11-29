import { describe, expect, it } from 'vitest';
import {
  ALL_DISTRICTS_ID,
  DEFAULT_FROM_ID,
  DEFAULT_LAYOUT_ID,
  DEFAULT_TO_ID,
  buildTripUrl,
  parseTripParams,
  resolveInitialTripParams,
} from '../src/ui/trip-params.js';

describe('trip URL params', () => {
  const fixedNow = new Date('2026-06-20T06:00:00Z'); // 12:00 Dhaka time

  it('serializes and parses trip params round-trip', () => {
    const url = buildTripUrl({
      corridor: 'dhaka-sylhet',
      from: 'dhaka-mohakhali',
      to: 'sylhet',
      when: '2026-06-21T15:30',
      layout: 'ac-2-1',
    });

    expect(url.startsWith('/trip?')).toBe(true);
    const query = url.slice('/trip'.length);
    expect(parseTripParams(query)).toEqual({
      corridor: 'dhaka-sylhet',
      from: 'dhaka-mohakhali',
      to: 'sylhet',
      when: '2026-06-21T15:30',
      layout: 'ac-2-1',
    });
  });

  it('fills sensible defaults when query string is empty', () => {
    expect(resolveInitialTripParams('', fixedNow)).toEqual({
      corridor: ALL_DISTRICTS_ID,
      from: DEFAULT_FROM_ID,
      to: DEFAULT_TO_ID,
      when: '2026-06-21T09:00',
      layout: DEFAULT_LAYOUT_ID,
    });
  });

  it('falls back safely on invalid corridor, stop, date, or layout values', () => {
    expect(
      resolveInitialTripParams(
        '?corridor=unknown&from=missing&to=nope&when=bad-date&layout=double-decker',
        fixedNow,
      ),
    ).toEqual({
      corridor: ALL_DISTRICTS_ID,
      from: DEFAULT_FROM_ID,
      to: DEFAULT_TO_ID,
      when: '2026-06-21T09:00',
      layout: DEFAULT_LAYOUT_ID,
    });
  });

  it('switches to all-districts when URL provides valid stops outside the specified corridor', () => {
    expect(
      resolveInitialTripParams(
        '?corridor=dhaka-sylhet&from=barishal&to=rangpur&when=2026-06-21T07:00&layout=sleeper',
        fixedNow,
      ),
    ).toEqual({
      corridor: ALL_DISTRICTS_ID,
      from: 'barishal',
      to: 'rangpur',
      when: '2026-06-21T07:00',
      layout: 'sleeper',
    });
  });
});
