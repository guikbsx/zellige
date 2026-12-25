// The bar of a screen or of « Maison » (specs/006-home-screens, FR-001 to FR-005; specs/008,
// FR-018): what its capsules say and run. The page draws it, and so the preview of the editor.
import { html, nothing } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import { rowOf, targetsOf } from '../actions';
import { domainOf } from '../domains';
import type { Hass, HassState } from '../hass';
import { iconBody, iconName } from '../icons';
import { FAMILIES, type Family, roomsOf, type RowAction, type Rooms, type Screen } from '../layout';
import type { PlainKey, Say } from '../strings';

import type { Command, Status } from './commands';
import { type Geometry, rowArea } from './geometry';
import { roomName } from './rooms';
import { nameOf, nameOnPage, STATUS_TEXT } from './shown';
import { run } from './templates/action';
import { CLOSE, OPEN } from './templates/cover';
import { PAUSE, playing } from './templates/media';
import { touch } from './touch';

export interface Capsule {
  /** Names it, and what its command waits under. */
  key: string;
  name: string;
  icon: string;
  /** What a press runs; nothing when a press would change nothing. */
  command: Command | undefined;
  /** Its device does not answer: the capsule is greyed. */
  unavailable: boolean;
  /** Its press is for whoever holds the page: a list, a full screen. */
  go?: boolean;
  /** How an event looks, as a class. */
  look?: string;
  /** Said after the name, smaller. */
  note?: string;
  /** The initials of who is at home. */
  people?: string[];
}

/** The icons of the actions Zellige composes; the editor lists them with the same. */
export const ROW_ICONS = {
  lights: 'light-group',
  covers_open: 'cover-shutter-open',
  covers_close: 'cover-shutter',
  media_pause: 'media-pause',
} as const;

export interface Row {
  actions: RowAction[] | null | undefined;
  /** The rooms its actions reach; none: the whole house. */
  areas: readonly string[];
  /** Under what its commands wait: the id of the screen, `_home` for « Maison ». */
  place: string;
}

/** Where the row of a page stands: the square page is drawn by its style, the others say. */
export function rowPlace(box: Geometry) {
  if (box.format === 'square') return { style: undefined };
  const { left, width } = rowArea(box);
  return { style: `left:${left}px;width:${width}px` };
}

const stateOf = (hass: Hass, id: string) => hass.states?.[id];
const answers = (state: HassState | undefined) => !!state && state.state !== 'unavailable';

/** A command on several entities: they wait under the key of the capsule. */
function together(
  key: string,
  ids: string[],
  domain: string,
  service: string,
  reached: (state: string) => boolean,
): Command {
  return {
    entityId: key,
    domain,
    service,
    data: { entity_id: ids },
    expected: {},
    done: () => false,
    confirm: (hass: Hass) => ids.every((id) => reached(hass.states?.[id]?.state ?? 'unavailable')),
  };
}

export const turnOff = (ids: string[], key: string): Command =>
  together(key, ids, 'light', 'turn_off', (state) => state !== 'on');

export const turnOn = (ids: string[], key: string): Command =>
  together(key, ids, 'light', 'turn_on', (state) => state !== 'off');

/**
 * « Tout éteindre », which turns into « Tout allumer » once all is off (FR-002). Renamed by the
 * person, it keeps its name and never turns anything on: its name would then say the opposite.
 */
function lights(hass: Hass, action: RowAction, ids: string[], key: string, text: Say) {
  const lit = ids.filter((id) => stateOf(hass, id)?.state === 'on');
  const dark = ids.filter((id) => stateOf(hass, id)?.state === 'off');
  const lightUp = lit.length === 0 && dark.length > 0 && !action.name;
  return {
    name: action.name || text(lightUp ? 'wall_all_on' : 'wall_lights_off'),
    icon: action.icon ?? ROW_ICONS.lights,
    command: lit.length > 0 ? turnOff(lit, key) : lightUp ? turnOn(dark, key) : undefined,
    unavailable: ids.every((id) => !answers(stateOf(hass, id))),
  };
}

const MOVES = {
  covers_open: {
    service: 'open_cover',
    feature: OPEN,
    name: 'wall_covers_open',
    icon: ROW_ICONS.covers_open,
    reached: ['open', 'opening', 'unavailable'],
  },
  covers_close: {
    service: 'close_cover',
    feature: CLOSE,
    name: 'wall_covers_close',
    icon: ROW_ICONS.covers_close,
    reached: ['closed', 'closing', 'unavailable'],
  },
} as const;

const declares = (state: HassState | undefined, feature: number) => {
  const features = state?.attributes.supported_features;
  return typeof features !== 'number' || (features & feature) !== 0;
};

function covers(hass: Hass, action: RowAction, ids: string[], key: string, text: Say) {
  const move = MOVES[action.kind as keyof typeof MOVES];
  const able = ids.filter((id) => declares(stateOf(hass, id), move.feature));
  if (able.length === 0) return undefined;
  const there = able.filter((id) => answers(stateOf(hass, id)));
  const reached: readonly string[] = move.reached;
  return {
    name: action.name || text(move.name as PlainKey),
    icon: action.icon ?? move.icon,
    command:
      there.length > 0
        ? together(key, there, 'cover', move.service, (state) => reached.indexOf(state) >= 0)
        : undefined,
    unavailable: there.length === 0,
  };
}

function pause(hass: Hass, action: RowAction, ids: string[], key: string, text: Say) {
  const running = ids.filter((id) => {
    const state = stateOf(hass, id);
    return !!state && playing(state.state) && declares(state, PAUSE);
  });
  return {
    name: action.name || text('wall_media_pause'),
    icon: action.icon ?? ROW_ICONS.media_pause,
    command:
      running.length > 0
        ? together(key, running, 'media_player', 'media_pause', (state) => !playing(state))
        : undefined,
    unavailable: ids.every((id) => !answers(stateOf(hass, id))),
  };
}

/** A scene, a script, an automation or a button, run as its tile runs it (FR-003). */
function entity(
  hass: Hass,
  action: RowAction,
  id: string,
  key: string,
  room: string | undefined,
): Omit<Capsule, 'key'> {
  const state = stateOf(hass, id)!;
  const domain = domainOf(id);
  const sent = run(id, state);
  return {
    name: action.name || (room ? nameOnPage(hass, state, room) : nameOf(hass, state)),
    icon: action.icon ?? iconName(domain, state.attributes.device_class as string),
    command: answers(state)
      ? {
          ...sent,
          entityId: key,
          data: { entity_id: id },
          done: () => false,
          confirm: (now: Hass) => {
            const current = now.states?.[id];
            return !!current && current !== state && sent.done(current);
          },
        }
      : undefined,
    unavailable: !answers(state),
  };
}

/**
 * The capsules of the actions of a row, those with something to act on. What `allowedEntity`
 * refuses is never among them, so never run (FR-004); nor is an action whose devices are gone.
 */
export function capsulesOf(
  hass: Hass | undefined,
  rooms: Rooms | undefined,
  row: Row,
  text: Say,
): Capsule[] {
  if (!hass) return [];
  const { areas, place } = row;
  const lit = targetsOf({ kind: 'lights' }, rooms, hass.states, areas);
  const room = areas.length === 1 ? roomName(rooms, areas[0]) : undefined;
  const capsules: Capsule[] = [];
  for (const action of rowOf(row.actions, lit.length > 0)) {
    const key = `zellige:row ${place} ${action.kind} ${action.entity_id ?? ''}`;
    const ids = targetsOf(action, rooms, hass.states, areas);
    if (ids.length === 0) continue;
    const made =
      action.kind === 'entity'
        ? entity(hass, action, ids[0]!, key, room)
        : action.kind === 'lights'
          ? lights(hass, action, ids, key, text)
          : action.kind === 'media_pause'
            ? pause(hass, action, ids, key, text)
            : covers(hass, action, ids, key, text);
    if (made) capsules.push({ key, ...made });
  }
  return capsules;
}

/** Who is at home, as their initials; nothing in a house that knows no one. */
function people(hass: Hass, rooms: Rooms | undefined, text: Say): Capsule[] {
  if (!rooms?.persons.length) return [];
  const home = rooms.persons
    .map((id) => hass.states?.[id])
    .filter((state) => state?.state === 'home')
    .map((state) => nameOf(hass, state!).charAt(0).toUpperCase());
  return [
    {
      key: 'people',
      name: text('wall_who_is_here'),
      icon: 'person',
      people: home,
      go: true,
      command: undefined,
      unavailable: false,
    },
  ];
}

/**
 * The bar of a page: what happens now in front, then the families in the order of the screen
 * (specs/008, FR-018 and FR-019).
 */
export function barOf(
  hass: Hass | undefined,
  rooms: Rooms | undefined,
  row: Row & { order?: readonly Family[] | undefined },
  events: Capsule[],
  text: Say,
): Capsule[] {
  if (!hass) return [];
  const actions = capsulesOf(hass, rooms, row, text);
  const scene = (one: Capsule) => one.key.split(' ')[2] === 'entity';
  const families: Record<Family, Capsule[]> = {
    people: people(hass, rooms, text),
    lights: actions.filter((one) => !scene(one)),
    scenes: actions.filter(scene),
  };
  return events.concat(...(row.order ?? FAMILIES).map((family) => families[family]));
}

/** The bar of a screen, on the page it is drawn on; the editor asks it too. */
export const rowOfScreen = (
  hass: Hass | undefined,
  rooms: Rooms | undefined,
  screen: Pick<Screen, 'id' | 'actions' | 'area_ids' | 'bar'>,
  events: Capsule[],
  text: Say,
): Capsule[] =>
  barOf(
    hass,
    rooms,
    {
      actions: screen.actions,
      areas: roomsOf(screen),
      place: screen.id,
      order: screen.bar?.order,
    },
    events,
    text,
  );

export interface Drawing {
  /** How the command of a capsule is going; none when nothing is on its way. */
  status?: ((key: string) => Status | undefined) | undefined;
  /** Without it, the capsules are drawn and no more. */
  press?: ((key: string) => void) | undefined;
  /** What the row says of itself, to a screen reader. */
  label: string;
  style?: string | undefined;
}

function capsule(one: Capsule, drawing: Drawing, text: Say) {
  const status = drawing.status?.(one.key);
  const said = status ? text(STATUS_TEXT[status]) : one.name;
  const classes = [
    'capsule',
    one.look ?? '',
    one.unavailable ? 'unavailable' : '',
    status === 'failed' || status === 'no_reply' ? 'alert' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const inside = one.people?.length
    ? html`<span class="who" aria-hidden="true">
        ${one.people.slice(0, 4).map((initial) => html`<b>${initial}</b>`)}
      </span>`
    : html`${
        one.icon
          ? html`<svg viewBox="0 0 24 24" aria-hidden="true">${unsafeSVG(iconBody(one.icon))}</svg>`
          : nothing
      }${one.people ? nothing : html`<span>${said}</span>`}${
        one.note ? html`<small>${one.note}</small>` : nothing
      }`;
  const label = one.people ? `${one.name}, ${one.people.join(', ')}` : one.name;
  const { press } = drawing;
  if (!press) return html`<span class=${classes}>${inside}</span>`;
  return html`<button
    type="button"
    class=${classes}
    aria-label=${status ? `${label}, ${said}` : one.note ? `${label} ${one.note}` : label}
    aria-disabled=${one.command || one.go ? nothing : 'true'}
    ${touch(() => ({ tap: () => press(one.key) }))}
  >
    ${inside}
  </button>`;
}

/** The row, or nothing when it holds nothing: an empty row takes no place (FR-005). */
export const drawRow = (capsules: Capsule[], drawing: Drawing, text: Say) =>
  capsules.length === 0
    ? nothing
    : html`<div
        class="row"
        role="group"
        aria-label=${drawing.label}
        style=${drawing.style ?? nothing}
        data-front=${capsules[0]!.key}
      >
        ${repeat(
          capsules,
          (one) => one.key,
          (one) => capsule(one, drawing, text),
        )}
      </div>`;

/** Brings a row back to its start when something new has come in front of it. */
export function showFront(root: ParentNode) {
  root.querySelectorAll<HTMLElement>('.row').forEach((row) => {
    if (row.dataset.seen === row.dataset.front) return;
    row.dataset.seen = row.dataset.front;
    row.scrollLeft = 0;
  });
}
