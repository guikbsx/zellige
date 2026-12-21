// The plugs (docs/produit/domaines.md). The other toggles join with their story.
import type { Command } from '../commands';
import { stateWord, type Template } from './types';

export const plug: Template = ({ hass, entityId, state }) => {
  const on = state.state === 'on';
  const value = on ? 'off' : 'on';
  const toggle: Command = {
    entityId,
    domain: 'switch',
    service: `turn_${value}`,
    expected: { state: value },
    done: (current) => current.state === value,
  };
  return { word: stateWord(hass, state), active: on, tap: toggle, circle: toggle, sheet: false };
};
