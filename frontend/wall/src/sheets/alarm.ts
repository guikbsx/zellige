// The full screen of an alarm: the modes it declares, and the code to disarm it
// on a keypad. The code never goes into a command: the screen sends it with the
// call and forgets it (FR-012; research.md, R18).
import type { HassState } from '@zellige/shared/hass';
import type { PlainKey } from '@zellige/shared/strings';

import type { Command } from '../commands';
import {
  type Choice,
  type Controls,
  number,
  type Sheet,
} from '@zellige/shared/draw/templates/types';

// AlarmControlPanelEntityFeature of Home Assistant.
const MODES: Array<[string, number, string, PlainKey]> = [
  ['armed_away', 2, 'alarm_arm_away', 'wall_arm_away'],
  ['armed_home', 1, 'alarm_arm_home', 'wall_arm_home'],
  ['armed_night', 4, 'alarm_arm_night', 'wall_arm_night'],
  ['armed_vacation', 32, 'alarm_arm_vacation', 'wall_arm_vacation'],
  ['armed_custom_bypass', 16, 'alarm_arm_custom_bypass', 'wall_arm_custom'],
];

// What the alarm shows once its exit delay is on.
const UNDERWAY = ['arming', 'pending'];

export function disarm(entityId: string): Command {
  return {
    entityId,
    domain: 'alarm_control_panel',
    service: 'alarm_disarm',
    expected: { state: 'disarmed' },
    done: (state) => state.state === 'disarmed',
  };
}

function arm(entityId: string, target: string, service: string): Command {
  return {
    entityId,
    domain: 'alarm_control_panel',
    service,
    expected: { state: target },
    done: (state) => state.state === target || UNDERWAY.indexOf(state.state) >= 0,
  };
}

export const protectedBy = (state: HassState) => typeof state.attributes.code_format === 'string';

// AlarmControlPanelEntityFeature.TRIGGER.
const TRIGGER = 8;

function trigger(entityId: string): Command {
  return {
    entityId,
    domain: 'alarm_control_panel',
    service: 'alarm_trigger',
    expected: { state: 'triggered' },
    done: (state) => state.state === 'triggered' || UNDERWAY.indexOf(state.state) >= 0,
  };
}

export const alarmSheet: Sheet = ({ hass, entityId, state, text }) => {
  const declared = number(state.attributes.supported_features, 0);
  const coded = protectedBy(state);
  const armed = state.state !== 'disarmed';
  const ringing = state.state === 'triggered';
  // Without a word on it, Home Assistant asks the code to arm too.
  const codeToArm = coded && state.attributes.code_arm_required !== false;
  const controls: Controls = { groups: [], noPower: true };
  if (ringing) controls.triggered = true;
  const by = state.attributes.changed_by;

  const modes: Choice[] = MODES.filter(([, flag]) => declared & flag).map(
    ([target, , service, label]) => ({
      label: text(label),
      icon: `alarm-${target === 'armed_custom_bypass' ? 'custom' : target.slice('armed_'.length)}`,
      selected: state.state === target,
      coded: codeToArm,
      command: arm(entityId, target, service),
    }),
  );
  // Armed, one only disarms: another mode is chosen once disarmed.
  if (!armed && modes.length) {
    controls.modes = modes;
    controls.groups.push({ title: text('wall_arm'), style: 'list', choices: modes });
  }

  if (coded && (armed || codeToArm)) {
    const verb = text(armed ? 'wall_disarm' : 'wall_arm').toLocaleLowerCase(hass.language);
    controls.keypad = {
      heading: text('wall_code_to', { verb }),
      hint:
        armed && typeof by === 'string' && by
          ? text('wall_changed_by', { name: by })
          : text(armed ? 'wall_code_hint' : 'wall_code_arm_hint'),
      format: state.attributes.code_format === 'text' ? 'text' : 'number',
      ...(armed ? { enter: disarm(entityId) } : { choices: modes }),
    };
    return controls;
  }
  if (armed) {
    // No code in Home Assistant: a push stands in for it.
    controls.push = { label: text('wall_disarm'), command: disarm(entityId) };
    controls.stage = {
      card: {
        icon: 'lock',
        on: true,
        ...(typeof by === 'string' && by ? { note: text('wall_changed_by', { name: by }) } : {}),
      },
      moves: [],
      bars: [],
      hint: text('wall_push_hint', {
        verb: text('wall_disarm').toLocaleLowerCase(hass.language),
      }),
    };
    return controls;
  }
  if (declared & TRIGGER) {
    controls.push = { label: text('wall_trigger'), command: trigger(entityId) };
  }
  return controls;
};
