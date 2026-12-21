// The heating (docs/produit/domaines.md). Water heaters join with their story.
import type { Hass, HassState } from '@zellige/shared/hass';

import type { Command } from '../commands';
import { type Figure, stateWord, type Template, type View } from './types';

// ClimateEntityFeature of Home Assistant.
const TARGET_TEMPERATURE = 1;
const TURN_OFF = 128;
const TURN_ON = 256;

const ON_MODES = ['heat_cool', 'auto', 'heat', 'cool', 'dry', 'fan_only'];

const number = (value: unknown, otherwise: number) =>
  typeof value === 'number' ? value : otherwise;

// As the mockups write it: the degree sign as large as the number, without its letter.
function temperature(hass: Hass, state: HassState, value: number): Figure {
  const shown = { ...state, attributes: { ...state.attributes, temperature: value } };
  const written = hass.formatEntityAttributeValue?.(shown, 'temperature') ?? `${value} °`;
  const digits = /^(.*\d)\s*°/.exec(written)?.[1];
  return { value: digits === undefined ? written : `${digits}°`, unit: '' };
}

function power(entityId: string, state: HassState): Command | undefined {
  const features = number(state.attributes.supported_features, 0);
  const modes = (state.attributes.hvac_modes ?? []) as string[];
  const on = state.state === 'off';
  const command = {
    entityId,
    domain: 'climate',
    done: (current: HassState) => (current.state !== 'off') === on,
  };
  if (features & (on ? TURN_ON : TURN_OFF)) {
    return {
      ...command,
      service: on ? 'turn_on' : 'turn_off',
      expected: on ? {} : { state: 'off' },
    };
  }
  const mode = on ? ON_MODES.find((known) => modes.includes(known)) : 'off';
  if (!mode || !modes.includes(mode)) return undefined;
  return {
    ...command,
    service: 'set_hvac_mode',
    data: { hvac_mode: mode },
    expected: { state: mode },
  };
}

function setpoint(entityId: string, value: number): Command {
  return {
    entityId,
    domain: 'climate',
    service: 'set_temperature',
    data: { temperature: value },
    expected: { attributes: { temperature: value } },
    done: (state) => Math.abs(number(state.attributes.temperature, -999) - value) < 0.05,
  };
}

export const climate: Template = ({ hass, entityId, state, text }) => {
  const view: View = {
    word: stateWord(hass, state),
    active: state.state !== 'off',
    tap: 'sheet',
    sheet: true,
  };
  const circle = power(entityId, state);
  if (circle) view.circle = circle;
  const target = state.attributes.temperature;
  if (typeof target !== 'number') return view;
  view.figure = temperature(hass, state, target);
  if (!(number(state.attributes.supported_features, 0) & TARGET_TEMPERATURE)) return view;

  const min = number(state.attributes.min_temp, 7);
  const max = number(state.attributes.max_temp, 35);
  const step = number(state.attributes.target_temp_step, 0.5);
  // One decimal: steps of 0.1 would otherwise leave a tail of digits.
  const at = (part: number) =>
    Math.round(Math.round((min + part * (max - min)) / step) * step * 10) / 10;
  view.gauge = {
    label: text('wall_target'),
    value: Math.min(1, Math.max(0, (target - min) / (max - min))),
    figure: (value) => temperature(hass, state, at(value)),
    set: (value) => setpoint(entityId, at(value)),
  };
  return view;
};
