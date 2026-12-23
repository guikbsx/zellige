import { describe, expect, it } from 'vitest';

import type { Hass } from '../src/hass';
import { usefulSizes } from '../src/shapes';

const hass = (
  entity_id: string,
  state: string,
  attributes: Record<string, unknown> = {},
): Hass => ({
  states: { [entity_id]: { entity_id, state, attributes } },
});

describe('the shapes of a device', () => {
  it('offers the gauges to a light that dims, on or off', () => {
    for (const state of ['on', 'off']) {
      const dimmer = hass('light.a', state, { supported_color_modes: ['brightness'] });
      expect(usefulSizes(dimmer, 'light.a')).toEqual(['small', 'medium', 'tall', 'large']);
    }
  });

  it('offers none to a light that only switches, nor to a fan without speeds', () => {
    const plain = hass('light.a', 'on', { supported_color_modes: ['onoff'] });
    expect(usefulSizes(plain, 'light.a')).toEqual(['small', 'medium']);
    const fan = hass('fan.a', 'off', { supported_features: 0 });
    expect(usefulSizes(fan, 'fan.a')).toEqual(['small', 'medium']);
  });

  it('keeps every shape of the domain while nothing is known', () => {
    expect(usefulSizes(hass('light.a', 'unavailable'), 'light.a')).toHaveLength(4);
    expect(usefulSizes(undefined, 'cover.a')).toHaveLength(4);
    expect(usefulSizes(undefined, 'switch.a')).toEqual(['small', 'medium']);
    expect(usefulSizes(undefined, 'sensor.a')).toEqual([]);
  });
});
