// The page of each format (specs/004-screen-formats). The square one is the page of 480 × 480
// of the mockups. The others keep its measures (cells of 104 px, gutters of 10 px, header, dots)
// and fill the room they are given: a portrait or landscape one is drawn at the largest size its
// grid holds, an adaptive one keeps its size and takes as many columns and rows as hold. What is
// left goes to the gutters, then to the margins. Computed here: Chrome 67 has no `min()`.
import { GRIDS, type Grid } from '../formats';
import type { Format } from '../layout';

export const CELL = 104;
export const GAP = 10;
/** The widest a gutter gets before the room left goes to the margins. */
export const WIDEST_GAP = 20;
const SIDE = 17;
const TOP = 97;
const FOOT = 51;
/**
 * Where the grid starts under a row of actions (specs/006): the header closes up and the dots go
 * down, so the page keeps its size and the tiles keep theirs.
 */
const ROWED_TOP = 116;
/** Where the capsules of the row stand, and how tall they are. */
export const ROW_TOP = 61;
export const ROW_HEIGHT = 46;
/** An adaptive page holds two cells each way at least: enough for a large tile. */
const LEAST: Grid = { columns: 2, rows: 2 };

export interface Room {
  width: number;
  height: number;
}

export interface Geometry extends Grid, Room {
  format: Format;
  /** Where the grid stands on the page. */
  left: number;
  top: number;
  /** The gutters: between two columns, between two rows. */
  gapX: number;
  gapY: number;
  /** The scale the page is drawn at to fill the room; 1 without a room. */
  scale: number;
  /** A row of actions stands above the grid, which starts lower. */
  rowed?: boolean;
}

const span = (cells: number) => cells * CELL + (cells - 1) * GAP;

/** The page of a grid with its plain gutters and margins: the smallest that holds it. */
export const pageOf = ({ columns, rows }: Grid): Room => ({
  width: SIDE + span(columns) + SIDE,
  height: TOP + span(rows) + FOOT,
});

// A hair is added before rounding down: a division may fall short of a whole number.
const whole = (value: number) => Math.floor(value + 1e-6);

/** The gutter between `count` cells, and what is left of `extra` for each of two margins. */
function share(extra: number, count: number) {
  const more = Math.min(WIDEST_GAP - GAP, whole(extra / (count - 1)));
  return { gap: GAP + more, margin: whole((extra - more * (count - 1)) / 2) };
}

export function geometryOf(format: Format, room?: Room): Geometry {
  const measured = room && room.width > 0 && room.height > 0 ? room : undefined;
  const fixed = format === 'adaptive' ? undefined : GRIDS[format];
  const least = pageOf(fixed ?? LEAST);
  const fit = measured ? Math.min(measured.width / least.width, measured.height / least.height) : 1;
  // A grid grows to fill the room; an adaptive page takes more cells instead. Both shrink in a
  // room too small for them.
  const scale = fixed ? fit : Math.min(1, fit);
  // The square page keeps its size: the wall shows one, or two side by side.
  const size =
    measured && format !== 'square'
      ? {
          width: Math.max(least.width, measured.width / scale),
          height: Math.max(least.height, measured.height / scale),
        }
      : pageOf(fixed ?? GRIDS.square);
  const columns = fixed?.columns ?? whole((size.width - 2 * SIDE + GAP) / (CELL + GAP));
  const rows = fixed?.rows ?? whole((size.height - TOP - FOOT + GAP) / (CELL + GAP));
  const plain = pageOf({ columns, rows });
  const across = share(size.width - plain.width, columns);
  const down = share(size.height - plain.height, rows);
  return {
    format,
    columns,
    rows,
    width: size.width,
    height: size.height,
    left: SIDE + across.margin,
    top: TOP + down.margin,
    gapX: across.gap,
    gapY: down.gap,
    scale,
  };
}

/** The same page with a row of actions above its grid; asked twice, it moves down once. */
export const withRow = (box: Geometry): Geometry =>
  box.rowed ? box : { ...box, top: box.top + (ROWED_TOP - TOP), rowed: true };

/**
 * Where the row of actions stands on its page, in its measures: the editor lays its button there.
 * It is as wide as the grid, but on a phone: two columns are too narrow for three capsules,
 * which then take the page between its margins.
 */
export const rowArea = (box: Geometry) => {
  const phone = box.columns < 3;
  return {
    left: phone ? SIDE : box.left,
    top: ROW_TOP,
    width: phone ? box.width - 2 * SIDE : box.columns * CELL + (box.columns - 1) * box.gapX,
    height: ROW_HEIGHT,
  };
};

/** What the holder of a page adds to its style: its size; nothing for the square page. */
export const pageStyle = ({ format, width, height }: Geometry): string =>
  format === 'square' ? '' : `width:${width}px;height:${height}px;`;

/** The style of the grid of a page; nothing for the square one, which the styles draw. */
export const gridStyle = (box: Geometry): string | undefined =>
  box.format === 'square'
    ? box.rowed
      ? `top:${box.top}px`
      : undefined
    : `left:${box.left}px;top:${box.top}px;` +
      `grid-template-columns:repeat(${box.columns},${CELL}px);` +
      `grid-template-rows:repeat(${box.rows},${CELL}px);` +
      `grid-column-gap:${box.gapX}px;grid-row-gap:${box.gapY}px`;

/** The height inside a large tile: two cells and the gutter between them, less its border. */
export const largeHeight = (gapY: number): number => 2 * CELL + gapY - 2;
