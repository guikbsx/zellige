// The lists of modes (docs/produit/domaines.md): the tile says the option in
// force, and a touch opens the options in big buttons.
import { domainOf } from '@zellige/shared/domains';

import type { Command } from '../commands';
import { stateWord, type Template } from './types';

export function choose(entityId: string, option: string): Command {
  return {
    entityId,
    domain: domainOf(entityId),
    service: 'select_option',
    data: { option },
    expected: { state: option },
    done: (state) => state.state === option,
  };
}

export const selector: Template = ({ hass, state, text }) => {
  const word = stateWord(hass, state);
  return {
    word,
    active: false,
    figure: { value: word, unit: '' },
    reading: true,
    tap: 'sheet',
    circle: 'sheet',
    action: { label: text('wall_adjust'), icon: 'select' },
    sheet: true,
  };
};
