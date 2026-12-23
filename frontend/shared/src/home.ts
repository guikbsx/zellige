// What the wall and the editor make of the rooms of « Maison » (specs/006-home-screens, FR-020
// and FR-024): the screen of a room, and the pages of the devices of one or several of them.
import { ADAPTIVE_PLACES, flow, GRIDS, placesOf } from './formats';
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

/**
 * The pages of the devices of some rooms, in a format: the screen composed for a room that has
 * none, or a copy of « Maison ». Each room starts a page; past five, the last rooms share one.
 * `left` names what does not fit in five pages.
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
  if (lists.length > MAX_PAGES) {
    const last = lists.splice(MAX_PAGES - 1);
    lists.push(([] as Tile[]).concat(...last));
  }
  const pages: Page[] = [];
  const left: string[] = [];
  lists.forEach((tiles, index) => {
    // A page is left for each room that comes after.
    const room = MAX_PAGES - pages.length - (lists.length - index - 1);
    const laid: Tile[][] =
      format === 'adaptive'
        ? chunks(tiles)
        : flow(tiles, GRIDS[format]).map((page) =>
            page.map((placed) => {
              const tile: Tile & { rank?: number } = { ...placed };
              delete tile.rank;
              return tile;
            }),
          );
    laid.slice(0, room).forEach((page) => pages.push({ tiles: page }));
    for (const page of laid.slice(room)) for (const tile of page) left.push(tile.entity_id!);
  });
  return { pages: pages.length > 0 ? pages : [{ tiles: [] }], left };
}
