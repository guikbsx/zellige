// The lights (docs/produit/domaines.md). Fans and humidifiers join with their
// story.
import type { HassState } from '@zellige/shared/hass';

import type { Command } from '../commands';
import { stateWord, type Template, type View } from './types';

const WITHOUT_BRIGHTNESS = ['onoff', 'unknown'];

export function percent(state: HassState): number | undefined {
  const { brightness } = state.attributes;
  if (state.state !== 'on' || typeof brightness !== 'number') return undefined;
  return Math.max(1, Math.round((brightness * 100) / 255));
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
    active: on,
    tap: toggle,
    circle: toggle,
    sheet: true,
  };
  if (!dimmable(state)) return view;
  const shown = percent(state);
  if (shown !== undefined) view.figure = { value: String(shown), unit: '%' };
  view.gauge = {
    label: text('wall_brightness'),
    // On without a known intensity: a full gauge until it arrives.
    value: on ? (shown ?? 100) / 100 : 0,
    step: 0.1,
    figure: (value) => ({ value: String(Math.round(value * 100)), unit: '%' }),
    set: (value) => intensity(entityId, Math.round(value * 100)),
  };
  return view;
};
