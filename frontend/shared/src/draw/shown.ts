// What a device shows, on its tile and on its full screen: what was asked of it
// while the answer is on its way.
import { domainOf } from '../domains';
import type { Hass, HassState, Localize } from '../hass';
import { iconName } from '../icons';
import type { Tile } from '../layout';
import { type PlainKey, sayer } from '../strings';

import type { Status, Waiting } from './commands';
import { withoutRoom } from './room-name';
import { templateFor } from './templates';
import { type Context, NOTHING, type View } from './templates/types';

/** What a tile or a capsule says while its command waits, or when it failed. */
export const STATUS_TEXT: Record<Status, PlainKey> = {
  sending: 'wall_sending',
  no_reply: 'wall_no_reply',
  failed: 'wall_failed',
};

export interface Shown {
  name: string;
  word: string;
  icon: string;
  unavailable: boolean;
  view: View;
  /** Nothing without a device that answers. */
  context?: Context;
}

export { NOTHING };

export function nameOf(hass: Hass, state: HassState): string {
  const written = hass.formatEntityName?.(state, [{ type: 'device' }, { type: 'entity' }], {
    separator: ' ',
  });
  const friendly = state.attributes.friendly_name as string | undefined;
  // As Home Assistant does for an entity without a name.
  return written || friendly || state.entity_id.split('.')[1]!.replace(/_/g, ' ');
}

interface Device {
  hass: Hass;
  tile: Tile;
  commands: Waiting;
  level: number | undefined;
  localize: Localize | undefined;
  /** The name of the room of the page; none on « Maison ». */
  room?: string | undefined;
  /** What the full screen asked for, and where the page is: for the sheets. */
  extra?: Pick<Context, 'data' | 'area' | 'cleans'>;
}

/** A device of the room of the page is told without its name (specs/005, FR-004). */
export function nameOnPage(hass: Hass, state: HassState, room: string | undefined): string {
  const name = nameOf(hass, state);
  if (!room || hass.formatEntityName?.(state, [{ type: 'area' }]) !== room) return name;
  return withoutRoom(name, room);
}

export function shownDevice(device: Device): Shown {
  const { hass, tile, commands, level, localize, room, extra } = device;
  const entityId = tile.entity_id!;
  const domain = domainOf(entityId);
  const { state, status } = commands.view(entityId, hass.states?.[entityId]);
  const drawn = iconName(domain, state?.attributes.device_class as string);
  const name = tile.name || (state && nameOnPage(hass, state, room));
  const written = sayer(() => localize);
  if (!state || state.state === 'unavailable') {
    return {
      name: name || written('wall_missing_device'),
      word: written('wall_unavailable'),
      icon: tile.icon ?? drawn,
      unavailable: true,
      view: NOTHING,
    };
  }
  const context: Context = { hass, entityId, state, level, text: written, ...extra };
  const view = templateFor(domain)(context);
  const word = status ? written(STATUS_TEXT[status]) : view.word;
  // Something is on its way: what was not written is now.
  if (status) {
    view.plain = false;
    view.quiet = false;
    delete view.note;
    delete view.wide;
    delete view.head;
    delete view.over;
    delete view.badge;
  }
  return {
    name: name!,
    word,
    icon: tile.icon ?? view.icon ?? drawn,
    unavailable: false,
    view,
    context,
  };
}
