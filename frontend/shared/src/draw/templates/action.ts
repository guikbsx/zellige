// The scenes, actions and buttons (docs/produit/domaines.md). They run at a
// tap. A button that restarts a device, or installs its firmware, asks first, by
// a gauge to push on its full screen (FR-011).
import { RISKY_BUTTONS } from '../../actions';
import { domainOf } from '../../domains';
import type { HassState } from '../../hass';
import type { PlainKey } from '../../strings';

import type { Command } from '../commands';
import type { Template } from './types';

const WORDS: Record<string, PlainKey> = {
  scene: 'wall_scene',
  script: 'wall_action',
  button: 'wall_button',
  input_button: 'wall_button',
};

export const needsPush = (state: HassState) =>
  domainOf(state.entity_id) === 'button' &&
  RISKY_BUTTONS.includes(state.attributes.device_class as string);

const SERVICES: Record<string, string> = {
  // From the row of actions only: the tile of an automation switches it on or off.
  automation: 'trigger',
  scene: 'turn_on',
  script: 'turn_on',
};

export function run(entityId: string, state: HassState): Command {
  const domain = domainOf(entityId);
  const before = state.attributes.last_triggered;
  const noted = domain === 'script' || domain === 'automation';
  return {
    entityId,
    domain,
    service: SERVICES[domain] ?? 'press',
    expected: {},
    // The state of a scene or a button is the time it was last used; a script
    // is on while it runs, and an automation notes the time it started, as a script does.
    done: (current) =>
      current.state !== state.state || (noted && current.attributes.last_triggered !== before),
  };
}

export const action: Template = ({ entityId, state, text }) => {
  const domain = domainOf(entityId);
  const running = domain === 'script' && state.state === 'on';
  const view = {
    word: text(running ? 'wall_active' : WORDS[domain]!),
    active: false,
    go: true,
    plain: true,
    sheet: false,
    action: { label: text('wall_run'), icon: 'ui-check' },
  };
  if (needsPush(state)) {
    // Never from a first touch: the full screen asks for a push.
    return { ...view, tap: 'sheet', circle: 'sheet', chevron: true, sheet: true };
  }
  const command = run(entityId, state);
  return { ...view, tap: command, circle: command };
};
