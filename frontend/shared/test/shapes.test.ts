import { describe, expect, it } from 'vitest';

import type { Hass } from '../src/hass';
import { hasWideButtons, usefulSizes } from '../src/shapes';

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

  // Off, Home Assistant gives neither the volume of a player nor the setpoint of some devices:
  // the shapes come from what the device declares, not from what it says just now.
  it.each([
    ['media_player.a', 'off', { supported_features: 4 }],
    ['media_player.a', 'playing', { supported_features: 4 }],
    ['climate.a', 'off', { supported_features: 1, temperature: null }],
    ['water_heater.a', 'off', { supported_features: 1, temperature: null }],
    ['humidifier.a', 'off', {}],
  ])('keeps the gauges of %s that is %s and says no level', (id, state, attributes) => {
    expect(usefulSizes(hass(id, state, attributes), id)).toEqual([
      'small',
      'medium',
      'tall',
      'large',
    ]);
  });

  it.each([
    ['media_player.a', 'off', { supported_features: 128 }],
    ['media_player.a', 'playing', { supported_features: 1, volume_level: 0.5 }],
    ['climate.a', 'off', { supported_features: 2, temperature: null }],
    ['climate.a', 'heat', { supported_features: 0, temperature: 20 }],
    ['water_heater.a', 'off', { supported_features: 8, temperature: null }],
  ])('offers no gauge to %s that cannot be set', (id, state, attributes) => {
    expect(usefulSizes(hass(id, state, attributes), id)).toEqual(['small', 'medium']);
  });

  it('keeps every shape of the domain while nothing is known', () => {
    expect(usefulSizes(hass('light.a', 'unavailable'), 'light.a')).toHaveLength(4);
    expect(usefulSizes(undefined, 'cover.a')).toHaveLength(4);
    expect(usefulSizes(undefined, 'switch.a')).toEqual(['small', 'medium']);
    expect(usefulSizes(undefined, 'sensor.a')).toEqual([]);
  });
});

describe('the buttons of a wide tile', () => {
  const says = (entity_id: string, state: string, attributes: Record<string, unknown> = {}) =>
    hasWideButtons(hass(entity_id, state, attributes), entity_id);

  it('are there for what the wall draws them on', () => {
    for (const state of ['on', 'off']) {
      expect(says('light.a', state, { supported_color_modes: ['brightness'] })).toBe(true);
    }
    // Open, close and stop.
    expect(says('cover.a', 'closed', { supported_features: 11 })).toBe(true);
    // A thermostat or a player that is off shows them once on.
    expect(says('climate.a', 'off', { supported_features: 1, temperature: null })).toBe(true);
    expect(says('media_player.a', 'off', { supported_features: 1 })).toBe(true);
  });

  it('are not for a light that only switches, a fan, a valve or a water heater', () => {
    expect(says('light.a', 'on', { supported_color_modes: ['onoff'] })).toBe(false);
    expect(says('fan.a', 'on', { supported_features: 1, percentage: 50 })).toBe(false);
    expect(says('valve.a', 'open', { supported_features: 3 })).toBe(false);
    expect(says('water_heater.a', 'eco', { supported_features: 1, temperature: 50 })).toBe(false);
    expect(says('humidifier.a', 'on', { humidity: 40 })).toBe(false);
  });

  it('are not for a player or a thermostat with nothing to press', () => {
    expect(says('media_player.a', 'playing', { supported_features: 4, volume_level: 0.5 })).toBe(
      false,
    );
    expect(says('climate.a', 'heat', { supported_features: 0, temperature: 20 })).toBe(false);
  });

  it('are taken for granted where they can be while nothing is known', () => {
    expect(says('light.a', 'unavailable')).toBe(true);
    expect(says('fan.a', 'unavailable')).toBe(false);
    expect(hasWideButtons(undefined, 'cover.a')).toBe(true);
  });
});
