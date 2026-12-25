// The order of the bar and the abnormal measures of the header (specs/008, FR-018 and FR-021).
import { describe, expect, it } from 'vitest';

import { measuresOf } from '../../src/draw/header';
import { barOf, type Capsule } from '../../src/draw/row';
import { DEFAULT_BAR, type Rooms } from '../../src/layout';

const state = (entity_id: string, value: string, attributes: Record<string, unknown> = {}) => ({
  entity_id,
  state: value,
  attributes,
});

const HASS = {
  states: {
    'person.alix': state('person.alix', 'home', { friendly_name: 'Alix' }),
    'light.ceiling': state('light.ceiling', 'on', { friendly_name: 'Ceiling' }),
    'scene.movie': state('scene.movie', 'x', { friendly_name: 'Movie' }),
    'sensor.damp': state('sensor.damp', '72', { device_class: 'humidity' }),
    'sensor.co2': state('sensor.co2', '640', { device_class: 'carbon_dioxide' }),
  },
};

const ROOMS = {
  areas: [{ id: 'salon', name: 'Salon' }],
  lights: [{ entity_id: 'light.ceiling', area_id: 'salon' }],
  openings: [],
  safety: [],
  alarms: [],
  cleaners: [],
  persons: ['person.alix'],
  weather: [],
  air: [
    { entity_id: 'sensor.damp', area_id: 'salon' },
    { entity_id: 'sensor.co2', area_id: 'salon' },
  ],
} as unknown as Rooms;

const text = ((key: string) => key) as never;
const EVENT = { key: 'event:x', name: 'Leak', icon: 'leak' } as Capsule;

const keys = (order: typeof DEFAULT_BAR.order) =>
  barOf(
    HASS,
    ROOMS,
    {
      actions: [{ kind: 'entity', entity_id: 'scene.movie' }, { kind: 'lights' }],
      areas: ['salon'],
      place: '',
      order,
    },
    [EVENT],
    text,
  ).map((one) => one.key);

describe('the bar', () => {
  it('puts the events in front, then people, lights and scenes', () => {
    const [first, second, third, fourth] = keys(undefined as never);

    expect([first, second]).toEqual(['event:x', 'people']);
    expect(third).toContain('lights');
    expect(fourth).toContain('scene.movie');
  });

  it('follows the order of the administrator', () => {
    const [, first, second, third] = keys(['scenes', 'people', 'lights']);

    expect(first).toContain('scene.movie');
    expect(second).toBe('people');
    expect(third).toContain('lights');
  });
});

describe('the measures of the header', () => {
  const header = { temperature: null, humidity: null, third: null };

  it('show damp air nobody chose, and leave ordinary air out', () => {
    const found = measuresOf(HASS, { header, area_ids: ['salon'] }, ROOMS);

    expect(found.map((one) => one.look)).toEqual(['warning']);
    expect(found[0]!.value).toContain('72');
  });

  it('say nothing of the air of another room', () => {
    expect(measuresOf(HASS, { header, area_ids: ['cave'] }, ROOMS)).toEqual([]);
  });
});
