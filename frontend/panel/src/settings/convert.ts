// A screen that takes another format (specs/004-screen-formats, FR-008): every page of it. What
// has no room there is told apart, so that the person is asked before anything leaves; the screen
// given is left as it was.
import { convertTiles, formatOf } from '@zellige/shared/formats';
import type { Format, Screen, Tile } from '@zellige/shared/layout';

export interface Converted {
  screen: Screen;
  /** The tiles of its pages that the new format has no room for. */
  left: Tile[];
}

export function convertScreen(screen: Screen, to: Format): Converted {
  const from = formatOf(screen);
  const pages = screen.pages.map((page) => convertTiles(page.tiles, from, to));
  return {
    screen: { ...screen, format: to, pages: pages.map(({ kept }) => ({ tiles: kept })) },
    left: pages.flatMap((page) => page.left),
  };
}
