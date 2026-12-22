// The page « Maison » of the open screen (FR-037 to FR-039): the shared page of the house, or
// the page that this screen has for itself. The editor draws and changes it with the same views
// as a page of the screen, which it gets by showing the page as the only page of a copy of the
// screen; a gesture on it is written on the screen when the page is its own, on the shared page
// when it is not.
import { DOMAINS, domainOf } from '@zellige/shared/domains';
import type { HomePage, Screen, Size, Tile } from '@zellige/shared/layout';

import { LIGHTS_OFF } from '../../pickers/refs';
import { largestFit } from '../../place';
import type { Saver, Target } from '../../saving';

/** What the saver calls the shared page. */
export const SHARED: Target = { kind: 'home' };

/** A room takes one place, or two side by side (FR-037). */
export const ROOM_SIZES: readonly Size[] = ['small', 'medium'];

/** The page « Maison » that the screen shows: its own, or the shared one as the saver holds it. */
export const shownHome = (saver: Saver, screen: Screen): HomePage | undefined =>
  screen.home ?? saver.current<HomePage>(SHARED);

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
  return saver.edit<HomePage>(SHARED, (copy) => change(copy, own));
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
  tiles: Tile[],
  what: Pick<Tile, 'kind' | 'entity_id' | 'screen_id'>,
  allowed: readonly Size[],
  proposed: Size,
): Tile | undefined {
  const fit = largestFit(tiles, allowed, proposed);
  return fit ? { ...fit.spot, size: fit.size, ...what } : undefined;
}

/** The tile that « + » in the choice « Scene or action » puts on the page, when a place is left. */
export function homeTileFor(tiles: Tile[], ref: string): Tile | undefined {
  if (ref === LIGHTS_OFF) return newHomeTile(tiles, { kind: 'lights_off' }, ['small'], 'small');
  const domain = DOMAINS[domainOf(ref)];
  return newHomeTile(
    tiles,
    { kind: 'entity', entity_id: ref },
    domain?.sizes ?? ['small'],
    domain?.proposed ?? 'small',
  );
}

/** The screens that show the shared page, this one first: those that have no page of their own. */
export const sharedBy = (screens: Screen[], own: Screen): Screen[] =>
  own.home ? [] : [own, ...screens.filter((screen) => screen.id !== own.id && !screen.home)];
