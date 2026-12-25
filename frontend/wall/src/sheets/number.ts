// The full screen of a number (specs/008, FR-010): a gauge with its two large steps, or, for
// a number that is typed in Home Assistant, the value alone between them.
import { html } from 'lit';

import { figureOf, setValue } from '@zellige/shared/draw/templates/value';
import { number, stateWord } from '@zellige/shared/draw/templates/types';

import { type PanelOf, slab } from './panel';

/** Past this many steps, a number in « auto » is typed: Home Assistant does the same. */
const TYPED = 256;

export const numberPanel: PanelOf = (host) => {
  const { hass, entityId, state, text } = host;
  const current = parseFloat(state.state);
  const min = number(state.attributes.min, 0);
  const max = number(state.attributes.max, 100);
  const step = number(state.attributes.step, 1);
  if (Number.isNaN(current) || !(max > min) || !(step > 0)) {
    return { subtitle: stateWord(hass, state), power: false, body: html`` };
  }
  const { mode } = state.attributes;
  const typed = mode === 'box' || (mode !== 'slider' && (max - min) / step > TYPED);
  const digits = (String(step).split('.')[1] ?? '').length;
  const press = (way: 1 | -1) => {
    const next = Number(Math.min(max, Math.max(min, current + way * step)).toFixed(digits));
    if (next !== current) host.send(setValue(entityId, next, step));
  };
  const written = (value: number) => {
    const figure = figureOf(hass, state, value);
    return `${figure.value}${figure.unit ? ` ${figure.unit}` : ''}`;
  };
  const range = text('wall_range', { min: figureOf(hass, state, min).value, max: written(max) });
  const figure = figureOf(hass, state, current);
  const steps = (ways: Array<1 | -1>) =>
    ways.map((way) =>
      slab(text(way > 0 ? 'wall_raise' : 'wall_lower'), way > 0 ? 'ui-plus' : 'ui-minus', () =>
        press(way),
      ),
    );
  return {
    subtitle: typed && step !== 1 ? `${range}, ${text('wall_by', { value: step })}` : range,
    power: false,
    body: typed
      ? html`<div class="number-set">
          <p class="huge">
            ${figure.value}${figure.unit ? html`<small> ${figure.unit}</small>` : ''}
          </p>
          <div class="pair-of">${steps([-1, 1])}</div>
        </div>`
      : html`<div class="number-set side-by">
          ${host.gauge()}
          <div class="column-of">${steps([1, -1])}</div>
        </div>`,
  };
};
