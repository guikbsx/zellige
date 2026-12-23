import { describe, expect, it } from 'vitest';

import { allowedEntity, rowOf, shownCount, targetsOf } from '../src/actions';
import type { States } from '../src/hass';
import type { Rooms } from '../src/layout';

const state = (entity_id: string, attributes: Record<string, unknown> = {}) => ({
  entity_id,
  state: 'on',
  attributes,
});

const states: States = {
  'cover.shutter': state('cover.shutter', { device_class: 'shutter' }),
  'cover.plain': state('cover.plain'),
  'cover.garage': state('cover.garage', { device_class: 'garage' }),
  'cover.gate': state('cover.gate', { device_class: 'gate' }),
  'cover.door': state('cover.door', { device_class: 'door' }),
  'cover.window': state('cover.window', { device_class: 'window' }),
  'cover.damper': state('cover.damper', { device_class: 'damper' }),
  'button.bell': state('button.bell'),
  'button.router': state('button.router', { device_class: 'restart' }),
  'scene.evening': state('scene.evening'),
};

const placed = (entity_id: string, area_id: string | null) => ({ entity_id, area_id });

const rooms: Rooms = {
  areas: [],
  lights: [placed('light.sofa', 'salon'), placed('light.sink', 'cuisine'), placed('light.x', null)],
  covers: Object.keys(states)
    .filter((id) => id.startsWith('cover.'))
    .map((id) => placed(id, 'salon')),
  players: [placed('media_player.speaker', 'cuisine')],
  openings: [],
  safety: [],
  alarms: [],
  cleaners: [],
  persons: [],
  weather: [],
};

describe('the row of actions', () => {
  it('holds « Tout éteindre » while nobody set it and there is a light', () => {
    expect(rowOf(null, true)).toEqual([{ kind: 'lights' }]);
    expect(rowOf(undefined, false)).toEqual([]);
    // An emptied row stays empty; the same list is given back each time.
    expect(rowOf([], true)).toEqual([]);
    expect(rowOf(null, true)).toBe(rowOf(undefined, true));
  });

  it('shows three capsules on a square, all of them elsewhere', () => {
    expect(shownCount('square')).toBe(3);
    expect(shownCount('portrait')).toBe(8);
  });

  it('never runs a risky action', () => {
    for (const id of ['lock.door', 'cover.garage', 'valve.gas', 'siren.roof', 'light.a']) {
      expect(allowedEntity(id), id).toBe(false);
    }
    expect(allowedEntity('alarm_control_panel.house')).toBe(false);
    expect(allowedEntity('button.router', 'restart')).toBe(false);
    expect(allowedEntity('button.router', 'update')).toBe(false);
    expect(allowedEntity('button.bell', undefined)).toBe(true);
    for (const id of ['scene.a', 'script.a', 'automation.a', 'input_button.a']) {
      expect(allowedEntity(id), id).toBe(true);
    }
  });

  it('reaches the rooms of the screen, or the whole house without any', () => {
    const lights = { kind: 'lights' } as const;
    expect(targetsOf(lights, rooms, states, ['salon'])).toEqual(['light.sofa']);
    expect(targetsOf(lights, rooms, states, ['salon', 'cuisine'])).toEqual([
      'light.sofa',
      'light.sink',
    ]);
    expect(targetsOf(lights, rooms, states, [])).toHaveLength(3);
    expect(targetsOf({ kind: 'media_pause' }, rooms, states, ['cuisine'])).toEqual([
      'media_player.speaker',
    ]);
    expect(targetsOf(lights, undefined, states, [])).toEqual([]);
  });

  it('moves shutters only, never a way into the house', () => {
    for (const kind of ['covers_open', 'covers_close'] as const) {
      expect(targetsOf({ kind }, rooms, states, [])).toEqual(['cover.shutter', 'cover.plain']);
    }
  });

  it('runs an action of its own only when it is there and safe', () => {
    const run = (entity_id: string) =>
      targetsOf({ kind: 'entity', entity_id }, rooms, states, ['salon']);
    expect(run('scene.evening')).toEqual(['scene.evening']);
    expect(run('button.bell')).toEqual(['button.bell']);
    expect(run('button.router')).toEqual([]);
    expect(run('scene.gone')).toEqual([]);
    expect(targetsOf({ kind: 'entity' }, rooms, states, [])).toEqual([]);
  });
});
