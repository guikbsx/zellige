// SC-005: no tap, circle, long press, half-pushed gauge or button of a full
// screen sends the risky way, for any domain and any state. The domains come
// from the table, so a new template is tried too.
import './setup';
import { describe, expect, it } from 'vitest';

import { DOMAINS } from '@zellige/shared/domains';

import type { Command } from '../src/commands';
import { sheetFor } from '../src/sheets';
import { templateFor } from '@zellige/shared/draw/templates';
import type { View } from '@zellige/shared/draw/templates/types';

const STATES = [
  'on',
  'off',
  'locked',
  'unlocked',
  'locking',
  'jammed',
  'open',
  'opening',
  'closed',
  'closing',
  'idle',
  'playing',
  'docked',
  'cleaning',
  'armed_away',
  'disarmed',
  'triggered',
  'heat',
  'auto',
  'unknown',
  'unavailable',
  '2027-01-01T00:00:00+00:00',
  '12',
];

const CLASSES = [
  undefined,
  'garage',
  'gate',
  'door',
  'window',
  'water',
  'gas',
  'restart',
  'update',
];

const EVERYTHING = {
  supported_features: 0xffff,
  supported_color_modes: ['color_temp', 'hs'],
  hvac_modes: ['off', 'heat', 'cool'],
  preset_modes: ['eco'],
  temperature: 20,
  current_position: 0,
  brightness: 100,
};

const ACCESS = ['garage', 'gate', 'door'];

// Where a finger can let go of a gauge: short of the very top, and at it.
const PARTS = [0, 0.01, 0.25, 0.5, 0.75, 0.99, 1];

/** An access or a valve: what a gauge pushed to the top may open. */
const isOpening = (domain: string, deviceClass: string | undefined) =>
  domain === 'valve' || (domain === 'cover' && ACCESS.includes(deviceClass ?? ''));

function risky(command: Command, deviceClass: string | undefined, value: string) {
  const action = `${command.domain}.${command.service}`;
  if (['lock.unlock', 'lock.open', 'siren.turn_on', 'valve.open_valve'].includes(action)) {
    return true;
  }
  if (action === 'button.press') return deviceClass === 'restart' || deviceClass === 'update';
  if (action.startsWith('alarm_control_panel.')) return action.endsWith('disarm');
  // Setting a position opens too, unless the position is "closed".
  const sets =
    ['cover.set_cover_position', 'valve.set_valve_position'].includes(action) &&
    command.data?.position !== 0;
  const opens = sets || ['cover.open_cover', 'cover.toggle', 'valve.toggle'].includes(action);
  return opens && isOpening(command.domain, deviceClass) && value !== 'open';
}

/**
 * Where letting go of a gauge sends what FR-011 forbids. On the grid, only a
 * closed opening opens from its gauge, and only pushed all the way up.
 */
function forbidden(
  view: View,
  domain: string,
  deviceClass: string | undefined,
  value: string,
): number[] {
  return PARTS.filter((part) => {
    const command = view.gauge?.set(part);
    if (!command || !risky(command, deviceClass, value)) return false;
    return part < 1 || !isOpening(domain, deviceClass);
  });
}

describe('no risky action from one touch', () => {
  it.each(Object.keys(DOMAINS))('%s', (domain) => {
    for (const value of STATES) {
      for (const deviceClass of CLASSES) {
        const entityId = `${domain}.thing`;
        const context = {
          hass: {},
          entityId,
          state: {
            entity_id: entityId,
            state: value,
            attributes: { ...EVERYTHING, device_class: deviceClass },
          },
          level: undefined,
          text: (key: string) => key,
        };
        const view = templateFor(domain)(context);
        const choices = sheetFor(domain)(context).groups.flatMap((group) => group.choices);
        const commands = [view.tap, view.circle, ...choices.map((choice) => choice.command)].filter(
          (command): command is Command => typeof command === 'object',
        );

        expect(commands.filter((command) => risky(command, deviceClass, value))).toEqual([]);
        expect(forbidden(view, domain, deviceClass, value)).toEqual([]);
      }
    }
  });
});

// No template has such a gauge yet: these prove the check above would see one.
describe('the check of the gauges', () => {
  const view = (domain: string, service: string, data: (part: number) => object): View => ({
    word: '',
    active: false,
    sheet: true,
    gauge: {
      label: '',
      value: 0,
      step: 0.1,
      figure: () => ({ value: '', unit: '' }),
      set: (part) => ({
        entityId: `${domain}.thing`,
        domain,
        service,
        data: { ...data(part) },
        expected: {},
        done: () => true,
      }),
    },
  });
  const position = (part: number) => ({ position: Math.round(part * 100) });

  it('refuses a garage that moves before the top', () => {
    const garage = view('cover', 'set_cover_position', position);

    expect(forbidden(garage, 'cover', 'garage', 'closed')).toEqual([0.01, 0.25, 0.5, 0.75, 0.99]);
    expect(forbidden(garage, 'cover', 'garage', 'open')).toEqual([]);
    expect(forbidden(garage, 'cover', 'shutter', 'closed')).toEqual([]);
  });

  it('refuses a lock that unlocks from the grid, even pushed to the top', () => {
    const lock = view('lock', 'unlock', () => ({}));

    expect(forbidden(lock, 'lock', undefined, 'locked')).toEqual(PARTS);
  });
});

// Every risky way is behind a gauge pushed to the top or, for an alarm that has
// a code, the keypad: the full screen offers nothing else for it.
describe('the risky ways of the full screens', () => {
  const ask = (domain: string, value: string, attributes: Record<string, unknown>) => {
    const entityId = `${domain}.thing`;
    return sheetFor(domain)({
      hass: {},
      entityId,
      state: { entity_id: entityId, state: value, attributes },
      level: undefined,
      text: (key: string) => key,
    });
  };
  const features = { supported_features: 15, current_position: 0 };

  it.each([
    ['lock', 'locked', {}, 'lock.unlock'],
    ['siren', 'off', { supported_features: 3 }, 'siren.turn_on'],
    ['cover', 'closed', { ...features, device_class: 'garage' }, 'cover.open_cover'],
    ['cover', 'closed', { ...features, device_class: 'gate' }, 'cover.open_cover'],
    ['cover', 'closed', { ...features, device_class: 'door' }, 'cover.open_cover'],
    ['valve', 'closed', features, 'valve.open_valve'],
    ['button', 'unknown', { device_class: 'restart' }, 'button.press'],
    ['button', 'unknown', { device_class: 'update' }, 'button.press'],
    [
      'alarm_control_panel',
      'armed_away',
      { supported_features: 7 },
      'alarm_control_panel.alarm_disarm',
    ],
  ])('%s %s %j is pushed to', (domain, value, attributes, action) => {
    const { push, groups } = ask(domain, value, attributes);

    expect(push?.command).toMatchObject({
      domain: action.split('.')[0],
      service: action.split('.')[1],
    });
    expect(groups.flatMap((group) => group.choices.map((choice) => choice.command))).toEqual(
      expect.not.arrayContaining([expect.objectContaining({ service: action.split('.')[1] })]),
    );
  });

  it('asks for the code of an alarm on a keypad, and for nothing else', () => {
    const { push, keypad } = ask('alarm_control_panel', 'armed_away', {
      supported_features: 7,
      code_format: 'number',
    });

    expect(push).toBeUndefined();
    expect(keypad?.enter).toMatchObject({ service: 'alarm_disarm' });
    expect(keypad?.format).toBe('number');
  });
});
