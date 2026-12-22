// Where the cells of the grid stand on a page of 480 px, in the terms of the page the wall
// draws (`pageStyles`: a test holds the two together). The selection layer is placed with
// these, as percentages, so that it follows the preview at whatever scale it is shown.
import type { Size } from '@zellige/shared/layout';

import { COLUMNS, ROWS, spanOf, type Spot } from '../place';

export const PAGE = 480;
export const LEFT = 17;
export const TOP = 97;
export const CELL = 104;
export const GAP = 10;
export const STEP = CELL + GAP;

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const percent = (pixels: number) => (pixels / PAGE) * 100;

/** The box of a tile, in percent of the page. */
export function boxOf(spot: Spot, size: Size): Box {
  const { cols, rows } = spanOf(size);
  return {
    left: percent(LEFT + spot.col * STEP),
    top: percent(TOP + spot.row * STEP),
    width: percent(cols * CELL + (cols - 1) * GAP),
    height: percent(rows * CELL + (rows - 1) * GAP),
  };
}

/** The `style` of an absolutely placed box. */
export const styleOfBox = ({ left, top, width, height }: Box): string =>
  `left:${left}%;top:${top}%;width:${width}%;height:${height}%`;

/**
 * The cell under a point of the page, given in pixels of the page of 480 (not of the screen).
 * Between two cells, or outside the grid, it is the nearest cell. `size` keeps a tile that
 * stands on two or four cells inside the grid.
 */
export function cellAt(x: number, y: number, size: Size = 'small'): Spot {
  const { cols, rows } = spanOf(size);
  const col = Math.floor((x - LEFT) / STEP);
  const row = Math.floor((y - TOP) / STEP);
  return {
    col: Math.min(Math.max(col, 0), COLUMNS - cols),
    row: Math.min(Math.max(row, 0), ROWS - rows),
  };
}

/** The top-left corner of a place, in pixels of the page of 480. */
export const cornerOf = (spot: Spot): { x: number; y: number } => ({
  x: LEFT + spot.col * STEP,
  y: TOP + spot.row * STEP,
});

/** The size of a tile, in pixels of the page of 480. */
export function extentOf(size: Size): { width: number; height: number } {
  const { cols, rows } = spanOf(size);
  return { width: cols * CELL + (cols - 1) * GAP, height: rows * CELL + (rows - 1) * GAP };
}
