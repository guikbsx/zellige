// « Tout éteindre » (FR-015): the lights of the room, or of the whole house on
// the page « Maison ». Never a plug, a heater or a player.
import type { Command } from '../commands';
import type { Hass } from '@zellige/shared/hass';
import type { Rooms, Tile } from '@zellige/shared/layout';
import type { PlainKey, Say } from '@zellige/shared/strings';

import type { Status } from '../commands';
import { lightsOn, type Scope } from '../rooms';
import type { Shown } from '../shown';
import { NOTHING, type View } from './types';

/** The key under which the command of a tile waits: each « Tout éteindre » has its own. */
export const lightsOffKey = (place: string) => `zellige:lights-off ${place}`;

export function turnOff(ids: string[], key: string): Command {
  return {
    entityId: key,
    domain: 'light',
    service: 'turn_off',
    data: { entity_id: ids },
    expected: {},
    done: () => false,
    confirm: (hass: Hass) => ids.every((id) => hass.states?.[id]?.state !== 'on'),
  };
}

const STATUS_TEXT: Record<Status, PlainKey> = {
  sending: 'wall_sending',
  no_reply: 'wall_no_reply',
  failed: 'wall_failed',
};

export interface Place {
  hass: Hass;
  tile: Tile;
  rooms: Rooms | undefined;
  scope: Scope;
  status: Status | undefined;
  /** Where the command of this tile waits (`lightsOffKey`). */
  key: string;
  text: Say;
}

export function lightsOff({ hass, tile, rooms, scope, status, key, text }: Place): Shown {
  const lit = lightsOn(hass.states, rooms, scope);
  const name = tile.name || text('wall_lights_off');
  const command = lit.length > 0 ? turnOff(lit, key) : undefined;
  const view: View = {
    ...NOTHING,
    word: status ? text(STATUS_TEXT[status]) : '',
    go: true,
    action: { label: name, icon: tile.icon ?? 'power' },
  };
  // Something to turn off: a tap does it. Nothing lit: a tap changes nothing.
  if (command) view.tap = view.circle = command;
  return { name, word: view.word, icon: tile.icon ?? 'power', unavailable: false, view };
}
