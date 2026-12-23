// The pages a panel can be turned through (FR-019): those of the screen it shows (contracts/
// wall.md, 1). On an adaptive screen, each of them takes as many pages of the window as its tiles
// need (specs/004-screen-formats). « Maison » is no page of a screen (specs/006, FR-020).
import { flow, formatOf, homeTilesOf, type Grid } from '../formats';
import type { HomePage, Layout, PlacedTile, Screen, Tile } from '../layout';

import { geometryOf } from './geometry';

export interface WallPage {
  /** Stays the same while the page is shown, so its tiles are kept. */
  key: string;
  kind: 'screen' | 'home';
  /** The room the page belongs to; on « Maison », the room of this panel. */
  screen: Screen;
  tiles: PlacedTile[];
  /** On « Maison » only: the weather of its header (`null`: the first the house has). */
  weather?: string | null;
  /** For a page of the screen, its number, from 1. */
  number?: number;
  /** For a page of an adaptive screen, the key its windows share. */
  source?: string;
}

/** A page of a screen, before it is laid out. */
type SourcePage = Omit<WallPage, 'tiles' | 'source'> & { tiles: Tile[] };

/**
 * A page as a window shows it: as it is on a grid; on an adaptive screen, over as many pages of
 * the window's grid as its tiles take, in their order. Without a grid, that of 480 × 480.
 */
export function windowsOf(page: SourcePage, grid: Grid = geometryOf('adaptive')): WallPage[] {
  // The tiles of a screen with a grid have their place.
  if (formatOf(page.screen) !== 'adaptive') return [page as WallPage];
  return flow(page.tiles, grid).map((tiles, at) => ({
    ...page,
    key: at === 0 ? page.key : `${page.key}/${at}`,
    source: page.key,
    tiles,
  }));
}

/** The pages of a screen, as the wall turns through them (« Maison » is not one of them). */
export function screenPages(shown: Screen, grid?: Grid): WallPage[] {
  const pages: WallPage[] = [];
  shown.pages.forEach((page, index) => {
    const source: SourcePage = {
      key: `${shown.id}:${index}`,
      kind: 'screen',
      screen: shown,
      tiles: page.tiles,
      number: index + 1,
    };
    pages.push(...windowsOf(source, grid));
  });
  return pages;
}

/**
 * The pages of `shown` followed by the page « Maison » of 0.3.0, for the preview of the editor
 * until it draws the generated « Maison ». `own` is the screen of the panel.
 *
 * @deprecated specs/006: the wall uses `screenPages`; the server sends no such page any more.
 */
export function pagesOf(layout: Layout, own: Screen, shown: Screen, grid?: Grid): WallPage[] {
  const pages = screenPages(shown, grid);
  // Another room that is visited has its own pages and no « Maison ».
  if (shown.id !== own.id) return pages;
  const { weather } = layout.home;
  const shared = { weather, tiles: homeTilesOf(layout.home, formatOf(own)) };
  const home = homeSource(own, own.home ?? shared);
  if (home.tiles.length > 0) pages.push(...windowsOf(home, grid));
  return pages;
}

function homeSource(own: Screen, home: HomePage): SourcePage {
  // A panel hides its own room there, which the button above leads back to.
  const tiles = home.tiles.filter((tile) => !(tile.kind === 'screen' && tile.screen_id === own.id));
  return { key: 'home', kind: 'home', screen: own, tiles, weather: home.weather };
}

/**
 * The page « Maison » of 0.3.0 alone, for the same preview: the first of the window, when an
 * adaptive one takes several.
 *
 * @deprecated with `pagesOf`.
 */
export const homePageOf = (own: Screen, home: HomePage, grid?: Grid): WallPage =>
  windowsOf(homeSource(own, home), grid)[0]!;

/** One tile of one page: the same place, size and device; on an adaptive page, the same rank. */
export function keyOf(page: WallPage, tile: Tile & { rank?: number }) {
  const where =
    tile.rank === undefined
      ? `${page.key} ${tile.col} ${tile.row}`
      : `${page.source ?? page.key} #${tile.rank}`;
  return `${where} ${tile.size} ${tile.entity_id ?? tile.screen_id ?? tile.kind}`;
}
