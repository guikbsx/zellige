// The pages a panel can be turned through (FR-019, FR-020): those of the screen
// it shows, then the page « Maison » (contracts/wall.md, 1).
import type { HomePage, Layout, Screen, Tile } from '../layout';

export interface WallPage {
  /** Stays the same while the page is shown, so its tiles are kept. */
  key: string;
  kind: 'screen' | 'home';
  /** The room the page belongs to; on « Maison », the room of this panel. */
  screen: Screen;
  tiles: Tile[];
  /** On « Maison » only: the weather of its header (`null`: the first the house has). */
  weather?: string | null;
}

/** `own` is the screen of this panel; `shown`, the one in front of it. */
export function pagesOf(layout: Layout, own: Screen, shown: Screen): WallPage[] {
  const pages: WallPage[] = shown.pages.map((page, index) => ({
    key: `${shown.id}:${index}`,
    kind: 'screen',
    screen: shown,
    tiles: page.tiles,
  }));
  // Another room that is visited has its own pages and no « Maison »: the button
  // that leads back is the way out.
  if (shown.id !== own.id) return pages;
  // The screen has a « Maison » of its own, or shows the one all the others show.
  const page = homePageOf(own, own.home ?? layout.home);
  if (page.tiles.length > 0) pages.push(page);
  return pages;
}

/** The page « Maison » of the panel of `own`, as that panel draws it (the editor draws it too). */
export function homePageOf(own: Screen, home: HomePage): WallPage {
  // A panel hides its own room there, which the button above leads back to.
  const tiles = home.tiles.filter((tile) => !(tile.kind === 'screen' && tile.screen_id === own.id));
  return { key: 'home', kind: 'home', screen: own, tiles, weather: home.weather };
}

/** One tile of one page: the same place, size and device. */
export const keyOf = (page: WallPage, tile: Tile) =>
  `${page.key} ${tile.col} ${tile.row} ${tile.size} ${tile.entity_id ?? tile.screen_id ?? tile.kind}`;
