import './setup';
import { describe, expect, it } from 'vitest';

import type { Rooms } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';

import { clockText, lightsPhrase } from '@zellige/shared/draw/header';
import { entity, states } from './fake';

const rooms: Rooms = {
  areas: [{ id: 'living', name: 'Living room' }],
  lights: [
    { entity_id: 'light.ceiling', area_id: 'living' },
    { entity_id: 'light.floor', area_id: 'living' },
    { entity_id: 'light.kitchen', area_id: 'kitchen' },
  ],
  openings: [],
  safety: [],
  alarms: [],
  cleaners: [],
  persons: [],
  weather: [],
};

const phrase = (on: string[], areaId: string | null = 'living') =>
  lightsPhrase(
    states(
      ...rooms.lights.map((l) => entity(l.entity_id, on.includes(l.entity_id) ? 'on' : 'off')),
    ),
    rooms,
    areaId,
    sayer(() => undefined),
  );

describe('the lights of a room, as the editor asks for them', () => {
  it('counts the lights of its room that are on', () => {
    expect(phrase([])).toBe('Everything is off');
    expect(phrase(['light.kitchen'])).toBe('Everything is off');
    expect(phrase(['light.ceiling'])).toBe('1 light on');
    expect(phrase(['light.ceiling', 'light.floor', 'light.kitchen'])).toBe('2 lights on');
  });

  it('says nothing of the lights without a room, or before the rooms arrive', () => {
    expect(phrase(['light.ceiling'], null)).toBe('');
    expect(lightsPhrase({}, undefined, 'living', (key: string) => key)).toBe('');
  });

  it('writes the time as the account asks', () => {
    const evening = new Date(2027, 0, 1, 19, 42);

    expect(clockText({ language: 'fr', locale: { time_format: 'language' } }, evening)).toBe(
      '19:42',
    );
    expect(clockText({ language: 'en', locale: { time_format: '24' } }, evening)).toBe('19:42');
    expect(clockText({ language: 'en', locale: { time_format: '12' } }, evening)).toMatch(/7:42/);
    expect(clockText(undefined, evening)).toMatch(/42/);
  });
});
