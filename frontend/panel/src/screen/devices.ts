// What the editor says of a tile and of its device (name, icon, whether it is lit), and the
// count of devices that wait to be placed. The list of the devices to add is the search
// (search/search.ts).
import { NOTHING_ON_ITS_WAY } from '@zellige/shared/draw/commands';
import { WHAT_ICON, WHAT_NAME } from '@zellige/shared/energy/words';
import { nameOf, shownDevice } from '@zellige/shared/draw/shown';
import { DOMAINS, domainOf } from '@zellige/shared/domains';
import type { Hass } from '@zellige/shared/hass';
import { iconName } from '@zellige/shared/icons';
import type { Screen, Tile } from '@zellige/shared/layout';
import { roomsOf } from '@zellige/shared/layout';
import type { PlainKey, Say } from '@zellige/shared/strings';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

import { placedEntities } from './edits';

export const CHUNK = 50;

/** The name Home Assistant gives a device: what the wall shows when the tile has no name. */
export function homeAssistantName(hass: Hass | undefined, tile: Tile, catalog?: Catalog): string {
  const id = tile.entity_id ?? '';
  const state = hass?.states?.[id];
  if (state) return nameOf(hass!, state);
  return catalog?.entities.find((entity) => entity.entity_id === id)?.name ?? id;
}

export function tileName(hass: Hass | undefined, tile: Tile, catalog?: Catalog): string {
  return tile.name || homeAssistantName(hass, tile, catalog);
}

/**
 * The icon a tile is drawn with when it has none of its own: what the wall draws for it, state
 * included (a lock that is open is not the icon of a lock that is closed).
 */
export function defaultIcon(hass: Hass | undefined, tile: Tile): string {
  if (tile.kind === 'screen') return 'home';
  if (tile.kind === 'energy') return WHAT_ICON[tile.what!];
  const id = tile.entity_id ?? '';
  if (!hass?.states?.[id]) return iconName(domainOf(id), undefined);
  const bare: Tile = { ...tile };
  delete bare.icon;
  const { icon } = shownDevice({
    hass,
    tile: bare,
    commands: NOTHING_ON_ITS_WAY,
    level: undefined,
    localize: undefined,
  });
  return icon;
}

/** Whether the wall lights the circle of this tile now: an action never is « on ». */
export function isLit(hass: Hass | undefined, tile: Tile): boolean {
  if (tile.kind !== 'entity' || !hass?.states?.[tile.entity_id ?? '']) return false;
  const { view } = shownDevice({
    hass,
    tile,
    commands: NOTHING_ON_ITS_WAY,
    level: undefined,
    localize: undefined,
  });
  return view.active && !view.go;
}

/** « Show 3 more », for a list cut short. */
export const moreText = (say: Say, count: number): string =>
  count === 1 ? say('editor_screen_more_one') : say('editor_screen_more', { count });

/** What it takes to say what a tile is called. */
export interface Names {
  hass: Hass | undefined;
  catalog: Catalog | undefined;
  /** The screens there are, for the name of the room that a tile leads to. */
  screens: Screen[];
  say: (key: PlainKey) => string;
}

/** The name a tile has in the editor: the one written on it, or the one its device has. */
export function labelOf(tile: Tile, { hass, catalog, screens, say }: Names): string {
  if (tile.kind === 'entity') return tileName(hass, tile, catalog);
  if (tile.name) return tile.name;
  if (tile.kind === 'energy') return say(WHAT_NAME[tile.what!]);
  return screens.find((other) => other.id === tile.screen_id)?.name ?? '';
}

/** Only read or looked after, and added by hand: none of them waits for a tile. */
const BY_HAND = ['sensor', 'binary_sensor', 'counter', 'update'];

/** The devices of the rooms of the screen that have no tile yet, hidden ones apart. */
export function unplacedCount(screen: Screen, catalog: Catalog | undefined): number {
  const placed = placedEntities(screen);
  const rooms = roomsOf(screen);
  return (catalog?.entities ?? []).filter(
    (entity) =>
      entity.area_id !== null &&
      rooms.includes(entity.area_id) &&
      entity.why !== 'hidden' &&
      !placed.has(entity.entity_id) &&
      domainOf(entity.entity_id) in DOMAINS &&
      BY_HAND.indexOf(domainOf(entity.entity_id)) < 0,
  ).length;
}
