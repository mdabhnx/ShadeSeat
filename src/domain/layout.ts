import type { BusLayout, Seat, SeatKind, Side } from './types.js';

/** Typical lateral position of a seat centre relative to its window pane. */
export const WINDOW_SEAT_OFFSET_M = 0.35;
/** Window centre to the next seat centre, and window to aisle. */
export const COLUMN_PITCH_M = 0.55;

const LETTERS = 'ABCDEFGH'.split('');

export interface LayoutSpec {
  id: string;
  name: string;
  description: string;
  rows: number;
  /** Seats on the passenger-left side, facing forward. */
  leftColumns: number;
  /** Seats on the passenger-right side, facing forward. */
  rightColumns: number;
}

function kindFor(indexOnSide: number, columnsOnSide: number, side: Side): SeatKind {
  // The window is always the outermost seat on its side. On the left that is the
  // first column; on the right it is the last, because the right window is on
  // the outside of a left-hand-traffic vehicle.
  const isWindow = side === 'left' ? indexOnSide === 0 : indexOnSide === columnsOnSide - 1;
  if (isWindow) return 'window';

  const isAisle = side === 'left' ? indexOnSide === columnsOnSide - 1 : indexOnSide === 0;
  if (isAisle) return 'aisle';

  return 'middle';
}

/** Lateral distance from the window pane, counting inward from the window seat. */
function offsetFor(indexOnSide: number, columnsOnSide: number, side: Side): number {
  const stepsFromWindow =
    side === 'left' ? indexOnSide : columnsOnSide - 1 - indexOnSide;
  return WINDOW_SEAT_OFFSET_M + stepsFromWindow * COLUMN_PITCH_M;
}

/**
 * Build a seat map for a column arrangement. Column 0 on each side is always
 * the window seat, and the innermost column is the aisle seat.
 *
 * Seat letters run left-to-right across the whole cabin, so a 2+2 bus is
 * A B | C D and a 2+1 is A B | C.
 */
export function makeLayout(spec: LayoutSpec): BusLayout {
  const { rows, leftColumns, rightColumns } = spec;
  const totalColumns = leftColumns + rightColumns;
  const seats: Seat[] = [];

  for (let row = 1; row <= rows; row++) {
    let indexInRow = 0;

    for (const side of ['left', 'right'] as const) {
      const columnsOnSide: number = side === 'left' ? leftColumns : rightColumns;

      for (let i = 0; i < columnsOnSide; i++) {
        const letter = LETTERS[indexInRow];
        if (!letter) throw new RangeError(`layout ${spec.id}: too many columns`);

        seats.push({
          id: `${row}${letter}`,
          row,
          indexInRow,
          side: side satisfies Side,
          kind: kindFor(i, columnsOnSide, side),
          offsetM: offsetFor(i, columnsOnSide, side),
        });

        indexInRow++;
      }
    }

    if (indexInRow !== totalColumns) {
      throw new Error(`layout ${spec.id}: column count mismatch on row ${row}`);
    }
  }

  return {
    id: spec.id,
    name: spec.name,
    description: spec.description,
    rows,
    leftColumns,
    rightColumns,
    seats,
  };
}

export const LAYOUTS: Record<string, BusLayout> = {
  'ac-2-2': makeLayout({
    id: 'ac-2-2',
    name: 'AC Coach 2+2',
    description: 'Standard intercity AC coach: two seats either side of the aisle.',
    rows: 12,
    leftColumns: 2,
    rightColumns: 2,
  }),
  'nonac-2-2': makeLayout({
    id: 'nonac-2-2',
    name: 'Non-AC 2+2',
    description: 'Common non-AC coach layout. Same geometry, no glass tint benefit.',
    rows: 13,
    leftColumns: 2,
    rightColumns: 2,
  }),
  'ac-2-1': makeLayout({
    id: 'ac-2-1',
    name: 'AC Coach 2+1',
    description: 'Wider seats, two on the left and one on the right.',
    rows: 11,
    leftColumns: 2,
    rightColumns: 1,
  }),
  'ac-3-2': makeLayout({
    id: 'ac-3-2',
    name: 'AC Coach 3+2',
    description: 'Higher-density coach used on some counter routes.',
    rows: 10,
    leftColumns: 3,
    rightColumns: 2,
  }),
  sleeper: makeLayout({
    id: 'sleeper',
    name: 'Sleeper',
    description: 'Single berths either side of a central aisle.',
    rows: 10,
    leftColumns: 1,
    rightColumns: 1,
  }),
};

export function getLayout(id: string): BusLayout {
  const layout = LAYOUTS[id];
  if (!layout) {
    throw new Error(
      `Unknown layout "${id}". Available: ${Object.keys(LAYOUTS).join(', ')}`,
    );
  }
  return layout;
}
