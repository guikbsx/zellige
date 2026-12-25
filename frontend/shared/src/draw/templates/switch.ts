// The switches (docs/produit/domaines.md): a plug, a virtual switch, an
// automation, a remote. Each has one gesture, on or off, and no full screen.
import type { Command } from '../commands';
import { stateWord, type Template, type View } from './types';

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
  (domain: string, sheet = false): Template =>
  ({ hass, entityId, state, text }) => {
    const on = state.state === 'on';
    const command = flip(entityId, domain, !on);
    const view: View = {
      word: stateWord(hass, state),
      written: true,
      active: on,
      tap: command,
      circle: command,
      sheet,
    };
    // What was sent is all there is to know: each way has its own key.
    if (state.attributes.assumed_state !== true) return { ...view, toggle: true };
    return {
      ...view,
      word: text(on ? 'wall_assumed_on' : 'wall_assumed_off'),
      keys: true,
      buttons: [true, false].map((way) => ({
        label: text(way ? 'wall_turn_on' : 'wall_turn_off'),
        icon: 'power',
        text: way ? 'I' : 'O',
        command: flip(entityId, domain, way),
      })),
    };
  };

/** A plug has a full screen: its measures, its settings, the other sockets of its strip. */
export const plug = toggle('switch', true);

export const virtual = toggle('input_boolean');

export const remote = toggle('remote');

// Never "run now": an automation is switched on or paused, nothing else.
export const automation: Template = ({ entityId, state, text }) => {
  const on = state.state === 'on';
  const command = flip(entityId, 'automation', !on);
  return {
    word: text(on ? 'wall_automation_active' : 'wall_paused'),
    written: true,
    active: on,
    unlit: true,
    toggle: true,
    tap: command,
    circle: command,
    sheet: false,
  };
};
