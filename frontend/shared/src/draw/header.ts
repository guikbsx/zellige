// The top of a page: its name, what to know at a glance, and the time. The page of a room
// writes the measures it was given, up to three (specs/008, FR-001).
import { html, nothing } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import type { Hass, HassState, States } from '../hass';
import { hasIcon, iconBody } from '../icons';
import { roomsOf, type Rooms, type Screen } from '../layout';
import type { Say } from '../strings';

import { clockText } from './clock';
import { openCount, openingsOpen, scopeOfRooms } from './rooms';
import { nameOf } from './shown';
import { degrees } from './templates/room';
import { touch } from './touch';

export { clockText };

/** Who is at home, and what stands open in the house: the line under « Maison ». */
export function homePhrase(hass: Hass | undefined, rooms: Rooms | undefined, text: Say): string {
  if (!hass || !rooms) return '';
  const names = rooms.persons
    .map((id) => hass.states?.[id])
    .filter((state) => state?.state === 'home')
    .map((state) => nameOf(hass, state!));
  const people = names.length
    ? `${names.join(', ')} ${text('wall_at_home')}`
    : text('wall_nobody_home');
  const open = openCount(hass.states, rooms);
  if (open === 0) return people;
  return `${people}, ${open} ${text(open === 1 ? 'wall_open_one' : 'wall_open_many')}`;
}

/** The condition of the sky, as a drawing: Home Assistant's names, ours for the files. */
const SKY: Record<string, string> = {
  partlycloudy: 'weather-partly-cloudy',
  'windy-variant': 'weather-windy-cloudy',
};

export interface Weather {
  icon: string;
  value: string;
}

export function weatherOf(hass: Hass | undefined, id: string | undefined): Weather | undefined {
  const state = id ? hass?.states?.[id] : undefined;
  if (!hass || !state || state.state === 'unavailable' || state.state === 'unknown') {
    return undefined;
  }
  const drawn = SKY[state.state] ?? `weather-${state.state}`;
  const outside = hass.formatEntityAttributeValue?.(state, 'temperature');
  if (!outside) return undefined;
  return {
    icon: hasIcon(drawn) ? drawn : 'weather-partly-cloudy',
    value: degrees(outside).value,
  };
}

const icon = (name: string) => html`<svg viewBox="0 0 24 24">${unsafeSVG(iconBody(name))}</svg>`;

/**
 * The classes of a sensor that are no measure of a room (FR-018): a battery that
 * runs low, a signal, a counter that only goes up. The editor does not offer them
 * either; a layout that names one anyway is not obeyed.
 */
const NOT_A_MEASURE = new Set(['battery', 'signal_strength', 'timestamp', 'date', 'enum']);

/** A measure out of the ordinary is in the warning colour. */
export type Look = 'plain' | 'warning';

export interface Measure {
  kind: string | undefined;
  icon: string;
  value: string;
  label: string;
  look: Look;
}

/** The measures of the air that warn when out of the ordinary. */
const OUT_OF_THE_ORDINARY: Record<string, (value: number) => boolean> = {
  humidity: (percent) => percent < 35 || percent > 65,
  carbon_dioxide: (ppm) => ppm > 1000,
};

/** What a third measure looks like, by what it measures. */
const THIRD_ICON: Record<string, string> = {
  carbon_dioxide: 'carbon-dioxide',
  carbon_monoxide: 'carbon-monoxide',
  pm1: 'air-quality',
  pm25: 'air-quality',
  pm10: 'air-quality',
  aqi: 'air-quality',
  volatile_organic_compounds: 'air-quality',
  pressure: 'pressure',
  atmospheric_pressure: 'pressure',
  power: 'bolt',
  current: 'bolt',
  voltage: 'bolt',
  wind_speed: 'wind',
  illuminance: 'weather-sunny',
  temperature: 'temperature',
  humidity: 'humidity',
};

function measureOf(
  hass: Hass,
  id: string | null,
  slot: 'temperature' | 'humidity' | 'third',
): Measure | undefined {
  const state: HassState | undefined = id ? hass.states?.[id] : undefined;
  if (!id || !state || id.split('.')[0] !== 'sensor') return undefined;
  if (state.state === 'unavailable' || state.state === 'unknown') return undefined;
  const declared = state.attributes.device_class as string | undefined;
  const counter =
    state.attributes.state_class === 'total' || state.attributes.state_class === 'total_increasing';
  if ((declared && NOT_A_MEASURE.has(declared)) || (declared === 'energy' && counter)) {
    return undefined;
  }
  // A sensor that says no class is what its place says it is.
  const kind = declared || (slot === 'third' ? undefined : slot);
  const unusual = kind ? OUT_OF_THE_ORDINARY[kind] : undefined;
  const number = Number(state.state);
  const warns = unusual !== undefined && Number.isFinite(number) && unusual(number);
  const written = hass.formatEntityState?.(state) ?? state.state;
  const drawn = (kind && THIRD_ICON[kind]) || 'ui-info';
  return {
    kind,
    icon: hasIcon(drawn) ? drawn : 'ui-info',
    value: degrees(written).value,
    label: `${nameOf(hass, state)} ${written}`,
    look: warns ? 'warning' : 'plain',
  };
}

/**
 * The measures a room shows at the right of its name: those chosen, and the humidity or the CO2
 * of its rooms when out of the ordinary, though not chosen (specs/008, story 5). Three at most:
 * a plain one gives its place to one that warns.
 */
export function measuresOf(
  hass: Hass | undefined,
  screen: Pick<Screen, 'header' | 'area_ids'>,
  rooms: Rooms | undefined,
): Measure[] {
  if (!hass) return [];
  const { header } = screen;
  const shown = [
    measureOf(hass, header.temperature, 'temperature'),
    measureOf(hass, header.humidity, 'humidity'),
    measureOf(hass, header.third, 'third'),
  ].filter((measure): measure is Measure => measure !== undefined);
  const areas = roomsOf(screen);
  const air = (rooms?.air ?? []).filter(
    ({ area_id }) => area_id !== null && areas.includes(area_id),
  );
  const added: Measure[] = [];
  for (const { entity_id, kind } of air) {
    if ([...shown, ...added].some((measure) => measure.kind === kind)) continue;
    const measure = measureOf(hass, entity_id, 'third');
    if (measure?.look === 'warning') added.push(measure);
  }
  while (shown.length > 0 && shown.length + added.length > 3) {
    const plain = shown.map((measure) => measure.look).lastIndexOf('plain');
    shown.splice(plain < 0 ? shown.length - 1 : plain, 1);
  }
  return [...shown, ...added].slice(0, 3);
}

/** « 2 ouvertes » where the state of the lights would be, when a door or a window of the room is open. */
export function openBadge(
  states: States | undefined,
  rooms: Rooms | undefined,
  areas: readonly string[],
  text: Say,
): string {
  // A screen without a room counts none: the openings of the house are not its own.
  const scope = areas.length > 0 ? scopeOfRooms(areas) : ({ kind: 'room', area: null } as const);
  const open = openingsOpen(states, rooms, scope);
  return open === 0 ? '' : `${open} ${text(open === 1 ? 'wall_open_one' : 'wall_open_many')}`;
}

export interface Extras {
  /** The way back to where the person came from, a round arrow before the name. */
  back?: { name: string; label: string; go: () => void };
  /** The way to « Maison », a round button after the time. */
  home?: { label: string; go: () => void };
  weather?: Weather | undefined;
  measures?: Measure[];
  /** Replaces the line of state: what stands open in the room. */
  badge?: string;
  /** A row of actions stands below: what stands open goes beside the name, not under it. */
  compact?: boolean;
  /** Who is at home, on a header wide enough to say it. */
  aside?: string;
}

/**
 * The name gives way first: smaller, then what stands beside it closes up
 * (specification, story 7), then what stands open leaves it. What then still goes past
 * the edge takes the measures that are no warning, but the first. Measured on the page, since only the browser
 * knows how wide a name is; redone only when what is written changes, or when `again` asks
 * for it: the page has taken another width, or the header was not laid out when it was
 * measured.
 */
export function fitHeader(header: HTMLElement, again = false) {
  const written = header.textContent ?? '';
  if (!again && header.dataset.written === written) return;
  header.dataset.written = written;
  const name = header.querySelector<HTMLElement>('h1');
  if (!name) return;
  const cut = () => name.scrollWidth > name.clientWidth;
  // The side does not shrink: what it cannot hold leaves by the right.
  const spills = () => header.scrollWidth > header.clientWidth;
  header.removeAttribute('data-fit');
  for (const step of ['small', 'flat', 'bare']) {
    if (!cut() && !spills()) return;
    header.setAttribute('data-fit', step);
  }
  // Not for a long name alone: that one is cut.
  if (spills()) header.setAttribute('data-fit', 'least');
}

/** A round button of a header. A finger that moves off it presses nothing. */
const round = (look: string, label: string, drawing: string, go: () => void) =>
  html`<button
    type="button"
    class=${`round ${look}`}
    aria-label=${label}
    ${touch(() => ({ tap: go }))}
  >
    ${icon(drawing)}
  </button>`;

/** `room` is the page of a room: its line under the name is for what stands open only. */
export const header = (
  name: string,
  phrase: string,
  time: string,
  extras: Extras = {},
  room = false,
) => {
  const badge = extras.badge ? html`<span class="badge">${extras.badge}</span>` : '';
  const aside = extras.compact && badge;
  const line = badge && !aside ? badge : room ? '' : phrase;
  return html`<header class=${room ? 'room' : nothing}>
    ${extras.back ? round('back', extras.back.label, 'ui-back', extras.back.go) : nothing}
    <div class="title">
      <h1>${name}</h1>
      ${line ? html`<span class="state">${line}</span>` : nothing}
    </div>
    <div class="side">
      ${extras.aside ? html`<span class="aside">${extras.aside}</span>` : nothing}
      ${aside ? badge : nothing}
      ${(extras.measures ?? []).map(
        (measure) =>
          html`<span class=${`measure ${measure.look}`} aria-label=${measure.label}
            >${icon(measure.icon)}${measure.value}</span
          >`,
      )}
      ${
        extras.weather
          ? html`<span class="pill weather"
              >${icon(extras.weather.icon)}${extras.weather.value}</span
            >`
          : nothing
      }
      <span class="clock">${time}</span>
      ${extras.home ? round('home', extras.home.label, 'home', extras.home.go) : nothing}
    </div>
  </header>`;
};
