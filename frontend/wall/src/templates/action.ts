// The scenes, actions and buttons (docs/produit/domaines.md). They run at a
// tap. A button that restarts something asks first, by a gauge to push on its
// full screen (FR-011).
import { domainOf } from '@zellige/shared/domains';
import type { HassState } from '@zellige/shared/hass';
import type { PlainKey } from '@zellige/shared/strings';

import type { Command } from '../commands';
import type { Template } from './types';

const WORDS: Record<string, PlainKey> = {
  scene: 'wall_scene',
  script: 'wall_action',
  button: 'wall_button',
  input_button: 'wall_button',
};

export const restarts = (state: HassState) =>
  domainOf(state.entity_id) === 'button' && state.attributes.device_class === 'restart';

export function run(entityId: string, state: HassState): Command {
  const domain = domainOf(entityId);
  const before = state.attributes.last_triggered;
  return {
    entityId,
    domain,
    service: domain === 'scene' || domain === 'script' ? 'turn_on' : 'press',
    expected: {},
    // The state of a scene or a button is the time it was last used; a script
    // is on while it runs, and notes the time it started.
    done: (current) =>
      current.state !== state.state ||
      (domain === 'script' && current.attributes.last_triggered !== before),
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
  if (restarts(state)) {
    // Never from a first touch: the full screen asks for a push.
    return { ...view, tap: 'sheet', circle: 'sheet', chevron: true, sheet: true };
  }
  const command = run(entityId, state);
  return { ...view, tap: command, circle: command };
};
