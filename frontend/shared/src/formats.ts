// The formats of a screen (specs/004-screen-formats): what a page of each one holds, and what
// changes when a screen takes another. The same table as custom_components/zellige/layout.py.
import type { Format, Screen, SharedHome, Size, Tile } from './layout';

export interface Grid {
  columns: number;
  rows: number;
}

/** The formats that have a fixed grid. The list of formats is open: a later one need not. */
export const GRIDS: Readonly<Record<Format, Grid>> = {
  square: { columns: 4, rows: 3 },
  portrait: { columns: 4, rows: 6 },
  landscape: { columns: 6, rows: 3 },
};

/** In the order they are offered. */
export const FORMATS: readonly Format[] = ['square', 'portrait', 'landscape'];

/** The columns and rows a tile of each size covers. */
export const SPANS: Readonly<Record<Size, { cols: number; rows: number }>> = {
  small: { cols: 1, rows: 1 },
  medium: { cols: 2, rows: 1 },
  large: { cols: 2, rows: 2 },
};

/** The format of a screen: one that says none is square. */
export const formatOf = (screen?: Pick<Screen, 'format'>): Format => screen?.format ?? 'square';

type Place = Pick<Tile, 'col' | 'row' | 'size'>;

/** Whether a tile stands entirely in the grid of a format. */
export function fitsFormat({ col, row, size }: Place, format: Format): boolean {
  const { columns, rows } = GRIDS[format];
  return col + SPANS[size].cols <= columns && row + SPANS[size].rows <= rows;
}

/**
 * What a change of format does to the tiles of one page: those that stay where they are, and
 * those the new grid has no place for. Nothing is moved (FR-008).
 */
export function splitByFormat<T extends Place>(tiles: T[], format: Format) {
  return {
    kept: tiles.filter((tile) => fitsFormat(tile, format)),
    left: tiles.filter((tile) => !fitsFormat(tile, format)),
  };
}

/** The tiles of the shared « Maison » in a format: its own, or those of the square one. */
export const homeTilesOf = (home: SharedHome, format: Format): Tile[] =>
  (format === 'square' ? undefined : home.formats?.[format]?.tiles) ?? home.tiles;
