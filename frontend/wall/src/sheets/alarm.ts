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

export const alarmSheet: Sheet = ({ entityId, state, text }) => {
  const declared = number(state.attributes.supported_features, 0);
  const coded = protectedBy(state);
  const armed = state.state !== 'disarmed';
  // Without a word on it, Home Assistant asks the code to arm too.
  const codeToArm = coded && state.attributes.code_arm_required !== false;
  const controls: Controls = { groups: [] };

  const choices: Choice[] = MODES.filter(([, flag]) => declared & flag).map(
    ([target, , service, label]) => ({
      label: text(label),
      selected: state.state === target,
      coded: codeToArm,
      command: arm(entityId, target, service),
    }),
  );
  if (choices.length) {
    // « Away » or « Night » alone would not say what a tap does.
    controls.groups.push({ title: text('wall_arm'), style: 'list', titled: true, choices });
  }

  if (coded && (armed || codeToArm)) {
    controls.keypad = {
      heading: text(armed ? 'wall_disarm' : 'wall_arm'),
      hint: text(armed ? 'wall_code_hint' : 'wall_code_arm_hint'),
      format: state.attributes.code_format === 'text' ? 'text' : 'number',
      ...(armed ? { enter: disarm(entityId) } : {}),
    };
  } else if (armed) {
    // No code in Home Assistant: a push stands in for it.
    controls.push = {
      label: text('wall_disarm'),
      icon: 'alarm-disarmed',
      command: disarm(entityId),
    };
  }
  return controls;
};
