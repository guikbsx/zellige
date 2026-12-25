// The numbers (docs/produit/domaines.md): the value in force, and a gauge on its
// bounds and its step. The unit is the one the entity says.
import { domainOf } from '../../domains';
import type { Hass, HassState } from '../../hass';

import type { Command } from '../commands';
import { type Figure, number, stateWord, type Template, type View } from './types';

/** A value as Home Assistant writes it for this entity, split from its unit. */
export function figureOf(hass: Hass, state: HassState, value: number): Figure {
  const written = hass.formatEntityState?.(state, String(value)) ?? String(value);
  const unit = state.attributes.unit_of_measurement;
  if (typeof unit === 'string' && unit && written.endsWith(unit)) {
    return { value: written.slice(0, -unit.length).trim(), unit };
  }
  return { value: written, unit: '' };
}

export function setValue(entityId: string, value: number, step: number): Command {
  return {
    entityId,
    domain: domainOf(entityId),
    service: 'set_value',
    data: { value },
    expected: { state: String(value) },
    done: (state) => Math.abs(Number(state.state) - value) <= step / 2 + 1e-9,
  };
}

export const value: Template = ({ hass, entityId, state, text }) => {
  const view: View = {
    word: stateWord(hass, state),
    active: false,
    reading: true,
    tap: 'sheet',
    circle: 'sheet',
    action: { label: text('wall_adjust'), icon: 'number' },
    sheet: true,
  };
  const current = parseFloat(state.state);
  if (Number.isNaN(current)) return view;
  view.figure = figureOf(hass, state, current);
  const min = number(state.attributes.min, 0);
  const max = number(state.attributes.max, 100);
  const step = number(state.attributes.step, 1);
  if (!(max > min) || !(step > 0)) return view;
  // Round to the step, and to the digits it has: 0.1 + 0.2 is not 0.3.
  const digits = (String(step).split('.')[1] ?? '').length;
  const at = (part: number) => {
    const snapped = Math.min(
      max,
      Math.max(min, min + Math.round((part * (max - min)) / step) * step),
    );
    return Number(snapped.toFixed(digits));
  };
  view.lights = true;
  view.gauge = {
    label: text('wall_value'),
    value: Math.min(1, Math.max(0, (current - min) / (max - min))),
    // A press of the plus moves at least a twentieth of the way.
    step: Math.max(step, (max - min) / 20) / (max - min),
    figure: (part) => figureOf(hass, state, at(part)),
    set: (part) => setValue(entityId, at(part), step),
  };
  return view;
};
