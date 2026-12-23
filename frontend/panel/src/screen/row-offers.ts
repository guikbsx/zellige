// What the row of actions of a screen is offered, and what each action is called (specs/006,
// FR-003 and FR-004): what goes with the rooms of the screen first, the rest of the house apart.
// Pure functions of what the editor follows.
import { domainOf } from '@zellige/shared/domains';
import { nameOf } from '@zellige/shared/draw/shown';
import type { Hass } from '@zellige/shared/hass';
import type { Rooms, RowAction } from '@zellige/shared/layout';
import type { PlainKey, Say } from '@zellige/shared/strings';
import type { Catalog, CatalogEntity } from '@zellige/shared/websocket/catalog-subscribe';

import { ACTION_DOMAINS, allowedEntity, targetsOf } from '../foundations';
import { defaultIcon } from './devices';

export interface RowInput {
  hass: Hass | undefined;
  catalog: Catalog | undefined;
  rooms: Rooms | undefined;
  /** The rooms of the screen: none, the whole house. */
  areas: readonly string[];
  row: RowAction[];
}

export interface Offers {
  /** What goes with the rooms of the screen, and what is of no room. */
  near: Array<{ action: RowAction }>;
  elsewhere: Array<{ action: RowAction }>;
}

/** Two actions are the same when they do the same thing: a row never holds one twice. */
export const actionKey = ({ kind, entity_id }: RowAction) => `${kind}:${entity_id ?? ''}`;

const ORDER = ['scene', 'script', 'automation', 'button', 'input_button'];

export function offersOf({ hass, catalog, rooms, areas, row }: RowInput): Offers {
  const states = hass?.states;
  const taken = new Set(row.map(actionKey));
  const reaches = (kind: RowAction['kind']) =>
    targetsOf({ kind }, rooms, states, areas).length > 0 ? [{ action: { kind } }] : [];
  const entities = (catalog?.entities ?? [])
    .filter(({ entity_id, why }) => {
      if (!ACTION_DOMAINS.includes(domainOf(entity_id))) return false;
      // What Home Assistant hides or keeps for the settings of a device is not offered.
      if (why === 'hidden' || why === 'config') return false;
      const state = states?.[entity_id];
      return !!state && allowedEntity(entity_id, state.attributes.device_class);
    })
    .sort((one, other) => one.name.localeCompare(other.name, hass?.language));
  const near = (entity: CatalogEntity) =>
    areas.length === 0 || entity.area_id === null || areas.includes(entity.area_id);
  const of = (list: CatalogEntity[], ...domains: string[]) =>
    list
      .filter((entity) => domains.includes(domainOf(entity.entity_id)))
      .sort(
        (one, other) =>
          ORDER.indexOf(domainOf(one.entity_id)) - ORDER.indexOf(domainOf(other.entity_id)),
      )
      .map(({ entity_id }) => ({ action: { kind: 'entity' as const, entity_id } }));
  const here = entities.filter(near);
  const away = entities.filter((entity) => !near(entity));
  const free = ({ action }: { action: RowAction }) => !taken.has(actionKey(action));
  return {
    near: [
      ...reaches('lights'),
      ...of(here, 'scene'),
      ...reaches('covers_open'),
      ...reaches('covers_close'),
      ...of(here, 'script'),
      ...of(here, 'automation'),
      ...of(here, 'button', 'input_button'),
      ...reaches('media_pause'),
    ].filter(free),
    elsewhere: [
      ...of(away, 'scene'),
      ...of(away, 'script'),
      ...of(away, 'automation'),
      ...of(away, 'button', 'input_button'),
    ].filter(free),
  };
}

const FIXED: Record<string, { name: PlainKey; icon: string }> = {
  lights: { name: 'editor_row_lights', icon: 'power' },
  covers_open: { name: 'editor_row_covers_open', icon: 'cover-shutter-open' },
  covers_close: { name: 'editor_row_covers_close', icon: 'cover-shutter' },
  media_pause: { name: 'editor_row_pause', icon: 'media-pause' },
};

/** What an action is called in the editor: the name it was given, else what it does. */
export function actionName({ hass, catalog }: RowInput, action: RowAction, say: Say): string {
  if (action.name) return action.name;
  const fixed = FIXED[action.kind];
  if (fixed) return say(fixed.name);
  const id = action.entity_id ?? '';
  const state = hass?.states?.[id];
  if (state) return nameOf(hass!, state);
  return catalog?.entities.find((entity) => entity.entity_id === id)?.name ?? id;
}

export function actionIcon(hass: Hass | undefined, action: RowAction): string {
  if (action.icon) return action.icon;
  const fixed = FIXED[action.kind];
  if (fixed) return fixed.icon;
  const entity_id = action.entity_id ?? '';
  return defaultIcon(hass, { size: 'small', kind: 'entity', entity_id });
}

const ENTITY_WORDS: Record<string, PlainKey> = {
  scene: 'editor_row_kind_scene',
  script: 'editor_row_kind_script',
  automation: 'editor_row_kind_automation',
  button: 'editor_row_kind_button',
  input_button: 'editor_row_kind_button',
};

/** The line under the name of an action: what kind it is, or what it reaches. */
export function actionWord(action: RowAction, areas: readonly string[]): PlainKey {
  switch (action.kind) {
    case 'lights':
      if (areas.length === 0) return 'editor_row_kind_lights_house';
      return areas.length === 1 ? 'editor_row_kind_lights_room' : 'editor_row_kind_lights_rooms';
    case 'covers_open':
    case 'covers_close':
      return 'editor_row_kind_covers';
    case 'media_pause':
      return 'editor_row_kind_music';
    default:
      return ENTITY_WORDS[domainOf(action.entity_id ?? '')] ?? 'editor_row_kind_button';
  }
}
