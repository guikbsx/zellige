// The lights, the fans and the humidifiers (docs/produit/domaines.md): one tap
// switches them, and a large tile is a gauge of intensity, speed or humidity.
import type { HassState } from '../../hass';

import type { Command } from '../commands';
import { COLD } from './climate';
import { type Button, number, onOff, stateWord, type Template, type View } from './types';

const WITHOUT_BRIGHTNESS = ['onoff', 'unknown'];

/** How far a press of « less » or « more » moves the intensity, in percent. */
const STEP = 10;

export function percent(state: HassState): number | undefined {
  const { brightness } = state.attributes;
  if (state.state !== 'on' || typeof brightness !== 'number') return undefined;
  return Math.max(1, Math.round((brightness * 100) / 255));
}

const COLOURED = ['color_temp', 'hs', 'xy', 'rgb', 'rgbw', 'rgbww'];

/** The colour a lamp shines, or nothing when it only dims. */
export function tintOf(state: HassState): [number, number, number] | undefined {
  const { color_mode: mode, rgb_color: rgb } = state.attributes;
  if (state.state !== 'on' || !COLOURED.includes(mode as string)) return undefined;
  return Array.isArray(rgb) && rgb.length === 3 ? (rgb as [number, number, number]) : undefined;
}

export function dimmable(state: HassState) {
  const modes = (state.attributes.supported_color_modes ?? []) as string[];
  return modes.some((mode) => !WITHOUT_BRIGHTNESS.includes(mode));
}

export const brightnessOf = (level: number) => ({ brightness: Math.round((level * 255) / 100) });

export function power(entityId: string, on: boolean, level?: number): Command {
  const value = on ? 'on' : 'off';
  return {
    entityId,
    domain: 'light',
    service: `turn_${value}`,
    expected: { state: value, attributes: on && level ? brightnessOf(level) : {} },
    done: (state) => state.state === value,
  };
}

export function intensity(entityId: string, level: number): Command {
  if (level === 0) return power(entityId, false);
  return {
    ...power(entityId, true, level),
    data: { brightness_pct: level },
    // Devices round in their own steps.
    done: (state) => Math.abs((percent(state) ?? -10) - level) <= 2,
  };
}

export const light: Template = ({ hass, entityId, state, level, text }) => {
  const on = state.state === 'on';
  const toggle = power(entityId, !on, level);
  const view: View = {
    word: stateWord(hass, state),
    // On a gauge; a tile without one writes it (`written`).
    quiet: onOff(state),
    written: true,
    active: on,
    tap: toggle,
    circle: toggle,
    sheet: true,
  };
  const tint = tintOf(state);
  if (tint) view.tint = tint;
  if (!dimmable(state)) return view;
  const shown = percent(state);
  if (shown !== undefined) {
    view.figure = { value: String(shown), unit: '%' };
    view.note = `${shown} %`;
  } else if (!on) {
    // Off, the word stands where the figure was.
    view.figure = { value: view.word, unit: '' };
  }
  view.keys = true;
  view.gauge = {
    label: text('wall_brightness'),
    // On without a known intensity: a full gauge until it arrives.
    value: on ? (shown ?? 100) / 100 : 0,
    step: 0.1,
    figure: (value) => ({ value: String(Math.round(value * 100)), unit: '%' }),
    set: (value) => intensity(entityId, Math.round(value * 100)),
  };
  const now = on ? (shown ?? 100) : 0;
  view.buttons = [
    {
      label: text('wall_lower'),
      icon: 'ui-minus',
      command: now > 0 ? intensity(entityId, Math.max(0, now - STEP)) : undefined,
    },
    {
      label: text('wall_raise'),
      icon: 'ui-plus',
      // From off, it comes back on at the intensity it had.
      command:
        now === 0 ? toggle : now < 100 ? intensity(entityId, Math.min(100, now + STEP)) : undefined,
    },
  ];
  return view;
};

// FanEntityFeature of Home Assistant.
export const SET_SPEED = 1;

function toggle(domain: string, entityId: string, on: boolean): Command {
  const value = on ? 'on' : 'off';
  return {
    entityId,
    domain,
    service: `turn_${value}`,
    expected: { state: value },
    done: (state) => state.state === value,
  };
}

export function speed(entityId: string, percentage: number, step: number): Command {
  if (percentage === 0) return toggle('fan', entityId, false);
  return {
    entityId,
    domain: 'fan',
    service: 'set_percentage',
    data: { percentage },
    expected: { state: 'on', attributes: { percentage } },
    // A fan with three speeds answers with the one nearest.
    done: (state) =>
      Math.abs(number(state.attributes.percentage, -100) - percentage) <= Math.max(2, step / 2),
  };
}

/** « Less » and « more » of a wide tile; nothing where they would change nothing. */
function steps(
  text: Parameters<Template>[0]['text'],
  now: number,
  [min, max, by]: [number, number, number],
  to: (value: number) => Command,
): Button[] {
  const step = (label: string, icon: string, next: number) => ({
    label,
    icon,
    command: next === now ? undefined : to(next),
  });
  return [
    step(text('wall_lower'), 'ui-minus', Math.max(min, now - by)),
    step(text('wall_raise'), 'ui-plus', Math.min(max, now + by)),
  ];
}

export const fan: Template = ({ hass, entityId, state, text }) => {
  const on = state.state === 'on';
  const command = toggle('fan', entityId, !on);
  const view: View = {
    word: stateWord(hass, state),
    quiet: onOff(state),
    written: true,
    active: on,
    tap: command,
    circle: command,
    sheet: true,
    spins: on,
  };
  if (!(number(state.attributes.supported_features, 0) & SET_SPEED)) return view;
  const shown = on ? Math.round(number(state.attributes.percentage, 0)) : 0;
  const step = Math.max(1, number(state.attributes.percentage_step, 1));
  if (on) {
    view.figure = { value: String(shown), unit: '%' };
    view.wide = `${shown} %`;
  }
  view.gauge = {
    label: text('wall_speed'),
    value: shown / 100,
    // Never finer than a tenth: a press of the plus has to be seen.
    step: Math.max(0.1, step / 100),
    figure: (value) => ({ value: String(Math.round(value * 100)), unit: '%' }),
    set: (value) => speed(entityId, Math.round(value * 100), step),
  };
  // A fan of a few speeds shows them.
  if (step >= 20) view.gauge.cuts = Math.round(100 / step);
  view.keys = true;
  view.buttons = steps(text, shown, [0, 100, Math.max(STEP, step)], (value) =>
    speed(entityId, Math.round(value), step),
  );
  return view;
};

export function target(entityId: string, humidity: number): Command {
  return {
    entityId,
    domain: 'humidifier',
    service: 'set_humidity',
    data: { humidity },
    expected: { attributes: { humidity } },
    done: (state) => Math.abs(number(state.attributes.humidity, -100) - humidity) <= 1,
  };
}

export const humidifier: Template = ({ hass, entityId, state, text }) => {
  const on = state.state === 'on';
  const command = toggle('humidifier', entityId, !on);
  const view: View = {
    word: stateWord(hass, state),
    quiet: onOff(state),
    written: true,
    active: on,
    tap: command,
    circle: command,
    sheet: true,
    tint: COLD,
    tintGauge: true,
  };
  // Every humidifier takes a target: off, it may say none (specs/006-home-screens, FR-033).
  const { humidity: wanted, current_humidity: measured } = state.attributes;
  const known = typeof wanted === 'number';
  const min = number(state.attributes.min_humidity, 0);
  const max = number(state.attributes.max_humidity, 100);
  const step = number(state.attributes.target_humidity_step, 1);
  const at = (part: number) =>
    Math.min(max, Math.max(min, Math.round((min + part * (max - min)) / step) * step));
  const of = (value: number) => Math.min(1, Math.max(0, (value - min) / (max - min)));
  view.gauge = {
    label: text('wall_target_humidity'),
    value: known ? of(wanted) : 0,
    step: Math.max(0.05, step / (max - min)),
    figure: (value) => ({ value: known ? String(at(value)) : '—', unit: '%' }),
    set: (value) => (known ? target(entityId, at(value)) : undefined),
  };
  if (typeof measured === 'number') {
    view.gauge.mark = of(measured);
    view.head = text('wall_measured', { value: `${Math.round(measured)} %` });
  }
  if (!known) return view;
  if (on) {
    view.figure = { value: String(Math.round(wanted)), unit: '%' };
    view.shows = true;
    view.wide = text('wall_wanted', { value: `${Math.round(wanted)} %` });
    view.keys = true;
    view.buttons = steps(text, wanted, [min, max, step], (value) => target(entityId, value));
  }
  return view;
};
