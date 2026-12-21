// SC-005: no tap, circle or long press sends the risky way, for any domain and
// any state. The domains come from the table, so a new template is tried too.
import './setup';
import { describe, expect, it } from 'vitest';

import { DOMAINS } from '@zellige/shared/domains';

import type { Command } from '../src/commands';
import { templateFor } from '../src/templates';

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

const CLASSES = [undefined, 'garage', 'gate', 'door', 'window', 'water', 'gas', 'restart'];

const EVERYTHING = {
  supported_features: 0xffff,
  supported_color_modes: ['brightness'],
  hvac_modes: ['off', 'heat'],
  temperature: 20,
  current_position: 0,
  brightness: 100,
};

const ACCESS = ['garage', 'gate', 'door'];

function risky(command: Command, deviceClass: string | undefined, value: string) {
  const action = `${command.domain}.${command.service}`;
  if (['lock.unlock', 'lock.open', 'siren.turn_on', 'valve.open_valve'].includes(action)) {
    return true;
  }
  if (action === 'button.press') return deviceClass === 'restart';
  if (action.startsWith('alarm_control_panel.')) return action.endsWith('disarm');
  const opens = ['cover.open_cover', 'cover.set_cover_position', 'cover.toggle'].includes(action);
  return opens && ACCESS.includes(deviceClass ?? '') && value !== 'open';
}

describe('no risky action from one touch', () => {
  it.each(Object.keys(DOMAINS))('%s', (domain) => {
    for (const value of STATES) {
      for (const deviceClass of CLASSES) {
        const entityId = `${domain}.thing`;
        const view = templateFor(domain)({
          hass: {},
          entityId,
          state: {
            entity_id: entityId,
            state: value,
            attributes: { ...EVERYTHING, device_class: deviceClass },
          },
          level: undefined,
          text: (key) => key,
        });
        const commands = [view.tap, view.circle].filter(
          (command): command is Command => typeof command === 'object',
        );

        expect(commands.filter((command) => risky(command, deviceClass, value))).toEqual([]);
      }
    }
  });
});
