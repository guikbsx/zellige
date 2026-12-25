// The full screen of the weather (specs/008, FR-010): now, then the days or the hours it
// forecasts; a weather that forecasts nothing shows what else it measures.
import { html, nothing } from 'lit';

import { skyIcon } from '@zellige/shared/draw/templates/list';
import { degrees } from '@zellige/shared/draw/templates/room';
import { stateWord } from '@zellige/shared/draw/templates/types';

import { touch } from '../touch';
import { dayOf } from './list';
import { icon, type PanelHost, type PanelOf } from './panel';

export interface Forecasts {
  days: Array<Record<string, unknown>>;
  hours: Array<Record<string, unknown>>;
  /** The days come in halves, the day and the night. */
  twice: boolean;
}

/** In the order of the text of their names. */
const MEASURES = [
  ['humidity', 'humidity'],
  ['wind_speed', 'wind'],
  ['wind_bearing', 'compass'],
  ['wind_gust_speed', 'wind'],
  ['pressure', 'pressure'],
  ['uv_index', 'weather-sunny'],
  ['visibility', 'ui-eye'],
  ['dew_point', 'temperature'],
] as const;

function writer({ hass, state }: PanelHost) {
  return (attribute: string, value?: unknown) =>
    hass.formatEntityAttributeValue?.(state, attribute, value) ??
    String(value ?? state.attributes[attribute]);
}

function measure(host: PanelHost, attribute: string) {
  const value = host.state.attributes[attribute];
  if (value === undefined || value === null) return undefined;
  if (attribute !== 'wind_bearing' || typeof value !== 'number') return writer(host)(attribute);
  const points = host.text('wall_compass').split(',');
  return points[Math.round(value / 45) % 8];
}

const temperature = (host: PanelHost, value: unknown) =>
  typeof value === 'number' ? degrees(writer(host)('temperature', value)).value : '';

/** « 10 % », blue: the chance of rain, when the forecast has it. */
function rain({ hass }: PanelHost, value: unknown) {
  if (typeof value !== 'number') return nothing;
  const language = hass.locale?.language ?? hass.language;
  return html`<span class="rain"
    >${new Intl.NumberFormat(language, { style: 'percent' }).format(value / 100)}</span
  >`;
}

function days(host: PanelHost, { days: list, twice }: Forecasts) {
  const { hass, text } = host;
  const language = hass.locale?.language ?? hass.language;
  return html`<div class="days">
    ${list.slice(0, twice ? 4 : 5).map((day) => {
      const date = dayOf(day.datetime);
      const written = date
        ? new Intl.DateTimeFormat(language, { weekday: twice ? 'long' : 'short' })
            .format(date)
            .replace('.', '')
        : '';
      const label =
        twice && day.is_daytime === false
          ? text('wall_night')
          : written.charAt(0).toLocaleUpperCase(language) + written.slice(1);
      return html`<div class="row day">
        <span class="label">${label}</span>${icon(skyIcon(day.condition))}
        <b>${temperature(host, day.temperature)}</b>
        <span class="coldest">${temperature(host, day.templow)}</span>
        ${rain(host, day.precipitation_probability)}
      </div>`;
    })}
  </div>`;
}

function hours(host: PanelHost, { hours: list }: Forecasts) {
  const language = host.hass.locale?.language ?? host.hass.language;
  const format = new Intl.DateTimeFormat(language, { hour: 'numeric' });
  return html`<div class="entries hours-of" data-list="hours">
    ${list.slice(0, 24).map((hour) => {
      const date = dayOf(hour.datetime);
      return html`<div class="row">
        <span class="label">${date ? format.format(date) : ''}</span
        >${icon(skyIcon(hour.condition))}
        <b>${temperature(host, hour.temperature)}</b>${rain(host, hour.precipitation_probability)}
      </div>`;
    })}
  </div>`;
}

export const weatherPanel: PanelOf = (host) => {
  const { hass, state, text, name } = host;
  const data = host.data as Forecasts | null | undefined;
  const names = text('wall_weather_names').split(',');
  const forecasts = (number: unknown) => Number(number ?? 0) & 7;
  const offered = forecasts(state.attributes.supported_features) !== 0;
  const outside = state.attributes.temperature;
  const has = !!data && (data.days.length > 0 || data.hours.length > 0);
  const both = !!data && data.days.length > 0 && data.hours.length > 0;
  const hourly = !!data && (both ? host.draft === 1 : !data.days.length);
  const second: string[] = [];
  if (!has) {
    const felt = state.attributes.apparent_temperature;
    if (typeof felt === 'number') second.push(`${names[8]} ${temperature(host, felt)}`);
  } else if (data!.twice) {
    second.push(text('wall_day_and_night'));
  } else {
    for (const at of [0, 1]) {
      const value = measure(host, MEASURES[at]![0]);
      if (value !== undefined) second.push(`${names[at]} ${value}`);
    }
  }
  const tab = (label: string, index: number) =>
    html`<button
      type="button"
      class=${(host.draft === 1) === (index === 1) ? 'weather-tab on' : 'weather-tab'}
      aria-pressed=${String((host.draft === 1) === (index === 1))}
      ${touch(() => ({ tap: () => host.setDraft(index) }))}
    >
      ${label}
    </button>`;
  const below = () => {
    if (offered && !has) {
      const word =
        data === undefined
          ? text('wall_loading')
          : data === null
            ? text('wall_list_failed')
            : text('wall_forecast_empty');
      return html`<p class="empty">${word}</p>`;
    }
    if (has) {
      return html`${
        both
          ? html`<div class="weather-tabs" role="group">
              ${tab(text('wall_days'), 0)}${tab(text('wall_hours'), 1)}
            </div>`
          : nothing
      }${hourly ? hours(host, data!) : days(host, data!)}`;
    }
    return html`<div class="weather-facts" data-list="measures">
      ${MEASURES.map(([attribute, symbol], at) => {
        const value = measure(host, attribute);
        return value === undefined
          ? nothing
          : html`<div class="weather-fact">
              <span>${icon(symbol)}${names[at]}</span><b>${value}</b>
            </div>`;
      })}
    </div>`;
  };
  return {
    title: text('wall_weather'),
    subtitle: name,
    power: false,
    body: html`<div class="forecast" role="group" aria-label=${text('wall_forecast')}>
      <div class="weather-now">
        ${icon(skyIcon(state.state))}
        <span class="temp"
          >${typeof outside === 'number' ? temperature(host, outside) : nothing}</span
        >
        <span class="aside"
          ><b>${stateWord(hass, state)}</b>${second.map((line) => html`<span>${line}</span>`)}</span
        >
      </div>
      ${below()}
    </div>`,
  };
};
