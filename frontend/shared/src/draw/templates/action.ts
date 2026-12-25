// The scenes, actions and buttons (docs/produit/domaines.md). They run at a
// tap. A button that restarts a device, or installs its firmware, asks first, by
// a gauge to push on its full screen (FR-011).
import { RISKY_BUTTONS } from '../../actions';
import { domainOf } from '../../domains';
import type { HassState } from '../../hass';

import type { Command } from '../commands';
import type { Template, View } from './types';

// Said by its name alone when an integration gives a restart button no class: a
// restart is never one touch away (FR-011), and a push too many costs little.
const RESTARTS = /(^|_)(restart|reboot|redemarr[a-z]*)(_|$)/;

/** Whether a button restarts or installs: then it asks for a push. */
export const needsPush = (state: HassState) =>
  domainOf(state.entity_id) === 'button' &&
  (RISKY_BUTTONS.includes(state.attributes.device_class as string) ||
    RESTARTS.test(state.entity_id.split('.')[1] ?? ''));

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

function stop(entityId: string): Command {
  return {
    entityId,
    domain: 'script',
    service: 'turn_off',
    expected: { state: 'off' },
    done: (state) => state.state === 'off',
  };
}

export const action: Template = ({ entityId, state, text }) => {
  const domain = domainOf(entityId);
  const view: View = {
    word: '',
    active: false,
    go: true,
    plain: true,
    sheet: false,
    action: { label: text('wall_run'), icon: 'ui-check' },
  };
  if (needsPush(state)) {
    const update = state.attributes.device_class === 'update';
    // Never from a first touch: the full screen asks for a push.
    return {
      ...view,
      word: text(update ? 'wall_update' : 'wall_restart'),
      tap: 'sheet',
      circle: 'sheet',
      chevron: true,
      sheet: true,
    };
  }
  // A script that runs is stopped by the same touch.
  if (domain === 'script' && state.state === 'on') {
    const halt = stop(entityId);
    return {
      ...view,
      word: text('wall_active'),
      written: true,
      plain: false,
      active: true,
      go: false,
      busy: true,
      cue: text('wall_stop'),
      action: { label: text('wall_stop'), icon: 'media-stop' },
      tap: halt,
      circle: halt,
    };
  }
  const command = run(entityId, state);
  const done: View = { ...view, tap: command, circle: command };
  if (domain === 'scene') {
    done.word = text('wall_scene');
    done.plain = false;
  }
  if (domain === 'script') done.cue = text('wall_run');
  return done;
};
