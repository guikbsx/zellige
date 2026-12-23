// What the wall and the editor make of the rooms of « Maison » (specs/006-home-screens, FR-020
// and FR-024): the screen of a room, and the pages of the devices of one or several of them.
import { ADAPTIVE_PLACES, flow, freePlace, type Grid, GRIDS, placesOf } from './formats';
import { roomsOf, type Format, type Page, type Screen, type Tile } from './layout';
import type { HomeRoom } from './websocket/home-subscribe';

/** A screen keeps this many pages at most. */
const MAX_PAGES = 5;

/** The screen of a room: the one of that room alone, else the first that has it. */
export function screenOfRoom(screens: Screen[], areaId: string): Screen | undefined {
  const alone = screens.find((screen) => {
    const rooms = roomsOf(screen);
    return rooms.length === 1 && rooms[0] === areaId;
  });
  return alone ?? screens.find((screen) => roomsOf(screen).includes(areaId));
}

/** The tiles of a list, on as many adaptive pages as they take. */
function chunks(tiles: Tile[]): Tile[][] {
  const pages: Tile[][] = [[]];
  for (const tile of tiles) {
    const last = pages[pages.length - 1]!;
    if (placesOf(last) + placesOf([tile]) > ADAPTIVE_PLACES) pages.push([tile]);
    else last.push(tile);
  }
  return pages;
}

/** Puts a tile at a free place of a page, if the page has one: on a grid, or in its list. */
function put(page: Tile[], tile: Tile, grid: Grid | undefined): boolean {
  if (!grid) {
    if (placesOf(page) + placesOf([tile]) > ADAPTIVE_PLACES) return false;
    page.push(tile);
    return true;
  }
  const place = freePlace(page, grid, tile.size);
  if (place) page.push({ ...tile, ...place });
  return !!place;
}

/**
 * The pages of the devices of some rooms, in a format: the screen composed for a room that has
 * none, or a copy of « Maison ». The first five rooms each start a page; the others, and what a
 * room could not keep on its own pages, take the places left on any page, as the proposal of
 * the server does. `left` names what does not fit in five pages.
 */
export function pagesFor(
  rooms: Array<Pick<HomeRoom, 'devices'>>,
  format: Format,
): { pages: Page[]; left: string[] } {
  const lists: Tile[][] = rooms
    .filter(({ devices }) => devices.length > 0)
    .map(({ devices }) =>
      devices.map(({ entity_id, size }): Tile => ({ size, kind: 'entity', entity_id })),
    );
  const grid = format === 'adaptive' ? undefined : GRIDS[format];
  const pages: Tile[][] = [];
  const waiting: Tile[] = [];
  lists.forEach((tiles, index) => {
    // A page is left for each room that comes after, while there are pages to give.
    const free = MAX_PAGES - pages.length;
    const own = Math.max(free - (lists.length - index - 1), Math.min(1, free));
    const laid: Tile[][] = grid
      ? flow(tiles, grid).map((page) =>
          page.map((placed) => {
            const tile: Tile & { rank?: number } = { ...placed };
            delete tile.rank;
            return tile;
          }),
        )
      : chunks(tiles);
    pages.push(...laid.slice(0, own));
    for (const page of laid.slice(own)) waiting.push(...page);
  });
  const left: string[] = [];
  for (const tile of waiting) {
    if (!pages.some((page) => put(page, tile, grid))) left.push(tile.entity_id!);
  }
  return { pages: (pages.length > 0 ? pages : [[]]).map((tiles) => ({ tiles })), left };
}
