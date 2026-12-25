// What happens now (specs/008, FR-019 and FR-020).
import { describe, expect, it } from 'vitest';

import type { Rooms } from '@zellige/shared/layout';

import { frontCapsules, happening, LEFT_OPEN_AFTER, RING_FOR } from '../src/events';

const NOW = Date.parse('2027-01-04T10:00:00Z');
const at = (ago: number) => new Date(NOW - ago).toISOString();

const state = (
  entity_id: string,
  value: string,
  attributes: Record<string, unknown> = {},
  ago = 0,
) => ({ entity_id, state: value, attributes, last_changed: at(ago) });

const rooms = {
  openings: [{ entity_id: 'binary_sensor.window', area_id: null }],
  events: [
    { entity_id: 'event.door', area_id: null, kind: 'doorbell' },
    { entity_id: 'timer.pasta', area_id: null, kind: 'timer' },
  ],
} as unknown as Rooms;

const text = ((key: string) => key) as never;
const SMOKE = { entityId: 'binary_sensor.smoke', kind: 'smoke', place: 'Kitchen' } as never;

const hass = (open: number, rang: number) => ({
  language: 'en',
  states: {
    'binary_sensor.smoke': state('binary_sensor.smoke', 'on'),
    'binary_sensor.window': state('binary_sensor.window', 'on', { device_class: 'window' }, open),
    'event.door': state('event.door', at(rang), { event_type: 'ring' }),
    'timer.pasta': state('timer.pasta', 'paused', { remaining: '0:04:00' }),
  },
});

describe('what happens now', () => {
  it('lists the emergency first, then the doorbell, the timer and the opening', () => {
    const { list } = happening(hass(LEFT_OPEN_AFTER, 1000), rooms, undefined, [SMOKE], text, NOW);

    expect(list.map((one) => one.kind)).toEqual(['urgent', 'doorbell', 'timer', 'opening']);
  });

  it('waits ten minutes for an opening, and drops a ring after two', () => {
    const { list, next } = happening(
      hass(LEFT_OPEN_AFTER - 5000, RING_FOR),
      rooms,
      undefined,
      [],
      text,
      NOW,
    );

    expect(list.map((one) => one.kind)).toEqual(['timer']);
    expect(next).toBe(5000);
  });

  it('leaves out what the screen turned off, never an emergency', () => {
    const bar = { order: [], events_off: ['doorbell', 'timer', 'opening'], shutoff: null };
    const { list } = happening(
      hass(LEFT_OPEN_AFTER, 1000),
      rooms,
      bar as never,
      [SMOKE],
      text,
      NOW,
    );

    expect(list.map((one) => one.kind)).toEqual(['urgent']);
  });

  it('keeps two and counts the others past three', () => {
    const { list } = happening(hass(LEFT_OPEN_AFTER, 1000), rooms, undefined, [SMOKE], text, NOW);

    expect(
      frontCapsules(list)
        .map((one) => one.name)
        .slice(2),
    ).toEqual(['+2']);
    // The two in front are narrowed so that « +2 » stays on the screen.
    expect(frontCapsules(list).map((one) => one.look)).toEqual([
      'urgent short',
      expect.stringMatching(/ short$/),
      'open',
    ]);
    expect(frontCapsules(list.slice(0, 3))[0]!.look).toBe('urgent');
    expect(frontCapsules(list.slice(0, 3))).toHaveLength(3);
  });
});
