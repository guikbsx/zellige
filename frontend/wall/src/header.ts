// The top of a page: its name, what to know at a glance, and the time. The
// measures and the openings of a room come with their story.
import { html, nothing } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import type { Hass, States } from '@zellige/shared/hass';
import { hasIcon, iconBody } from '@zellige/shared/icons';
import type { Rooms } from '@zellige/shared/layout';
import type { TextKey } from '@zellige/shared/strings';

import { lightsOn, openCount } from './rooms';
import { nameOf } from './shown';
import { degrees, lightsWord } from './templates/room';

export function lightsPhrase(
  states: States | undefined,
  rooms: Rooms | undefined,
  areaId: string | null,
  text: (key: TextKey) => string,
): string {
  if (!rooms || !areaId) return '';
  return lightsWord(lightsOn(states, rooms, { kind: 'room', area: areaId }).length, text);
}

export function clockText(hass: Hass | undefined, now: Date): string {
  const format = hass?.locale?.time_format;
  const options: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };
  if (format === '12' || format === '24') options.hour12 = format === '12';
  const language = hass?.locale?.language ?? hass?.language;
  return new Intl.DateTimeFormat(language, options).format(now);
}

/** Who is at home, and what stands open in the house: the line under « Maison ». */
export function homePhrase(
  hass: Hass | undefined,
  rooms: Rooms | undefined,
  text: (key: TextKey) => string,
): string {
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

export interface Extras {
  /** The way back to the screen of this panel, from another room or from « Maison ». */
  back?: { name: string; label: string; go: () => void };
  weather?: Weather | undefined;
}

export const header = (name: string, phrase: string, time: string, extras: Extras = {}) =>
  html`<header>
    <div class="title">
      <h1>${name}</h1>
      <span class="state">${phrase}</span>
    </div>
    <div class="side">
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
