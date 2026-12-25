// The full screens of the lock and the siren: the gauge to push for the risky way
// (FR-011). A lock that has a code asks for it on the keypad.
import { lockCommand, sirenOn } from '@zellige/shared/draw/templates/lock';
import {
  type Choice,
  type Controls,
  number,
  type Sheet,
} from '@zellige/shared/draw/templates/types';

import type { Command } from '../commands';

// LockEntityFeature and SirenEntityFeature of Home Assistant.
const LATCH = 1;
const TURN_ON = 1;
const TONES = 4;
const VOLUME_SET = 8;
const DURATION = 16;

/** Offered when the siren takes a duration: Home Assistant gives no list of them. */
const DURATIONS = [10, 30, 60];

function openLatch(entityId: string): Command {
  return {
    entityId,
    domain: 'lock',
    service: 'open',
    expected: {},
    done: (state) => state.state === 'open' || state.state === 'opening',
  };
}

/** A code made of digits takes the pad; any other, the keyboard. */
export const codeKind = (pattern: unknown): 'number' | 'text' =>
  /^\^?(\\d|\[0-9\])/.test(String(pattern)) ? 'number' : 'text';

export const lockSheet: Sheet = ({ hass, entityId, state, text }) => {
  const by = state.attributes.changed_by;
  const locked = state.state === 'locked' || state.state === 'jammed';
  const latched = (number(state.attributes.supported_features, 0) & LATCH) !== 0;
  const coded = typeof state.attributes.code_format === 'string';
  const open = text('wall_open_latch');
  const controls: Controls = {
    groups: [],
    noPower: true,
    stage: {
      card: {
        icon: locked ? 'lock' : 'lock-open',
        ...(typeof by === 'string' && by ? { note: text('wall_changed_by', { name: by }) } : {}),
        on: !locked,
      },
      moves: [],
      bars: [],
    },
  };
  const verb = (key: string) => key.toLocaleLowerCase(hass.language);

  if (coded) {
    const choices: Choice[] = latched
      ? [{ label: open, selected: false, command: openLatch(entityId), coded: true }]
      : [];
    controls.keypad = {
      heading: text('wall_code_to', { verb: verb(text(locked ? 'wall_unlock' : 'wall_lock')) }),
      hint: text('wall_code_hint'),
      format: codeKind(state.attributes.code_format),
      enter: lockCommand(entityId, !locked),
      choices,
    };
    delete controls.stage;
    return controls;
  }

  if (locked) {
    controls.push = { label: text('wall_unlock'), command: lockCommand(entityId, false) };
    if (!latched) {
      controls.stage!.hint = text('wall_push_hint', { verb: verb(text('wall_unlock')) });
    }
  } else {
    const lock: Choice = {
      label: text('wall_lock'),
      icon: 'lock',
      selected: true,
      command: lockCommand(entityId, true),
    };
    controls.stage!.moves = [lock];
    controls.groups.push({ title: text('wall_lock'), style: 'moves', choices: [lock] });
  }
  if (latched) controls.latch = { label: open, command: openLatch(entityId) };
  return controls;
};

export const sirenSheet: Sheet = ({ hass, state, entityId, text }) => {
  const declared = number(state.attributes.supported_features, 0);
  const sounding = state.state === 'on';
  const controls: Controls = {
    groups: [],
    noPower: true,
    stage: { card: { icon: sounding ? 'siren' : 'siren-off', on: sounding }, moves: [], bars: [] },
  };
  if (sounding) {
    if (declared & 2) {
      const stop: Choice = {
        label: text('wall_stop'),
        icon: 'media-stop',
        selected: true,
        command: {
          entityId,
          domain: 'siren',
          service: 'turn_off',
          expected: { state: 'off' },
          done: (next) => next.state === 'off',
        },
      };
      controls.stage!.moves = [stop];
      controls.groups.push({ title: text('wall_stop'), style: 'moves', choices: [stop] });
    }
    return controls;
  }
  if (!(declared & TURN_ON)) return controls;
  controls.push = { label: text('wall_trigger'), command: sirenOn(entityId) };
  const listed = state.attributes.available_tones as unknown;
  const tones =
    declared & TONES && listed
      ? Array.isArray(listed)
        ? (listed as Array<string | number>).map((value) => ({ value, label: String(value) }))
        : Object.entries(listed as Record<string, string>).map(([value, label]) => ({
            value,
            label,
          }))
      : [];
  const durations = declared & DURATION ? DURATIONS : [];
  const volume = (declared & VOLUME_SET) !== 0;
  if (tones.length || durations.length || volume) {
    controls.siren = { tones, durations, volume };
  } else {
    controls.stage!.hint = text('wall_push_hint', {
      verb: text('wall_trigger').toLocaleLowerCase(hass.language),
    });
  }
  return controls;
};
