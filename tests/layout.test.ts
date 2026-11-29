import { describe, expect, it } from 'vitest';

import { COLUMN_PITCH_M, LAYOUTS, WINDOW_SEAT_OFFSET_M, getLayout, makeLayout } from '../src/domain/layout.js';

describe('makeLayout', () => {
  it('puts the window seats on the outside of each side', () => {
    const layout = getLayout('ac-2-2');
    const byId = new Map(layout.seats.map((s) => [s.id, s]));

    expect(byId.get('1A')!.kind).toBe('window');
    expect(byId.get('1A')!.side).toBe('left');
    expect(byId.get('1B')!.kind).toBe('aisle');
    expect(byId.get('1C')!.kind).toBe('aisle');
    expect(byId.get('1D')!.kind).toBe('window');
    expect(byId.get('1D')!.side).toBe('right');
  });

  it('gives both window seats the same distance to their own window', () => {
    const layout = getLayout('ac-2-2');
    const byId = new Map(layout.seats.map((s) => [s.id, s]));

    expect(byId.get('1A')!.offsetM).toBeCloseTo(WINDOW_SEAT_OFFSET_M, 6);
    expect(byId.get('1D')!.offsetM).toBeCloseTo(WINDOW_SEAT_OFFSET_M, 6);
    expect(byId.get('1B')!.offsetM).toBeCloseTo(WINDOW_SEAT_OFFSET_M + COLUMN_PITCH_M, 6);
    expect(byId.get('1C')!.offsetM).toBeCloseTo(WINDOW_SEAT_OFFSET_M + COLUMN_PITCH_M, 6);
  });

  it('builds the right number of seats', () => {
    for (const layout of Object.values(LAYOUTS)) {
      expect(layout.seats).toHaveLength(
        layout.rows * (layout.leftColumns + layout.rightColumns),
      );
    }
  });

  it('produces unique seat ids', () => {
    for (const layout of Object.values(LAYOUTS)) {
      const ids = new Set(layout.seats.map((s) => s.id));
      expect(ids.size).toBe(layout.seats.length);
    }
  });

  it('handles asymmetric 2+1 layouts', () => {
    const layout = makeLayout({
      id: 't',
      name: 't',
      description: '',
      rows: 2,
      leftColumns: 2,
      rightColumns: 1,
    });

    const row1 = layout.seats.filter((s) => s.row === 1);
    expect(row1.map((s) => `${s.id}:${s.kind}:${s.side}`)).toEqual([
      '1A:window:left',
      '1B:aisle:left',
      '1C:window:right',
    ]);
  });

  it('handles 3+2 middle seats', () => {
    const layout = getLayout('ac-3-2');
    const row1 = layout.seats.filter((s) => s.row === 1);

    expect(row1.map((s) => `${s.id}:${s.kind}`)).toEqual([
      '1A:window',
      '1B:middle',
      '1C:aisle',
      '1D:aisle',
      '1E:window',
    ]);
    expect(row1[0]!.offsetM).toBeLessThan(row1[1]!.offsetM);
    expect(row1[1]!.offsetM).toBeLessThan(row1[2]!.offsetM);
    expect(row1[4]!.offsetM).toBeLessThan(row1[3]!.offsetM);
  });

  it('rejects unknown layouts with a helpful message', () => {
    expect(() => getLayout('nope')).toThrow(/Available:/);
  });
});
