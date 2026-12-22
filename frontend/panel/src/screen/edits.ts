// What a gesture does to a screen, as functions that give the next one and never change the
// one they are given: the saver hands them its copy (saving.ts, `edit`). A tile keeps every
// field it has, those the editor does not show included (FR-059).
import type { PlacedTile, Screen, Tile } from '@zellige/shared/layout';

const withPage = (screen: Screen, page: number, tiles: Tile[]): Screen => ({
  ...screen,
  pages: screen.pages.map((one, at) => (at === page ? { ...one, tiles } : one)),
});

// Placed: the grid editor works on screens with a grid, an adaptive one is ordered elsewhere.
export const tilesOf = (screen: Screen | undefined, page: number): PlacedTile[] =>
  (screen?.pages[page]?.tiles ?? []) as PlacedTile[];

export const setTiles = withPage;

/** The entities placed on the pages of the screen: a device is placed once (FR-030). */
export function placedEntities(screen: Screen): Set<string> {
  const ids = new Set<string>();
  for (const page of screen.pages) {
    for (const tile of page.tiles) if (tile.entity_id) ids.add(tile.entity_id);
  }
  return ids;
}

/** Changes the fields of one tile; a field given as `undefined` is taken off it. */
export function patchTile(
  screen: Screen,
  page: number,
  index: number,
  patch: { [Field in keyof Tile]?: Tile[Field] | undefined },
): Screen {
  const tiles = tilesOf(screen, page).map((tile, at) => {
    if (at !== index) return tile;
    const next: Record<string, unknown> = { ...tile, ...patch };
    for (const [field, value] of Object.entries(patch)) {
      if (value === undefined) delete next[field];
    }
    return next as unknown as Tile;
  });
  return withPage(screen, page, tiles);
}

export function removeTile(screen: Screen, page: number, index: number): Screen {
  return withPage(
    screen,
    page,
    tilesOf(screen, page).filter((_, at) => at !== index),
  );
}

export function appendTile(screen: Screen, page: number, tile: Tile): Screen {
  return withPage(screen, page, [...tilesOf(screen, page), tile]);
}

/** A page with nothing on it, after the last one. */
export const appendPage = (screen: Screen): Screen => ({
  ...screen,
  pages: [...screen.pages, { tiles: [] }],
});
