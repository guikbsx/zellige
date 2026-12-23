// What the generated « Maison » says of each room (specs/006-home-screens, FR-020 to FR-024),
// and the screen composed for a room that has none.
import { guarded, drawing } from '@zellige/shared/draw/templates/cover';
import { temperature } from '@zellige/shared/draw/templates/climate';
import { degrees } from '@zellige/shared/draw/templates/room';
import { playing } from '@zellige/shared/draw/templates/media';
import { nameOf, nameOnPage } from '@zellige/shared/draw/shown';
import { domainOf } from '@zellige/shared/domains';
import type { Hass, HassState } from '@zellige/shared/hass';
import { iconName } from '@zellige/shared/icons';
import { pagesFor } from '@zellige/shared/home';
import { HOME_SCREEN_ID, type Format, type Rooms, type Screen } from '@zellige/shared/layout';
import type { PlainKey, Say } from '@zellige/shared/strings';
import type { HomeRoom } from '@zellige/shared/websocket/home-subscribe';

/** « Maison » as a screen: the colour of the installation, mode auto, asleep after a minute. */
export const houseScreen = (name: string): Screen => ({
  id: HOME_SCREEN_ID,
  name,
  area_ids: [],
  format: 'square',
  color: null,
  mode: 'auto',
  sleep_after: 60,
  header: { temperature: null, humidity: null, third: null },
  pages: [],
});

/** The screen composed for a room that has none, with its recommended devices (FR-024). */
export function composedScreen(room: HomeRoom, format: Format, own: Screen): Screen {
  return {
    id: `_room:${room.area_id}`,
    name: room.name,
    area_ids: [room.area_id],
    format,
    color: null,
    mode: own.mode,
    sleep_after: own.sleep_after,
    header: { temperature: room.temperature, humidity: null, third: null },
    pages: pagesFor([room], format).pages,
  };
}

/** « Alix et Sam sont là », the line of the header where there is room for it (FR-021). */
export function whoIsHome(hass: Hass | undefined, rooms: Rooms | undefined, text: Say): string {
  if (!hass || !rooms) return '';
  const names = rooms.persons
    .map((id) => hass.states?.[id])
    .filter((state) => state?.state === 'home')
    .map((state) => nameOf(hass, state!));
  if (names.length === 0) return text('wall_nobody_home');
  if (names.length === 1) return text('wall_here_one', { name: names[0]! });
  return text('wall_here_many', {
    names: names.slice(0, -1).join(', '),
    last: names[names.length - 1]!,
  });
}

/** The temperature of a room as it is written, when its sensor says one. */
export function temperatureOf(hass: Hass | undefined, id: string | null): string {
  const state = id ? hass?.states?.[id] : undefined;
  if (!hass || !state || state.state === 'unavailable' || state.state === 'unknown') return '';
  return degrees(hass.formatEntityState?.(state) ?? state.state).value;
}

const within = <Item extends { area_id: string | null }>(list: Item[] | undefined, area: string) =>
  (list ?? []).filter((one) => one.area_id === area);

/** The lights of a room, and those that are on. */
export function lightsOf(hass: Hass | undefined, rooms: Rooms | undefined, area: string) {
  const all = within(rooms?.lights, area).map((one) => one.entity_id);
  const on = all.filter((id) => hass?.states?.[id]?.state === 'on');
  const off = all.filter((id) => hass?.states?.[id]?.state === 'off');
  return { all, on, off };
}

/** One line of a card or a warning of a section. */
export interface Line {
  icon: string;
  words: string;
  warning?: boolean;
}

const OPEN_WORDS: Record<string, PlainKey> = {
  window: 'wall_window_open',
  door: 'wall_door_open',
  garage_door: 'wall_garage_open',
};

const OPEN_ICONS: Record<string, string> = {
  window: 'window-open',
  door: 'door-open',
  garage_door: 'garage-open',
};

const STILL = ['unavailable', 'unknown'];

/**
 * What is worth saying of a room, what is wrong first: an opening that stands open, a door
 * that is not locked, a garage or a gate that is not closed, a device that does not answer;
 * then the music, water that runs, a shutter, a lock, the heating. A card says the first two.
 */
export function linesOf(
  hass: Hass | undefined,
  rooms: Rooms | undefined,
  room: HomeRoom,
  text: Say,
): Line[] {
  if (!hass) return [];
  const stateOf = (id: string): HassState | undefined => hass.states?.[id];
  const named = (state: HassState) => nameOnPage(hass, state, room.name);
  const said = (state: HassState) =>
    `${named(state)} ${(hass.formatEntityState?.(state) ?? state.state).toLowerCase()}`;
  const wrong: Line[] = [];
  const fine: Line[] = [];

  const open = within(rooms?.openings, room.area_id)
    .map((one) => stateOf(one.entity_id))
    .filter((state) => state?.state === 'on') as HassState[];
  if (open.length > 0) {
    const kind = String(open[0]!.attributes.device_class);
    wrong.push({
      icon: OPEN_ICONS[kind] ?? 'door-open',
      words:
        open.length === 1
          ? text(OPEN_WORDS[kind] ?? 'wall_something_open')
          : `${open.length} ${text('wall_open_many')}`,
      warning: true,
    });
  }

  const locks = within(rooms?.locks, room.area_id)
    .map((one) => stateOf(one.entity_id))
    .filter((state) => state && STILL.indexOf(state.state) < 0) as HassState[];
  for (const lock of locks.filter((state) => state.state !== 'locked')) {
    wrong.push({ icon: 'lock-open', words: said(lock), warning: true });
  }

  const covers = within(rooms?.covers, room.area_id)
    .map((one) => stateOf(one.entity_id))
    .filter((state) => state && STILL.indexOf(state.state) < 0) as HassState[];
  const ajar = covers.filter((state) => guarded('cover', state) && state.state !== 'closed');
  for (const cover of ajar) {
    wrong.push({ icon: drawing(cover, true), words: said(cover), warning: true });
  }

  for (const { entity_id } of room.devices) {
    const state = stateOf(entity_id);
    if (state?.state !== 'unavailable') continue;
    wrong.push({
      icon: 'warning',
      words: `${named(state)} ${text('wall_unavailable').toLowerCase()}`,
      warning: true,
    });
  }

  if (
    within(rooms?.players, room.area_id).some((one) => playing(stateOf(one.entity_id)?.state ?? ''))
  ) {
    fine.push({ icon: 'media-speaker', words: text('wall_music_playing') });
  }
  for (const { entity_id } of room.devices) {
    const state = stateOf(entity_id);
    if (domainOf(entity_id) === 'valve' && state?.state === 'open') {
      fine.push({ icon: drawing(state, true), words: said(state) });
    }
  }
  const shutter = covers.find((state) => !guarded('cover', state));
  if (shutter) {
    fine.push({ icon: drawing(shutter, shutter.state !== 'closed'), words: said(shutter) });
  }
  const locked = locks.find((state) => state.state === 'locked');
  if (locked) fine.push({ icon: 'lock', words: said(locked) });
  for (const { entity_id } of room.devices) {
    const state = stateOf(entity_id);
    if (domainOf(entity_id) !== 'climate' || !state || state.state === 'off') continue;
    const target = state.attributes.temperature;
    if (typeof target !== 'number' || STILL.indexOf(state.state) >= 0) continue;
    fine.push({
      icon: iconName('climate'),
      words: `${named(state)} ${temperature(hass, state, target).value}`,
    });
    break;
  }
  return wrong.concat(fine);
}
