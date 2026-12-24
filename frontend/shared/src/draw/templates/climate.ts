// The heating and the water heaters (docs/produit/domaines.md): the tile opens
// the full screen, the circle switches on and off, a large tile is the setpoint.
import type { Hass, HassState } from '../../hass';

import type { Command } from '../commands';
import { type Figure, number, stateWord, type Template, type View } from './types';

/** A setpoint nobody says. With its degree: a dash alone would look like the handle. */
const UNKNOWN: Figure = { value: '—°', unit: '' };

// ClimateEntityFeature of Home Assistant.
const TARGET_TEMPERATURE = 1;
const TURN_OFF = 128;
const TURN_ON = 256;

const ON_MODES = ['heat_cool', 'auto', 'heat', 'cool', 'dry', 'fan_only'];

// As the mockups write it: the degree sign as large as the number, without its letter.
export function temperature(hass: Hass, state: HassState, value: number): Figure {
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

/** How to switch the heating off, whatever it is doing now. */
export function offCommand(entityId: string, state: HassState): Command | undefined {
  const command = {
    entityId,
    domain: 'climate',
    expected: { state: 'off' },
    done: (current: HassState) => current.state === 'off',
  };
  if (((state.attributes.hvac_modes ?? []) as string[]).includes('off')) {
    return { ...command, service: 'set_hvac_mode', data: { hvac_mode: 'off' } };
  }
  const features = number(state.attributes.supported_features, 0);
  return features & TURN_OFF ? { ...command, service: 'turn_off' } : undefined;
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
    quiet: state.state === 'off',
    active: state.state !== 'off',
    tap: 'sheet',
    sheet: true,
  };
  const circle = power(entityId, state);
  if (circle) view.circle = circle;
  view.noSwitch = true;
  const target = state.attributes.temperature;
  const known = typeof target === 'number';
  if (known) view.figure = temperature(hass, state, target);
  // The gauge comes from what it can set: off, some say no setpoint (FR-033).
  if (!(number(state.attributes.supported_features, 0) & TARGET_TEMPERATURE)) return view;

  const min = number(state.attributes.min_temp, 7);
  const max = number(state.attributes.max_temp, 35);
  const step = number(state.attributes.target_temp_step, 0.5);
  // One decimal: steps of 0.1 would otherwise leave a tail of digits.
  const at = (part: number) =>
    Math.round(Math.round((min + part * (max - min)) / step) * step * 10) / 10;
  view.gauge = {
    label: text('wall_target'),
    value: known ? Math.min(1, Math.max(0, (target - min) / (max - min))) : 0,
    step: step / (max - min),
    figure: (value) => (known ? temperature(hass, state, at(value)) : UNKNOWN),
    set: (value) => (known ? setpoint(entityId, at(value)) : undefined),
  };
  // Off, a new setpoint would show nowhere on the tile.
  if (state.state === 'off' || !known) return view;
  const next = (by: number) => Math.round(Math.min(max, Math.max(min, target + by)) * 10) / 10;
  view.buttons = [
    {
      label: text('wall_lower'),
      icon: 'ui-minus',
      command: target > min ? setpoint(entityId, next(-step)) : undefined,
    },
    {
      label: text('wall_raise'),
      icon: 'ui-plus',
      command: target < max ? setpoint(entityId, next(step)) : undefined,
    },
  ];
  return view;
};

// WaterHeaterEntityFeature of Home Assistant.
const WATER_TARGET = 1;
const WATER_MODE = 2;
const WATER_ON_OFF = 8;

function heating(entityId: string, state: HassState): Command | undefined {
  const supported = number(state.attributes.supported_features, 0);
  const modes = (state.attributes.operation_list ?? []) as string[];
  const off = state.state === 'off';
  const command = {
    entityId,
    domain: 'water_heater',
    done: (current: HassState) => (current.state !== 'off') === off,
  };
  if (supported & WATER_ON_OFF) {
    return {
      ...command,
      service: off ? 'turn_on' : 'turn_off',
      expected: off ? {} : { state: 'off' },
    };
  }
  // Without a switch of its own, the mode "off" is the switch.
  if (!(supported & WATER_MODE) || !modes.includes('off')) return undefined;
  const mode = off ? modes.find((known) => known !== 'off') : 'off';
  if (!mode) return undefined;
  return {
    ...command,
    service: 'set_operation_mode',
    data: { operation_mode: mode },
    expected: { state: mode },
  };
}

export const waterHeater: Template = ({ hass, entityId, state, text }) => {
  const view: View = {
    word: stateWord(hass, state),
    quiet: state.state === 'off',
    active: state.state !== 'off',
    tap: 'sheet',
    sheet: true,
  };
  const circle = heating(entityId, state);
  if (circle) view.circle = circle;
  const target = state.attributes.temperature;
  const known = typeof target === 'number';
  if (known) view.figure = temperature(hass, state, target);
  if (!(number(state.attributes.supported_features, 0) & WATER_TARGET)) return view;

  const min = number(state.attributes.min_temp, 30);
  const max = number(state.attributes.max_temp, 70);
  const step = number(state.attributes.target_temp_step, 1);
  const at = (part: number) =>
    Math.round(Math.round((min + part * (max - min)) / step) * step * 10) / 10;
  view.gauge = {
    label: text('wall_target'),
    value: known ? Math.min(1, Math.max(0, (target - min) / (max - min))) : 0,
    step: step / (max - min),
    figure: (value) => (known ? temperature(hass, state, at(value)) : UNKNOWN),
    set: (value) =>
      known
        ? {
            entityId,
            domain: 'water_heater',
            service: 'set_temperature',
            data: { temperature: at(value) },
            expected: { attributes: { temperature: at(value) } },
            done: (current) =>
              Math.abs(number(current.attributes.temperature, -999) - at(value)) < 0.05,
          }
        : undefined,
  };
  return view;
};
