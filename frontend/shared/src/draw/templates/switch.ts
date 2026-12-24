// The switches (docs/produit/domaines.md): a plug, a virtual switch, an
// automation, a remote. Each has one gesture, on or off, and no full screen.
import type { Command } from '../commands';
import { onOff, stateWord, type Template } from './types';

export function flip(entityId: string, domain: string, on: boolean): Command {
  const value = on ? 'on' : 'off';
  return {
    entityId,
    domain,
    service: `turn_${value}`,
    expected: { state: value },
    done: (state) => state.state === value,
  };
}

const toggle =
  (domain: string): Template =>
  ({ hass, entityId, state }) => {
    const on = state.state === 'on';
    const command = flip(entityId, domain, !on);
    return {
      word: stateWord(hass, state),
      quiet: onOff(state),
      active: on,
      tap: command,
      circle: command,
      sheet: false,
    };
  };

export const plug = toggle('switch');

export const virtual = toggle('input_boolean');

export const remote = toggle('remote');

// Never "run now": an automation is switched on or paused, nothing else.
export const automation: Template = ({ entityId, state, text }) => {
  const on = state.state === 'on';
  const command = flip(entityId, 'automation', !on);
  return {
    word: text(on ? 'wall_automation_active' : 'wall_paused'),
    // Enabled or not: the colour says it.
    quiet: onOff(state),
    active: on,
    tap: command,
    circle: command,
    sheet: false,
  };
};
