// The options of a list of modes, in large tiles, two by two (specs/008, FR-010): Home
// Assistant's own words.
import { html } from 'lit';

import { choose } from '@zellige/shared/draw/templates/selector';
import { stateWord } from '@zellige/shared/draw/templates/types';

import { touch } from '../touch';
import type { PanelOf } from './panel';

export const selectorPanel: PanelOf = ({ hass, entityId, state, text, send }) => {
  const options = (state.attributes.options ?? []) as string[];
  const current = hass.formatEntityState?.(state) ?? stateWord(hass, state);
  return {
    subtitle: current,
    power: false,
    body: html`<div
      class=${options.length > 4 ? 'picks' : 'picks few'}
      data-list="options"
      role="group"
      aria-label=${text('wall_options')}
    >
      ${options.map((option) => {
        const on = state.state === option;
        return html`<button
          type="button"
          class=${on ? 'pick on' : 'pick'}
          aria-pressed=${String(on)}
          ${touch(() => ({ tap: () => send(choose(entityId, option)) }))}
        >
          <span>${hass.formatEntityState?.(state, option) ?? option}</span>
        </button>`;
      })}
    </div>`,
  };
};
