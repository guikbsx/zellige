// The heating, the cooling and the water heaters (docs/produit/domaines.md). A tile says
// the temperature there is; a large one of a heating is a dial for the temperature wanted.
import type { Hass, HassState } from '../../hass';
import type { Say } from '../../strings';

import type { Command } from '../commands';
import {
  type Dial,
  type DialEnd,
  type Figure,
  type Gauge,
  number,
  stateWord,
  type Template,
  type Tone,
  type View,
} from './types';

/** A setpoint nobody says. With its degree: a dash alone would look like the handle. */
const UNKNOWN: Figure = { value: '—°', unit: '' };

// ClimateEntityFeature of Home Assistant.
const TARGET_TEMPERATURE = 1;
const TARGET_RANGE = 2;
const TURN_OFF = 128;
const TURN_ON = 256;

const ON_MODES = ['heat_cool', 'auto', 'heat', 'cool', 'dry', 'fan_only'];

export const HOT: [number, number, number] = [255, 159, 74];
export const COLD: [number, number, number] = [111, 183, 255];

// As the mockups write it: the degree sign as large as the number, without its letter.
export function temperature(hass: Hass, state: HassState, value: number): Figure {
  const shown = { ...state, attributes: { ...state.attributes, temperature: value } };
  const written = hass.formatEntityAttributeValue?.(shown, 'temperature') ?? `${value} °`;
  const digits = /^(.*\d)\s*°/.exec(written)?.[1];
  return { value: digits === undefined ? written : `${digits}°`, unit: '' };
}

/** Warm or cold: by its mode, and by what it does when the mode allows both. */
export function toneOf(state: HassState): Tone | undefined {
  const { hvac_action: action } = state.attributes;
  if (state.state === 'off') return undefined;
  if (state.state === 'heat') return 'hot';
  if (state.state === 'cool') return 'cold';
  if (action === 'heating' || action === 'preheating') return 'hot';
  return action === 'cooling' ? 'cold' : undefined;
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

/** `set_temperature`, with one setpoint or both. */
function setpoint(entityId: string, domain: string, data: Record<string, number>): Command {
  return {
    entityId,
    domain,
    service: 'set_temperature',
    data,
    expected: { attributes: data },
    done: (state) =>
      Object.entries(data).every(
        ([key, value]) => Math.abs(number(state.attributes[key], -999) - value) < 0.05,
      ),
  };
}

/** The scale of setpoints of a device. */
function scale(state: HassState, low: number, high: number, by: number) {
  const min = number(state.attributes.min_temp, low);
  const max = number(state.attributes.max_temp, high);
  const step = number(state.attributes.target_temp_step, by);
  // One decimal: steps of 0.1 would otherwise leave a tail of digits.
  const round = (value: number) => Math.round(Math.round(value / step) * step * 10) / 10;
  return {
    step,
    part: step / (max - min),
    read: (part: number) => round(min + part * (max - min)),
    of: (value: unknown) =>
      typeof value === 'number' ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0,
    next: (value: number, by: number) =>
      Math.round(Math.min(max, Math.max(min, value + by)) * 10) / 10,
  };
}

function gaugeOf(
  { hass, entityId, state, text }: { hass: Hass; entityId: string; state: HassState; text: Say },
  domain: string,
  range: ReturnType<typeof scale>,
): Gauge {
  const target = state.attributes.temperature;
  const known = typeof target === 'number';
  return {
    label: text('wall_target'),
    value: range.of(target),
    step: range.part,
    figure: (value) => (known ? temperature(hass, state, range.read(value)) : UNKNOWN),
    set: (value) =>
      known ? setpoint(entityId, domain, { temperature: range.read(value) }) : undefined,
  };
}

function ends(
  hass: Hass,
  entityId: string,
  state: HassState,
  range: ReturnType<typeof scale>,
): DialEnd[] {
  const features = number(state.attributes.supported_features, 0);
  const { target_temp_low: low, target_temp_high: high, temperature: target } = state.attributes;
  const written = (value: number) => temperature(hass, state, value).value;
  if (features & TARGET_RANGE && typeof low === 'number' && typeof high === 'number') {
    const send = (one: number, other: number) =>
      one <= other
        ? setpoint(entityId, 'climate', { target_temp_low: one, target_temp_high: other })
        : undefined;
    const end = (value: number, tone: Tone, to: (next: number) => Command | undefined) => {
      const step = (by: number) => {
        const next = range.next(value, by);
        return next === value ? undefined : to(next);
      };
      return {
        at: range.of(value),
        text: written(value),
        tone,
        less: step(-range.step),
        more: step(range.step),
      };
    };
    return [
      end(low, 'hot', (next) => send(next, high)),
      end(high, 'cold', (next) => send(low, next)),
    ];
  }
  if (!(features & TARGET_TEMPERATURE)) return [];
  if (typeof target !== 'number') return [{ at: 0, text: UNKNOWN.value }];
  const step = (by: number) => {
    const next = range.next(target, by);
    return next === target ? undefined : setpoint(entityId, 'climate', { temperature: next });
  };
  return [
    {
      at: range.of(target),
      text: written(target),
      less: step(-range.step),
      more: step(range.step),
    },
  ];
}

export const climate: Template = (context) => {
  const { hass, entityId, state, text } = context;
  const off = state.state === 'off';
  const tone = toneOf(state);
  const action = state.attributes.hvac_action as string | undefined;
  const word =
    !off && action
      ? (hass.formatEntityAttributeValue?.(state, 'hvac_action') ?? action)
      : stateWord(hass, state);
  const view: View = {
    word,
    active: !off,
    // The circle is coloured, the tile is not filled.
    unlit: true,
    written: true,
    shows: true,
    tap: 'sheet',
    sheet: true,
    noSwitch: true,
  };
  if (tone) view.tint = tone === 'hot' ? HOT : COLD;
  const circle = power(entityId, state);
  if (circle) view.circle = circle;

  const { current_temperature: current, temperature: target } = state.attributes;
  const shown = typeof current === 'number' ? current : target;
  if (typeof shown === 'number') view.figure = temperature(hass, state, shown);
  if (!off && typeof target === 'number') {
    const wanted = temperature(hass, state, target).value;
    view.wide = view.head = text('wall_towards', { state: word, value: wanted });
  }

  // The gauge comes from what it can set: off, some say no setpoint (FR-033).
  const range = scale(state, 7, 35, 0.5);
  const both = ends(hass, entityId, state, range);
  if (!both.length) return view;
  if (both.length === 1) view.gauge = gaugeOf(context, 'climate', range);
  const dial: Dial = { word, ends: both, off };
  if (typeof current === 'number') {
    dial.room = range.of(current);
    dial.note = text('wall_it_is', { value: temperature(hass, state, current).value });
  }
  view.dial = dial;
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

export const waterHeater: Template = (context) => {
  const { hass, entityId, state, text } = context;
  const off = state.state === 'off';
  const view: View = {
    word: stateWord(hass, state),
    active: !off,
    unlit: true,
    written: true,
    shows: true,
    keys: true,
    tint: HOT,
    tap: 'sheet',
    sheet: true,
  };
  const circle = heating(entityId, state);
  if (circle) view.circle = circle;
  const { temperature: target, current_temperature: current } = state.attributes;
  const known = typeof target === 'number';
  if (known) view.figure = temperature(hass, state, target);
  if (!(number(state.attributes.supported_features, 0) & WATER_TARGET)) return view;

  const range = scale(state, 30, 70, 1);
  view.gauge = gaugeOf(context, 'water_heater', range);
  if (typeof current === 'number') view.gauge.mark = range.of(current);
  if (off || !known) return view;
  const step = (by: number) => {
    const next = range.next(target, by);
    return next === target ? undefined : setpoint(entityId, 'water_heater', { temperature: next });
  };
  view.buttons = [
    { label: text('wall_lower'), icon: 'ui-minus', command: step(-range.step) },
    { label: text('wall_raise'), icon: 'ui-plus', command: step(range.step) },
  ];
  return view;
};
