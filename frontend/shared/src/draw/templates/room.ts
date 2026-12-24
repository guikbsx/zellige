// The tile of a room, on the page « Maison » (FR-020): what is lit there and
// how warm it is. A touch shows the screen of that room.
import type { Hass, HassState } from '../../hass';
import { roomsOf, type Rooms, type Screen, type Tile } from '../../layout';
import type { Say } from '../../strings';

import { lightsOn, scopeOfRooms } from '../rooms';
import type { Shown } from '../shown';
import { type Figure, NOTHING, type View } from './types';

/** As the mockups write a temperature: the degree sign as large as the number. */
export function degrees(written: string): Figure {
  const digits = /^(.*\d)\s*°/.exec(written)?.[1];
  return { value: digits === undefined ? written : `${digits}°`, unit: '' };
}

export function reading(hass: Hass, state: HassState): Figure | undefined {
  if (state.state === 'unavailable' || state.state === 'unknown') return undefined;
  const written = hass.formatEntityState?.(state) ?? state.state;
  // The unit of a large figure is written small; the degree stays against its number.
  const unit = state.attributes.unit_of_measurement;
  if (typeof unit === 'string' && unit && !unit.startsWith('°') && written.endsWith(unit)) {
    return { value: written.slice(0, -unit.length).trim(), unit };
  }
  return degrees(written);
}

/** What the room says about its lights, with the words of the header of a room. */
export function lightsWord(count: number, text: Say) {
  if (count === 0) return text('wall_all_off');
  return `${count} ${text(count === 1 ? 'wall_light_on' : 'wall_lights_on')}`;
}

export interface Room {
  hass: Hass;
  tile: Tile;
  rooms: Rooms | undefined;
  /** The screen of the room the tile leads to; missing when it was deleted. */
  target: Screen | undefined;
  text: Say;
}

export function room({ hass, tile, rooms, target, text }: Room): Shown {
  const icon = tile.icon ?? 'home';
  if (!target) {
    return {
      name: tile.name ?? '',
      word: text('wall_missing_room'),
      icon,
      unavailable: true,
      view: NOTHING,
    };
  }
  const areas = roomsOf(target);
  // A screen without a room has no lights of its own to count here.
  const lit = areas.length > 0 ? lightsOn(hass.states, rooms, scopeOfRooms(areas)) : [];
  const sensor = target.header.temperature ? hass.states?.[target.header.temperature] : undefined;
  const figure = sensor && reading(hass, sensor);
  const view: View = {
    word: rooms && areas.length > 0 ? lightsWord(lit.length, text) : '',
    // A neutral tile says that everything is off.
    quiet: lit.length === 0,
    active: lit.length > 0,
    tap: 'visit',
    circle: 'visit',
    chevron: true,
    sheet: false,
    action: { label: target.name, icon },
  };
  if (figure) {
    view.figure = figure;
    view.reading = true;
  }
  return { name: tile.name || target.name, word: view.word, icon, unavailable: false, view };
}
