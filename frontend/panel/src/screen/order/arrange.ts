// What a gesture does to an adaptive screen (specs/004-screen-formats): a page is a list in
// order, of 60 places at most, and nothing in it has a place. As the gestures of a grid
// (`edits.ts`), these give the next screen and never change the one they are given.
import { DOMAINS, domainOf } from '@zellige/shared/domains';
import { ADAPTIVE_PLACES, placesOf, unplaced } from '@zellige/shared/formats';
import type { Hass } from '@zellige/shared/hass';
import type { Screen, Size, Tile } from '@zellige/shared/layout';

import { LIGHTS_OFF, tileFor, whereIs } from '../../pickers/refs';
import {
  allowedSizes,
  fitSize,
  MAX_PAGES,
  SIZES,
  type AddOption,
  type AskPlan,
  type DirectPlan,
} from '../../place';
import { appendPage } from '../edits';

/** Where a tile stands: its page, and its rank in the page. */
export interface Rank {
  page: number;
  index: number;
}

export type Plan = DirectPlan | AskPlan | { kind: 'placed'; page: number };

export const listOf = (screen: Screen, page: number): Tile[] => screen.pages[page]?.tiles ?? [];

const withPage = (screen: Screen, page: number, tiles: Tile[]): Screen => ({
  ...screen,
  pages: screen.pages.map((one, at) => (at === page ? { ...one, tiles } : one)),
});

export const roomFor = (tiles: Tile[], size: Size): boolean =>
  placesOf(tiles) + placesOf([{ size }]) <= ADAPTIVE_PLACES;

/** Whether the tile at `index` may take a size without the page going over its places. */
export const sizeFits = (tiles: Tile[], index: number, size: Size): boolean =>
  roomFor(
    tiles.filter((_, at) => at !== index),
    size,
  );

export function pageWithRoom(screen: Screen, size: Size): number | undefined {
  const page = screen.pages.findIndex((one) => roomFor(one.tiles, size));
  return page < 0 ? undefined : page;
}

/** The tile put at `index` of a page; the list closes up around the place it leaves. */
function insert(screen: Screen, to: Rank, tile: Tile): Screen {
  const tiles = [...listOf(screen, to.page)];
  tiles.splice(to.index, 0, tile);
  return withPage(screen, to.page, tiles);
}

/** `to.index` is the rank the tile has once moved. The screen itself when it cannot go there. */
export function moveTile(screen: Screen, from: Rank, to: Rank): Screen {
  const tile = listOf(screen, from.page)[from.index];
  if (!tile || !screen.pages[to.page]) return screen;
  if (to.page !== from.page && !roomFor(listOf(screen, to.page), tile.size)) return screen;
  if (to.page === from.page && to.index === from.index) return screen;
  const left = listOf(screen, from.page).filter((_, at) => at !== from.index);
  return insert(withPage(screen, from.page, left), to, tile);
}

/** The sizes that serve a device, and the one asked for or proposed for it. */
function sizesOf(ref: string, asked?: Size, hass?: Hass) {
  const allowed = allowedSizes(tileFor(ref, 'small', { col: 0, row: 0 }), hass);
  const proposed = ref === LIGHTS_OFF ? 'small' : (DOMAINS[domainOf(ref)]?.proposed ?? 'small');
  return { allowed, size: fitSize(allowed, asked ?? proposed) };
}

/** The largest allowed size, no bigger than `size`, that a page has room for. */
function fitting(tiles: Tile[], ref: string, asked?: Size, hass?: Hass): Size | undefined {
  const { allowed, size } = sizesOf(ref, asked, hass);
  return [...SIZES]
    .reverse()
    .filter((one) => SIZES.indexOf(one) <= SIZES.indexOf(size) && allowed.includes(one))
    .find((one) => roomFor(tiles, one));
}

/** A tile of an adaptive page goes at its end: the place that the plans of a grid carry is unused. */
const NOWHERE = { col: 0, row: 0 };

/**
 * Where a device goes when it is added to page `current`: at its end. When the page has no room,
 * another one that has, or a new one while the screen has fewer than five.
 */
export function planAdaptive(
  screen: Screen,
  current: number,
  ref: string,
  asked?: Size,
  hass?: Hass,
): Plan {
  const placed = whereIs(
    screen.pages.map((one) => one.tiles),
    ref,
  );
  if (placed) return { kind: 'placed', page: placed.page };
  const { size } = sizesOf(ref, asked, hass);
  const here = listOf(screen, current);
  if (roomFor(here, size)) return { kind: 'direct', page: current, size, spot: NOWHERE };

  const options: AddOption[] = [];
  const other = screen.pages.findIndex(
    (one, at) => at !== current && fitting(one.tiles, ref, size, hass) !== undefined,
  );
  if (other >= 0) {
    const tiles = listOf(screen, other);
    options.push({
      kind: 'page',
      page: other,
      size: fitting(tiles, ref, size, hass)!,
      spot: NOWHERE,
      free: ADAPTIVE_PLACES - placesOf(tiles),
    });
  }
  if (screen.pages.length < MAX_PAGES) options.push({ kind: 'new_page', size });
  // Never 0: the window « page full » would then count the places of a grid.
  return { kind: 'ask', free: Math.max(1, ADAPTIVE_PLACES - placesOf(here)), options };
}

/** The screen once the device is where `choice` says; the screen itself when it is there already. */
export function addTile(screen: Screen, ref: string, choice: DirectPlan | AddOption): Screen {
  const placed = whereIs(
    screen.pages.map((one) => one.tiles),
    ref,
  );
  if (placed || choice.kind === 'shrink') return screen;
  const target = choice.kind === 'new_page' ? appendPage(screen) : screen;
  const page = choice.kind === 'new_page' ? target.pages.length - 1 : choice.page;
  const tile = unplaced(tileFor(ref, choice.size, NOWHERE));
  return insert(target, { page, index: listOf(target, page).length }, tile);
}

/**
 * Puts a removed tile back: at its rank on its page if there is room, else at the end of the
 * first page that has. Nothing when the screen has none; the screen as it is when the device was
 * placed again since.
 */
export function restoreTile(
  screen: Screen,
  page: number,
  index: number,
  removed: Tile,
): Screen | undefined {
  const ids = screen.pages.flatMap((one) => one.tiles.map((tile) => tile.entity_id));
  if (removed.entity_id && ids.includes(removed.entity_id)) return screen;
  const tile = unplaced(removed);
  if (screen.pages[page] && roomFor(listOf(screen, page), tile.size)) {
    return insert(screen, { page, index }, tile);
  }
  const other = pageWithRoom(screen, tile.size);
  if (other === undefined) return undefined;
  return insert(screen, { page: other, index: listOf(screen, other).length }, tile);
}
