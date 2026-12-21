import './setup';
import { describe, expect, it } from 'vitest';

import type { Hass, HassState } from '@zellige/shared/hass';
import { text } from '@zellige/shared/strings';

import { templateFor } from '../src/templates';
import type { View } from '../src/templates/types';

const hass: Hass = {
  formatEntityState: (state) => `word ${state.state}`,
  formatEntityAttributeValue: (state, attribute) => `${state.attributes[attribute]} °C`,
};

function view(
  entityId: string,
  value: string,
  attributes: Record<string, unknown> = {},
  level?: number,
): View {
  const state: HassState = { entity_id: entityId, state: value, attributes };
  return templateFor(entityId.split('.')[0]!)({
    hass,
    entityId,
    state,
    level,
    text: (key) => text(undefined, key),
  });
}

const dimmable = { supported_color_modes: ['brightness'], brightness: 153 };

describe('light', () => {
  it('shows its state and intensity, and toggles on a tap and on the circle', () => {
    const light = view('light.desk', 'on', dimmable);

    expect(light.word).toBe('word on');
    expect(light.figure).toEqual({ value: '60', unit: '%' });
    expect(light.active).toBe(true);
    expect(light.tap).toMatchObject({ domain: 'light', service: 'turn_off' });
    expect(light.circle).toEqual(light.tap);
    expect(light.sheet).toBe(true);
  });

  it('is turned on by a tap when it is off', () => {
    const light = view('light.desk', 'off', { supported_color_modes: ['brightness'] });

    expect(light.active).toBe(false);
    expect(light.figure).toBeUndefined();
    expect(light.tap).toMatchObject({ service: 'turn_on' });
    expect(light.gauge?.value).toBe(0);
  });

  it('has a gauge of intensity, sent in percent', () => {
    const gauge = view('light.desk', 'on', dimmable).gauge!;

    expect(gauge.label).toBe('Brightness');
    expect(gauge.value).toBeCloseTo(0.6);
    expect(gauge.figure(0.25)).toEqual({ value: '25', unit: '%' });
    expect(gauge.set(0.25)).toMatchObject({
      service: 'turn_on',
      data: { brightness_pct: 25 },
      expected: { state: 'on', attributes: { brightness: 64 } },
    });
    expect(gauge.set(0)).toMatchObject({ service: 'turn_off' });
  });

  it('confirms an intensity that the device rounds', () => {
    const command = view('light.desk', 'on', dimmable).gauge!.set(0.25)!;
    const state = (brightness: number) => ({
      entity_id: 'light.desk',
      state: 'on',
      attributes: { brightness },
    });

    expect(command.done(state(66))).toBe(true);
    expect(command.done(state(153))).toBe(false);
  });

  it('comes back on at the intensity it had', () => {
    const light = view('light.desk', 'off', { supported_color_modes: ['brightness'] }, 40);

    expect(light.tap).toMatchObject({ expected: { attributes: { brightness: 102 } } });
  });

  it.each([[['onoff']], [['unknown']], [undefined]])('has no gauge with modes %j', (modes) => {
    const light = view('light.desk', 'on', { supported_color_modes: modes });

    expect(light.gauge).toBeUndefined();
    expect(light.figure).toBeUndefined();
  });
});

describe('switch', () => {
  it('toggles on a tap and on the circle, and on a long press', () => {
    const plug = view('switch.fan', 'off');

    expect(plug.tap).toMatchObject({ domain: 'switch', service: 'turn_on' });
    expect(plug.circle).toEqual(plug.tap);
    expect(plug.sheet).toBe(false);
    expect(view('switch.fan', 'on').tap).toMatchObject({ service: 'turn_off' });
  });
});

const heating = {
  temperature: 21,
  min_temp: 7,
  max_temp: 35,
  target_temp_step: 0.5,
  hvac_modes: ['off', 'heat'],
  supported_features: 1 + 128 + 256,
};

describe('climate', () => {
  it('opens its settings on a tap, and turns off with the circle', () => {
    const climate = view('climate.room', 'heat', heating);

    expect(climate.figure).toEqual({ value: '21°', unit: '' });
    expect(climate.tap).toBe('sheet');
    expect(climate.circle).toMatchObject({ domain: 'climate', service: 'turn_off' });
    expect(climate.active).toBe(true);
  });

  it('is turned on by the circle when it is off', () => {
    const climate = view('climate.room', 'off', heating);

    expect(climate.circle).toMatchObject({ service: 'turn_on' });
    expect(climate.active).toBe(false);
  });

  it('uses the mode when the device has no switch of its own', () => {
    const plain = { ...heating, supported_features: 1 };

    expect(view('climate.room', 'heat', plain).circle).toMatchObject({
      service: 'set_hvac_mode',
      data: { hvac_mode: 'off' },
    });
    expect(view('climate.room', 'off', plain).circle).toMatchObject({
      data: { hvac_mode: 'heat' },
    });
    expect(view('climate.room', 'heat', { ...plain, hvac_modes: ['heat'] }).circle).toBeUndefined();
  });

  it('has a gauge of the setpoint, in the steps of the device', () => {
    const gauge = view('climate.room', 'heat', heating).gauge!;

    expect(gauge.value).toBeCloseTo(0.5);
    expect(gauge.figure(0)).toEqual({ value: '7°', unit: '' });
    expect(gauge.set(0.51)).toMatchObject({
      service: 'set_temperature',
      data: { temperature: 21.5 },
    });
  });

  it.each([
    ['a range of temperatures', { ...heating, supported_features: 2, temperature: null }],
    ['no setpoint', { ...heating, supported_features: 0 }],
  ])('has no gauge with %s', (_name, attributes) => {
    expect(view('climate.room', 'heat', attributes).gauge).toBeUndefined();
  });
});

describe('the domains still to come', () => {
  it('show their state and do nothing', () => {
    const lock = view('lock.door', 'locked');

    expect(lock.word).toBe('word locked');
    expect(lock.tap).toBeUndefined();
    expect(lock.circle).toBeUndefined();
    expect(lock.gauge).toBeUndefined();
  });
});
