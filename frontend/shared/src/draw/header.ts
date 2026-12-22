// The top of a page: its name, what to know at a glance, and the time. The
// measures and the openings of a room come with their story.
import { html, nothing } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import type { Hass, HassState, States } from '../hass';
import { hasIcon, iconBody } from '../icons';
import type { Rooms, Screen } from '../layout';
import type { Say } from '../strings';

import { clockText } from './clock';
import { lightsOn, openCount, openingsOpen } from './rooms';
import { nameOf } from './shown';
import { degrees, lightsWord } from './templates/room';

export function lightsPhrase(
  states: States | undefined,
  rooms: Rooms | undefined,
  areaId: string | null,
  text: Say,
): string {
  if (!rooms || !areaId) return '';
  return lightsWord(lightsOn(states, rooms, { kind: 'room', area: areaId }).length, text);
}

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
  return `${people} · ${open} ${text(open === 1 ? 'wall_open_one' : 'wall_open_many')}`;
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

export type Tone = 'warm' | 'cool' | 'plain';

export interface Measure {
  icon: string;
  value: string;
  label: string;
  tone: Tone;
}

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
  tone: Tone,
  fallback: string,
): Measure | undefined {
  const state: HassState | undefined = id ? hass.states?.[id] : undefined;
  if (!id || !state || id.split('.')[0] !== 'sensor') return undefined;
  if (state.state === 'unavailable' || state.state === 'unknown') return undefined;
  const kind = state.attributes.device_class as string | undefined;
  const counter =
    state.attributes.state_class === 'total' || state.attributes.state_class === 'total_increasing';
  if ((kind && NOT_A_MEASURE.has(kind)) || (kind === 'energy' && counter)) return undefined;
  const written = hass.formatEntityState?.(state) ?? state.state;
  const drawn = (kind && THIRD_ICON[kind]) || fallback;
  return {
    icon: hasIcon(drawn) ? drawn : 'ui-info',
    value: degrees(written).value,
    label: `${nameOf(hass, state)} ${written}`,
    tone,
  };
}

/** The measures a room shows at the right of its name: temperature, humidity, one of your choice. */
export function measuresOf(hass: Hass | undefined, header: Screen['header']): Measure[] {
  if (!hass) return [];
  return [
    measureOf(hass, header.temperature, 'warm', 'temperature'),
    measureOf(hass, header.humidity, 'cool', 'humidity'),
    measureOf(hass, header.third, 'plain', 'ui-info'),
  ].filter((measure): measure is Measure => measure !== undefined);
}

/** « 2 ouvertes » where the state of the lights would be, when a door or a window of the room is open. */
export function openBadge(
  states: States | undefined,
  rooms: Rooms | undefined,
  areaId: string | null,
  text: Say,
): string {
  const open = openingsOpen(states, rooms, { kind: 'room', area: areaId });
  return open === 0 ? '' : `${open} ${text(open === 1 ? 'wall_open_one' : 'wall_open_many')}`;
}

export interface Extras {
  /** The way back to the screen of this panel, from another room or from « Maison ». */
  back?: { name: string; label: string; go: () => void };
  weather?: Weather | undefined;
  measures?: Measure[];
  /** Replaces the line of state: what stands open in the room. */
  badge?: string;
  /** An alert that was seen and is still going: the way to see it again. */
  alert?: unknown;
}

/**
 * The name gives way first: smaller, then the measures lose their round pad
 * (specification, story 7). What then still goes past the edge, clock first, takes the
 * name off the way back: its arrow stays. Measured on the page, since only the browser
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
  for (const step of ['small', 'flat']) {
    if (!cut() && !spills()) return;
    header.setAttribute('data-fit', step);
  }
  if (header.querySelector('.back') && (cut() || spills()))
    header.setAttribute('data-fit', 'tight');
}

export const header = (name: string, phrase: string, time: string, extras: Extras = {}) =>
  html`<header>
    <div class="title">
      <h1>${name}</h1>
      <span class="state"
        >${extras.badge ? html`<span class="badge">${extras.badge}</span>` : phrase}</span
      >
    </div>
    <div class="side">
      ${extras.alert ?? nothing}
      ${(extras.measures ?? []).map(
        (measure) =>
          html`<span class="measure" aria-label=${measure.label}
            ><span class=${`pad ${measure.tone}`}>${icon(measure.icon)}</span>${measure.value}</span
          >`,
      )}
      ${
        extras.weather
          ? html`<span class="pill weather"
              >${icon(extras.weather.icon)}${extras.weather.value}</span
            >`
          : nothing
      }
      ${
        extras.back
          ? html`<button
              type="button"
              class="pill back"
              aria-label=${extras.back.label}
              @click=${(event: Event) => {
                (event.currentTarget as HTMLElement).blur();
                extras.back!.go();
              }}
            >
              ${icon('ui-back')}${extras.back.name}
            </button>`
          : nothing
      }
      <span class="clock">${time}</span>
    </div>
  </header>`;
