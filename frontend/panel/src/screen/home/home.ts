// The page « Maison » of the open screen (FR-037 to FR-039): the shared page of the house, or
// the page that this screen has for itself. The editor draws and changes it with the same views
// as a page of the screen, which it gets by showing the page as the only page of a copy of the
// screen; a gesture on it is written on the screen when the page is its own, on the shared page
// when it is not. Each format has its shared page, which is the square one until it is written
// (specs/004-screen-formats).
import { DOMAINS, domainOf } from '@zellige/shared/domains';
import { formatOf, homeTilesOf, type Grid } from '@zellige/shared/formats';
import type { Format, HomePage, Screen, SharedHome, Size, Tile } from '@zellige/shared/layout';

import { LIGHTS_OFF } from '../../pickers/refs';
import { largestFit, offered } from '../../place';
import type { Saver, Target } from '../../saving';

/** What the saver calls the shared page. */
export const SHARED: Target = { kind: 'home' };

/** A room takes one place, or two side by side (FR-037). */
export const ROOM_SIZES: readonly Size[] = ['small', 'medium'];

// The same object for the same page: what draws it is not drawn again for nothing.
const PAGES = new WeakMap<SharedHome, Map<Format, HomePage>>();

/** The shared page of a format, as a page of its own. */
export function homeViewOf(shared: SharedHome, format: Format): HomePage {
  if (format === 'square') return shared;
  let pages = PAGES.get(shared);
  if (!pages) PAGES.set(shared, (pages = new Map()));
  let page = pages.get(format);
  if (!page) {
    pages.set(format, (page = { weather: shared.weather, tiles: homeTilesOf(shared, format) }));
  }
  return page;
}

/** Whether the shared page of a format has been written: until then it follows the square one. */
export const isWritten = (shared: SharedHome | undefined, format: Format): boolean =>
  format !== 'square' && shared?.formats?.[format] !== undefined;

/** The page « Maison » that the screen shows: its own, or the shared one of its format. */
export function shownHome(saver: Saver, screen: Screen): HomePage | undefined {
  if (screen.home) return screen.home;
  const shared = saver.current<SharedHome>(SHARED);
  return shared && homeViewOf(shared, formatOf(screen));
}

/** The screen with the page as its only page: what draws and changes a page works on it. */
export const asScreen = (screen: Screen, home: HomePage): Screen => ({
  ...screen,
  pages: [{ tiles: home.tiles }],
});

/**
 * A gesture on the page. `change` gets the page and the screen it is shown on and gives the
 * next page. False when the saver refuses it (no connection, a change elsewhere).
 */
export function editHome(
  saver: Saver,
  target: Target,
  change: (home: HomePage, screen: Screen) => HomePage,
): boolean {
  const own = saver.current<Screen>(target);
  if (!own) return false;
  if (own.home) {
    return saver.edit<Screen>(target, (copy) => ({
      ...copy,
      home: change(copy.home ?? own.home!, copy),
    }));
  }
  const shared = saver.current<SharedHome>(SHARED);
  if (!shared) return false;
  const format = formatOf(own);
  const before = homeViewOf(shared, format);
  const after = change(before, own);
  // The weather is the same for every format: it alone does not make a format write its page.
  const moved = after.tiles !== before.tiles;
  return saver.edit<SharedHome>(
    SHARED,
    (copy) => {
      const next = { ...copy, weather: after.weather };
      if (!moved) return next;
      if (format === 'square') return { ...next, tiles: after.tiles };
      return { ...next, formats: { ...copy.formats, [format]: { tiles: after.tiles } } };
    },
    moved ? format : undefined,
  );
}

/** A gesture that works on the tiles, as it does on a page of the screen. */
export const editTiles = (
  saver: Saver,
  target: Target,
  next: (screen: Screen) => Screen,
): boolean =>
  editHome(saver, target, (home, screen) => ({
    ...home,
    tiles: next(asScreen(screen, home)).pages[0]?.tiles ?? home.tiles,
  }));

/**
 * The tile that goes on the page for `what`, on the first place where the largest of the sizes
 * given, from the proposed one down, fits. Nothing when the page has no place left.
 */
export function newHomeTile(
  grid: Grid,
  tiles: Tile[],
  what: Pick<Tile, 'kind' | 'entity_id' | 'screen_id'>,
  allowed: readonly Size[],
  proposed: Size,
): Tile | undefined {
  const fit = largestFit(grid, tiles, allowed, proposed);
  return fit ? { ...fit.spot, size: fit.size, ...what } : undefined;
}

/** The tile that « + » in the choice « Scene or action » puts on the page, when a place is left. */
export function homeTileFor(grid: Grid, tiles: Tile[], ref: string): Tile | undefined {
  if (ref === LIGHTS_OFF) {
    return newHomeTile(grid, tiles, { kind: 'lights_off' }, ['small'], 'small');
  }
  const domain = DOMAINS[domainOf(ref)];
  return newHomeTile(
    grid,
    tiles,
    { kind: 'entity', entity_id: ref },
    offered(domain?.sizes ?? ['small']),
    domain?.proposed ?? 'small',
  );
}

/**
 * The screens that show what a gesture here changes, this one first: those without a page of
 * their own whose format is this one, and, from the square page, those of a format that has not
 * written its own.
 */
export function sharedBy(screens: Screen[], own: Screen, shared?: SharedHome): Screen[] {
  if (own.home) return [];
  const format = formatOf(own);
  const follows = (other: Screen) =>
    formatOf(other) === format || (format === 'square' && !isWritten(shared, formatOf(other)));
  return [
    own,
    ...screens.filter((screen) => screen.id !== own.id && !screen.home && follows(screen)),
  ];
}
