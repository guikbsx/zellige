// Where the cells of the grid stand on the page of a format, in the terms of the page the wall
// draws (`geometryOf`; for the square page, a test holds it to `pageStyles`). The selection
// layer is placed with these, as percentages, so that it follows the preview at whatever scale
// it is shown.
import { CELL, type Geometry } from '@zellige/shared/draw/geometry';
import type { Size } from '@zellige/shared/layout';

import { spanOf, type Spot } from '../place';

export { CELL };

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The distance from a cell to the next, across and down. */
const stepOf = (page: Geometry) => ({ x: CELL + page.gapX, y: CELL + page.gapY });

/** The box of a tile, in percent of the page. */
export function boxOf(page: Geometry, spot: Spot, size: Size): Box {
  const { x, y } = cornerOf(page, spot);
  const { width, height } = extentOf(page, size);
  return {
    left: (x / page.width) * 100,
    top: (y / page.height) * 100,
    width: (width / page.width) * 100,
    height: (height / page.height) * 100,
  };
}

// The row of actions stands under the header, above the grid (mockups of specs/006): 46 px high,
// from 61 px. Where the grid has not moved down for it, the touch keeps above the grid.
const ROW_TOP = 61;
const ROW_HEIGHT = 46;

/** Where the row of actions stands on its page, in percent: the editor lays its button there. */
export function rowBoxOf(page: Geometry): Box {
  const width = page.columns * CELL + (page.columns - 1) * page.gapX;
  return {
    left: (page.left / page.width) * 100,
    top: (ROW_TOP / page.height) * 100,
    width: (width / page.width) * 100,
    height: (Math.min(ROW_HEIGHT, page.top - ROW_TOP) / page.height) * 100,
  };
}

/** The corner of a tile as the wall draws it (`.tile`), in pixels of the page. */
const TILE_RADIUS = 22;

/** That corner in percent of each side, so that it follows the preview at whatever scale. */
export function cornersOf(page: Geometry, size: Size): string {
  const { width, height } = extentOf(page, size);
  return `border-radius:${(TILE_RADIUS / width) * 100}% / ${(TILE_RADIUS / height) * 100}%`;
}

/** The `style` of an absolutely placed box. */
export const styleOfBox = ({ left, top, width, height }: Box): string =>
  `left:${left}%;top:${top}%;width:${width}%;height:${height}%`;

/**
 * The cell under a point of the page, given in pixels of the page (not of the screen). Between
 * two cells, or outside the grid, it is the nearest cell. `size` keeps a tile that stands on
 * two or four cells inside the grid.
 */
export function cellAt(page: Geometry, x: number, y: number, size: Size = 'small'): Spot {
  const { cols, rows } = spanOf(size);
  const step = stepOf(page);
  const col = Math.floor((x - page.left) / step.x);
  const row = Math.floor((y - page.top) / step.y);
  return {
    col: Math.min(Math.max(col, 0), page.columns - cols),
    row: Math.min(Math.max(row, 0), page.rows - rows),
  };
}

/** The top-left corner of a place, in pixels of the page. */
export function cornerOf(page: Geometry, spot: Spot): { x: number; y: number } {
  const step = stepOf(page);
  return { x: page.left + spot.col * step.x, y: page.top + spot.row * step.y };
}

/** The size of a tile, in pixels of the page. */
export function extentOf(page: Geometry, size: Size): { width: number; height: number } {
  const { cols, rows } = spanOf(size);
  return {
    width: cols * CELL + (cols - 1) * page.gapX,
    height: rows * CELL + (rows - 1) * page.gapY,
  };
}
