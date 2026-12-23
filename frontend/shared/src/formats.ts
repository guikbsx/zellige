// The formats of a screen (specs/004-screen-formats): what a page of each one holds, how the
// list of an adaptive page flows on a grid, and what changes when a screen takes another
// format. The same grids as custom_components/zellige/layout.py.
import type { Format, GridFormat, PlacedTile, Screen, Size, Tile } from './layout';

export interface Grid {
  columns: number;
  rows: number;
}

/** The formats that have a fixed grid. */
export const GRIDS: Readonly<Record<GridFormat, Grid>> = {
  square: { columns: 4, rows: 3 },
  portrait: { columns: 4, rows: 6 },
  landscape: { columns: 6, rows: 3 },
};

/** In the order they are offered. An adaptive screen has no grid: the window decides it. */
export const FORMATS: readonly Format[] = ['square', 'portrait', 'landscape', 'adaptive'];

/** The places an adaptive page holds at most. */
export const ADAPTIVE_PLACES = 60;

/** The columns and rows a tile of each size covers. */
export const SPANS: Readonly<Record<Size, { cols: number; rows: number }>> = {
  small: { cols: 1, rows: 1 },
  medium: { cols: 2, rows: 1 },
  tall: { cols: 1, rows: 2 },
  large: { cols: 2, rows: 2 },
};

/** The format of a screen: one that says none is square. */
export const formatOf = (screen?: Pick<Screen, 'format'>): Format => screen?.format ?? 'square';

/** The places the tiles of a page cover. */
export const placesOf = (tiles: Array<Pick<Tile, 'size'>>): number =>
  tiles.reduce((sum, { size }) => sum + SPANS[size].cols * SPANS[size].rows, 0);

/** The first free place from `from`, counting row by row, where a size stands entirely. */
function freeFrom(from: number, taken: Set<number>, { columns, rows }: Grid, size: Size) {
  const { cols, rows: high } = SPANS[size];
  for (let at = from; at < columns * rows; at += 1) {
    const col = at % columns;
    if (col + cols > columns || Math.floor(at / columns) + high > rows) continue;
    let free = true;
    for (let x = 0; x < cols; x += 1) {
      for (let y = 0; y < high; y += 1) free = free && !taken.has(at + x + y * columns);
    }
    if (free) return at;
  }
  return undefined;
}

function take(at: number, taken: Set<number>, { columns }: Grid, size: Size) {
  for (let x = 0; x < SPANS[size].cols; x += 1) {
    for (let y = 0; y < SPANS[size].rows; y += 1) taken.add(at + x + y * columns);
  }
  return { col: at % columns, row: Math.floor(at / columns) };
}

/** The first place of a page of a grid where a size stands, beside the tiles already on it. */
export function freePlace(tiles: Tile[], grid: Grid, size: Size) {
  const taken = new Set<number>();
  for (const tile of tiles as PlacedTile[]) {
    take(tile.col + tile.row * grid.columns, taken, grid, tile.size);
  }
  const at = freeFrom(0, taken, grid, size);
  return at === undefined ? undefined : take(at, taken, grid, size);
}

// One object per tile and place: a tile element is drawn again only when what it is given
// changes (B-12).
const PLACED = new WeakMap<Tile, PlacedTile>();

function placedAt(tile: Tile, col: number, row: number, rank: number): PlacedTile {
  const last = PLACED.get(tile);
  if (last && last.col === col && last.row === row && last.rank === rank) return last;
  const next = { ...tile, col, row, rank };
  PLACED.set(tile, next);
  return next;
}

/**
 * Lays the list of an adaptive page on as many pages of a grid as it takes, in its order: each
 * tile goes at the first free place after the one before, row by row, and what has none left
 * opens a page. Nothing jumps ahead. The grid is 2 × 2 at least, which holds every size.
 */
export function flow(tiles: Tile[], grid: Grid): PlacedTile[][] {
  const pages: PlacedTile[][] = [[]];
  let taken = new Set<number>();
  let from = 0;
  tiles.forEach((tile, rank) => {
    let at = freeFrom(from, taken, grid, tile.size);
    if (at === undefined) {
      pages.push([]);
      taken = new Set();
      at = 0;
    }
    const { col, row } = take(at, taken, grid, tile.size);
    pages[pages.length - 1]!.push(placedAt(tile, col, row, rank));
    from = at + 1;
  });
  return pages;
}

const UNPLACED = new WeakMap<Tile, Tile>();

/** A tile as an adaptive page keeps it: without a place, which the server would refuse. */
export function unplaced(tile: Tile): Tile {
  let next = UNPLACED.get(tile);
  if (!next) {
    const copy: Tile & { rank?: number } = { ...tile };
    delete copy.col;
    delete copy.row;
    delete copy.rank;
    UNPLACED.set(tile, (next = copy));
  }
  return next;
}

/**
 * The tiles of one page when its screen takes another format: those it keeps, as the new format
 * writes them, and those it has no room for, which go back to « not placed yet » once the person
 * has said yes (FR-008). From grid to grid, a tile keeps its place or leaves. To adaptive, the
 * list takes the reading order of the grid, row by row. From adaptive, each tile takes the first
 * free place, in the order of the list.
 */
export function convertTiles(tiles: Tile[], from: Format, to: Format) {
  const kept: Tile[] = [];
  const left: Tile[] = [];
  if (from === to) return { kept: tiles, left };
  if (to === 'adaptive') {
    const read = (tile: Tile) => (tile as PlacedTile).row * 100 + (tile as PlacedTile).col;
    return { kept: [...tiles].sort((one, other) => read(one) - read(other)).map(unplaced), left };
  }
  const grid = GRIDS[to];
  const taken = new Set<number>();
  for (const tile of tiles) {
    if (from === 'adaptive') {
      const at = freeFrom(0, taken, grid, tile.size);
      if (at === undefined) left.push(tile);
      else kept.push({ ...tile, ...take(at, taken, grid, tile.size) });
    } else {
      const { col, row } = tile as PlacedTile;
      const { cols, rows } = SPANS[tile.size];
      (col + cols <= grid.columns && row + rows <= grid.rows ? kept : left).push(tile);
    }
  }
  return { kept, left };
}
