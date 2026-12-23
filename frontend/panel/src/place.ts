// The rules of the grid (FR-026 to FR-030, SC-007; mockups ED-6 and ED-7): where a tile can
// stand, what a move does, which sizes a tile may take, where an added device goes. Pure
// functions over the tiles of one page: they never touch the page they are given, and what
// they return always has every tile inside the grid and none over another. The grid is that of
// the format of the screen (`gridOf`, format.ts): each function is told which, so that none
// takes a page to be square by forgetting to ask.
import { DOMAINS, domainOf } from '@zellige/shared/domains';
import { placesOf, type Grid } from '@zellige/shared/formats';
import type { PlacedTile, Size, Tile } from '@zellige/shared/layout';

/** A screen holds at most five pages (the server checks it too). */
export const MAX_PAGES = 5;

export interface Spot {
  col: number;
  row: number;
}

const SPANS: Record<Size, { cols: number; rows: number }> = {
  small: { cols: 1, rows: 1 },
  medium: { cols: 2, rows: 1 },
  tall: { cols: 1, rows: 2 },
  large: { cols: 2, rows: 2 },
};

/** Smallest first: the order of the radios, and of « bigger than ». */
export const SIZES: readonly Size[] = ['small', 'medium', 'large'];

const RANK: Record<Size, number> = { small: 0, medium: 1, tall: 2, large: 3 };

/** The sizes of a domain the editor offers: not `tall` yet, which nothing draws (specs/006). */
export const offered = (sizes: readonly Size[]): Size[] => sizes.filter((size) => size !== 'tall');

export const spanOf = (size: Size) => SPANS[size];

export function insideGrid({ columns, rows: high }: Grid, spot: Spot, size: Size): boolean {
  const { cols, rows } = SPANS[size];
  return (
    Number.isInteger(spot.col) &&
    Number.isInteger(spot.row) &&
    spot.col >= 0 &&
    spot.row >= 0 &&
    spot.col + cols <= columns &&
    spot.row + rows <= high
  );
}

type Place = Spot & { size: Size };

// The grid of the editor holds placed tiles only: an adaptive screen is ordered, not placed
// (specs/004-screen-formats).
const placed = (tile: Tile) => tile as PlacedTile;

function touches(one: Place, other: Place): boolean {
  const a = SPANS[one.size];
  const b = SPANS[other.size];
  return (
    one.col < other.col + b.cols &&
    other.col < one.col + a.cols &&
    one.row < other.row + b.rows &&
    other.row < one.row + a.rows
  );
}

/** The indexes of the tiles that a tile of `size` at `spot` would cover. */
export function covered(tiles: Tile[], spot: Spot, size: Size, ignore?: number): number[] {
  const found: number[] = [];
  tiles.forEach((tile, index) => {
    if (index !== ignore && touches({ ...spot, size }, placed(tile))) found.push(index);
  });
  return found;
}

export function tileAt(tiles: Tile[], spot: Spot): Tile | undefined {
  return tiles.find((tile) => touches({ ...spot, size: 'small' }, placed(tile)));
}

/** Whether a tile of `size` fits at `spot`. `ignore` is the tile being moved or resized. */
export function isFree(
  grid: Grid,
  tiles: Tile[],
  spot: Spot,
  size: Size,
  ignore?: number,
): boolean {
  return insideGrid(grid, spot, size) && covered(tiles, spot, size, ignore).length === 0;
}

/** Every place where a tile of `size` fits, from left to right then top to bottom. */
export function freeSpots(grid: Grid, tiles: Tile[], size: Size, ignore?: number): Spot[] {
  const spots: Spot[] = [];
  for (let row = 0; row < grid.rows; row += 1) {
    for (let col = 0; col < grid.columns; col += 1) {
      if (isFree(grid, tiles, { col, row }, size, ignore)) spots.push({ col, row });
    }
  }
  return spots;
}

export const firstFree = (
  grid: Grid,
  tiles: Tile[],
  size: Size,
  ignore?: number,
): Spot | undefined => freeSpots(grid, tiles, size, ignore)[0];

/** The places of the page that no tile covers (a square page has twelve). */
export const freeCells = (grid: Grid, tiles: Tile[]): number =>
  grid.columns * grid.rows - placesOf(tiles);

const at = (tile: Tile, spot: Spot): Tile => ({ ...tile, col: spot.col, row: spot.row });

/** What dropping a tile on a place does (FR-027). */
export type Move =
  | { kind: 'same' }
  | { kind: 'place'; tiles: Tile[] }
  | { kind: 'swap'; tiles: Tile[]; with: number }
  | { kind: 'refused'; reason: 'outside' | 'straddle' }
  | { kind: 'refused'; reason: 'other_size'; with: number };

/**
 * The four cases of FR-027 for a tile dropped with its top-left corner on `anchor`: a free
 * place takes it; one tile of the same size, even partly under it, trades places with it;
 * anything else is refused. Nothing else ever moves.
 */
export function moveTile(grid: Grid, tiles: Tile[], index: number, anchor: Spot): Move {
  const tile = placed(tiles[index]!);
  if (!insideGrid(grid, anchor, tile.size)) return { kind: 'refused', reason: 'outside' };
  if (anchor.col === tile.col && anchor.row === tile.row) return { kind: 'same' };
  const under = covered(tiles, anchor, tile.size, index);
  if (under.length === 0) {
    return {
      kind: 'place',
      tiles: tiles.map((one, at_) => (at_ === index ? at(one, anchor) : one)),
    };
  }
  if (under.length > 1) return { kind: 'refused', reason: 'straddle' };
  const other = under[0]!;
  if (tiles[other]!.size !== tile.size)
    return { kind: 'refused', reason: 'other_size', with: other };
  const there = { col: placed(tiles[other]!).col, row: placed(tiles[other]!).row };
  const here = { col: tile.col, row: tile.row };
  return {
    kind: 'swap',
    with: other,
    tiles: tiles.map((one, at_) => {
      if (at_ === index) return at(one, there);
      if (at_ === other) return at(one, here);
      return one;
    }),
  };
}

/** A tile sent to another page (FR-027, fourth case): the first free place of its size. */
export type PageMove =
  { kind: 'page'; from: Tile[]; to: Tile[]; spot: Spot } | { kind: 'refused'; reason: 'full' };

export function moveToPage(grid: Grid, from: Tile[], index: number, to: Tile[]): PageMove {
  const tile = from[index]!;
  const spot = firstFree(grid, to, tile.size);
  if (!spot) return { kind: 'refused', reason: 'full' };
  return {
    kind: 'page',
    spot,
    from: from.filter((_, at_) => at_ !== index),
    to: [...to, at(tile, spot)],
  };
}

/** The sizes a tile may take: what its domain allows (the table of the wall). */
export function allowedSizes(tile: Tile): Size[] {
  if (tile.kind === 'lights_off') return ['small'];
  if (tile.kind === 'screen') return ['small', 'medium'];
  const known = tile.entity_id ? DOMAINS[domainOf(tile.entity_id)] : undefined;
  return known ? offered(known.sizes) : [tile.size];
}

export type SizeOption =
  | { size: Size; fits: true }
  | { size: Size; fits: false; blocked: 'edge' }
  | { size: Size; fits: false; blocked: 'occupied'; by: number };

/**
 * For each size, whether the tile can take it where it stands (FR-026). The tile keeps its
 * top-left corner and nothing is moved to make room: a size that does not fit says why.
 */
export function sizeOptions(
  grid: Grid,
  tiles: Tile[],
  index: number,
  sizes: readonly Size[],
): SizeOption[] {
  const tile = placed(tiles[index]!);
  return sizes.map((size): SizeOption => {
    if (!insideGrid(grid, tile, size)) return { size, fits: false, blocked: 'edge' };
    const by = covered(tiles, tile, size, index)[0];
    return by === undefined ? { size, fits: true } : { size, fits: false, blocked: 'occupied', by };
  });
}

/** The page with the tile in another size, or nothing when that size does not fit. */
export function resizeTile(
  grid: Grid,
  tiles: Tile[],
  index: number,
  size: Size,
): Tile[] | undefined {
  if (tiles[index]!.size === size) return tiles;
  if (!isFree(grid, tiles, placed(tiles[index]!), size, index)) return undefined;
  return tiles.map((tile, at_) => (at_ === index ? { ...tile, size } : tile));
}

const byRank = (sizes: readonly Size[]) => [...sizes].sort((one, other) => RANK[other] - RANK[one]);

/** The biggest size, among those allowed and no bigger than `proposed`, that fits a page. */
export function largestFit(
  grid: Grid,
  tiles: Tile[],
  allowed: readonly Size[],
  proposed: Size,
): { size: Size; spot: Spot } | undefined {
  for (const size of byRank(allowed)) {
    if (RANK[size] > RANK[proposed]) continue;
    const spot = firstFree(grid, tiles, size);
    if (spot) return { size, spot };
  }
  return undefined;
}

/** A way out when the page has no place (mockup ED-7). */
export type AddOption =
  | { kind: 'page'; page: number; size: Size; spot: Spot; free: number }
  | {
      kind: 'shrink';
      /** The page, and the tile of it, that becomes smaller. */
      page: number;
      tile: number;
      from: Size;
      to: Size;
      size: Size;
      spot: Spot;
      freed: number;
    }
  | { kind: 'new_page'; size: Size };

export type DirectPlan = { kind: 'direct'; page: number; size: Size; spot: Spot };
export type AskPlan = { kind: 'ask'; free: number; options: AddOption[] };
export type AddPlan = DirectPlan | AskPlan;

/** The size under `size` that the tile may take, if there is one. */
function smaller(tile: Tile): Size | undefined {
  return byRank(allowedSizes(tile)).find((size) => RANK[size] < RANK[tile.size]);
}

/**
 * Where a device goes when it is added to page `current` (FR-028): the first free place, in
 * the size proposed. Without one, the choices of the window « page full »: another page that
 * has room (the device takes the biggest size that fits there), the same page with a tile
 * made smaller (the biggest tile first), a new page while the screen has fewer than five.
 */
export function planAdd(
  grid: Grid,
  pages: Tile[][],
  current: number,
  allowed: readonly Size[],
  proposed: Size,
): AddPlan {
  const here = pages[current] ?? [];
  const spot = firstFree(grid, here, proposed);
  if (spot) return { kind: 'direct', page: current, size: proposed, spot };

  const options: AddOption[] = [];
  const other = pages.findIndex(
    (tiles, page) => page !== current && largestFit(grid, tiles, allowed, proposed) !== undefined,
  );
  if (other >= 0) {
    const fit = largestFit(grid, pages[other]!, allowed, proposed)!;
    options.push({ kind: 'page', page: other, free: freeCells(grid, pages[other]!), ...fit });
  }

  const candidates = here
    .map((tile, index) => ({ tile, index }))
    .filter(({ tile }) => smaller(tile) !== undefined)
    .sort((one, two) => RANK[two.tile.size] - RANK[one.tile.size]);
  for (const { tile, index } of candidates) {
    const to = smaller(tile)!;
    const shrunk = here.map((one, at_) => (at_ === index ? { ...one, size: to } : one));
    const fit = largestFit(grid, shrunk, allowed, proposed);
    if (!fit) continue;
    options.push({
      kind: 'shrink',
      page: current,
      tile: index,
      from: tile.size,
      to,
      freed: SPANS[tile.size].cols * SPANS[tile.size].rows - SPANS[to].cols * SPANS[to].rows,
      ...fit,
    });
    break;
  }

  if (pages.length < MAX_PAGES) options.push({ kind: 'new_page', size: proposed });
  return { kind: 'ask', free: freeCells(grid, here), options };
}
