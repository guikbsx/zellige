// The top of a room's page: its name, what its lights do, and the time
// (FR-016). The measures and the openings come with their story.
import { html } from 'lit';

import type { Hass, States } from '@zellige/shared/hass';
import type { Rooms } from '@zellige/shared/layout';
import type { TextKey } from '@zellige/shared/strings';

export function lightsPhrase(
  states: States | undefined,
  rooms: Rooms | undefined,
  areaId: string | null,
  text: (key: TextKey) => string,
): string {
  if (!rooms || !areaId) return '';
  const on = rooms.lights.filter(
    (light) => light.area_id === areaId && states?.[light.entity_id]?.state === 'on',
  ).length;
  if (on === 0) return text('wall_all_off');
  return `${on} ${text(on === 1 ? 'wall_light_on' : 'wall_lights_on')}`;
}

export function clockText(hass: Hass | undefined, now: Date): string {
  const format = hass?.locale?.time_format;
  const options: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };
  if (format === '12' || format === '24') options.hour12 = format === '12';
  const language = hass?.locale?.language ?? hass?.language;
  return new Intl.DateTimeFormat(language, options).format(now);
}

export const header = (name: string, phrase: string, time: string) =>
  html`<header>
    <div class="title">
      <h1>${name}</h1>
      <span class="state">${phrase}</span>
    </div>
    <span class="clock">${time}</span>
  </header>`;
