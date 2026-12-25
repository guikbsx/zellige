import './setup';
import { describe, expect, it } from 'vitest';

import type { Hass, HassState } from '@zellige/shared/hass';
import { sayer } from '@zellige/shared/strings';

import { sheetFor } from '../src/sheets';
import type { Choice, Controls } from '@zellige/shared/draw/templates/types';

const hass: Hass = {
  formatEntityState: (state, value) => `word ${value ?? state.state}`,
  formatEntityAttributeValue: (state, attribute, value) =>
    attribute === 'preset_mode'
      ? `preset ${value}`
      : `${state.attributes[attribute]}${attribute === 'current_humidity' ? ' %' : ' °C'}`,
};

function controls(
  entityId: string,
  value: string,
  attributes: Record<string, unknown> = {},
  level?: number,
): Controls {
  const state: HassState = { entity_id: entityId, state: value, attributes };
  return sheetFor(entityId.split('.')[0]!)({
    hass,
    entityId,
    state,
    level,
    text: sayer(() => undefined),
  });
}

const titles = (shown: Controls) => shown.groups.map((group) => group.title);
const labels = (shown: Controls, group = 0) =>
  shown.groups[group]!.choices.map((choice) => choice.label);
const selected = (shown: Controls, group = 0) =>
  shown.groups[group]!.choices.filter((choice) => choice.selected).map((choice) => choice.label);
const choice = (shown: Controls, label: string): Choice =>
  shown.groups.flatMap((group) => group.choices).find((one) => one.label === label)!;

const lamp = (...modes: string[]) => ({ supported_color_modes: modes });

describe('the fan', () => {
  it('writes its modes as Home Assistant does, and as plain words when it cannot', () => {
    const attributes = {
      supported_features: 8,
      preset_modes: ['auto', 'quiet_night'],
      preset_mode: 'auto',
    };

    const written = controls('fan.desk', 'on', attributes).groups[0]!.choices.map((c) => c.label);
    const fallback = sheetFor('fan')({
      hass: {},
      entityId: 'fan.desk',
      state: { entity_id: 'fan.desk', state: 'on', attributes },
      level: undefined,
      text: sayer(() => undefined),
    }).groups[0]!.choices.map((choice) => choice.label);

    expect(written).toEqual(['preset auto', 'preset quiet_night']);
    expect(fallback).toEqual(['auto', 'quiet night']);
  });
});

describe('the full screen of a light', () => {
  const lampOf = (value: string, attributes: Record<string, unknown>, level?: number) =>
    controls('light.desk', value, attributes, level).lamp!;
  const tabs = (value: string, attributes: Record<string, unknown>) =>
    lampOf(value, attributes).tabs.map((tab) => tab.key);
  const temperature = {
    ...lamp('color_temp'),
    color_mode: 'color_temp',
    color_temp_kelvin: 2700,
    min_color_temp_kelvin: 2000,
    max_color_temp_kelvin: 6500,
    brightness: 255,
  };

  it('has nothing but its switch when the light only switches', () => {
    expect(controls('light.hall', 'on', lamp('onoff'))).toEqual({ groups: [] });
  });

  it('has its gauge and no tab when the light only dims', () => {
    expect(tabs('on', lamp('brightness'))).toEqual([]);
  });

  it('names four whites to a light that declares them, and follows its temperature', () => {
    const shown = lampOf('on', temperature);

    expect(shown.tabs.map((tab) => tab.key)).toEqual(['white']);
    expect(shown.whites!.map((one) => one.label)).toEqual(['Cool', 'Neutral', 'Warm', 'Very warm']);
    expect(shown.whites!.filter((one) => one.selected).map((one) => one.label)).toEqual(['Warm']);
    expect(shown.whites![0]!.command.data).toEqual({ color_temp_kelvin: 6000 });
    expect(shown.temperature).toMatchObject({ min: 2000, max: 6500, value: 2700 });
    expect(shown.subtitle('white')).toBe('2700 K');
  });

  it('keeps white within what the light can do, and no two names for the same one', () => {
    const shown = lampOf('off', {
      ...temperature,
      min_color_temp_kelvin: 3000,
      max_color_temp_kelvin: 5000,
    });

    expect(shown.whites!.map((one) => one.command.data)).toEqual([
      { color_temp_kelvin: 5000 },
      { color_temp_kelvin: 4000 },
      { color_temp_kelvin: 3000 },
    ]);
    expect(shown.whites!.some((one) => one.selected)).toBe(false);
  });

  it('puts the colours, the whites and the effects under their tabs', () => {
    const rich = {
      ...lamp('color_temp', 'hs'),
      color_mode: 'hs',
      hs_color: [228, 80],
      supported_features: 4,
      effect_list: ['off', 'fire'],
    };

    expect(tabs('on', rich)).toEqual(['colour', 'white', 'effects']);
    expect(lampOf('on', rich).first).toBe('colour');
    expect(lampOf('on', { ...rich, effect: 'fire' }).first).toBe('effects');
    expect(lampOf('on', { ...rich, color_mode: 'color_temp' }).first).toBe('white');
    expect(lampOf('on', rich).wheel).toMatchObject({ hue: 228, saturation: 80 });
    expect(lampOf('on', rich).pure).toBeUndefined();
  });

  it.each([
    ['rgbw', { rgbw_color: [0, 0, 0, 255] }],
    ['rgbww', { rgbww_color: [0, 0, 0, 255, 255] }],
    ['white', { white: true }],
  ])('offers a pure white to a colour light without temperature: %s', (mode, data) => {
    const shown = lampOf('on', lamp('hs', mode));

    expect(shown.pure!.command).toMatchObject({ service: 'turn_on', data });
  });

  it('counts a colour as reached once the light shows a hue close to it', () => {
    const red = lampOf('off', lamp('hs')).wheel!.pick(0, 80);
    const reported = (attributes: Record<string, unknown>) =>
      red.done({ entity_id: 'light.strip', state: 'on', attributes });

    expect(red.data).toEqual({ hs_color: [0, 80] });
    expect(reported({ color_mode: 'hs', hs_color: [12, 90] })).toBe(true);
    expect(reported({ color_mode: 'hs', hs_color: [350, 90] })).toBe(true);
    expect(reported({ color_mode: 'hs', hs_color: [200, 90] })).toBe(false);
    expect(reported({ color_mode: 'color_temp', hs_color: [12, 90] })).toBe(false);
  });

  it('keeps the last intensity when it turns a light on', () => {
    const shown = lampOf('off', temperature, 40);

    expect(shown.whites![0]!.command.expected.attributes).toMatchObject({ brightness: 102 });
  });
});

const HEATER = {
  hvac_modes: ['off', 'heat'],
  supported_features: 1 | 16,
  preset_modes: ['comfort', 'eco', 'away'],
  preset_mode: 'eco',
  temperature: 21,
  current_temperature: 19.5,
  current_humidity: 48,
};

describe('the full screen of the heating', () => {
  it('offers the declared presets, all in the open', () => {
    const shown = controls('climate.living', 'heat', HEATER);

    expect(titles(shown)).toEqual(['Preset']);
    expect(shown.top).toBe('dial');
    expect(labels(shown)).toEqual(['preset comfort', 'preset eco', 'preset away']);
    expect(selected(shown)).toEqual(['preset eco']);
    expect(choice(shown, 'preset away').command).toMatchObject({
      domain: 'climate',
      service: 'set_preset_mode',
      data: { preset_mode: 'away' },
    });
  });

  it('puts the modes in a bar with « off » last, warm for heat and cold for cool', () => {
    const { bar } = controls('climate.living', 'cool', {
      ...HEATER,
      hvac_modes: ['off', 'heat', 'cool'],
    });

    expect(bar!.map((one) => one.label)).toEqual(['word heat', 'word cool', 'word off']);
    expect(bar!.map((one) => one.tone)).toEqual(['hot', 'cold', 'off']);
    expect(bar!.map((one) => one.icon)).toEqual(['flame', 'snowflake', 'power']);
    expect(bar!.filter((one) => one.selected).map((one) => one.label)).toEqual(['word cool']);
    expect(bar![0]!.command).toMatchObject({
      service: 'set_hvac_mode',
      data: { hvac_mode: 'heat' },
    });
  });

  it('offers the fan speeds and the swings the device declares', () => {
    const attributes = {
      ...HEATER,
      supported_features: 1 | 8 | 32 | 512,
      fan_modes: ['low', 'high'],
      swing_modes: ['off', 'both'],
      swing_horizontal_modes: ['off', 'on'],
    };
    const shown = controls('climate.living', 'cool', attributes);

    expect(titles(shown)).toEqual(['Fan speed', 'Swing', 'Horizontal swing']);
    expect(shown.groups.map((group) => group.choices[1]!.command.service)).toEqual([
      'set_fan_mode',
      'set_swing_mode',
      'set_swing_horizontal_mode',
    ]);
    expect(
      controls('climate.living', 'cool', { ...attributes, supported_features: 1 }).groups,
    ).toEqual([]);
  });

  it('moves the wanted humidity within what the device takes', () => {
    const { stepper } = controls('climate.living', 'cool', {
      ...HEATER,
      supported_features: 1 | 4,
      humidity: 50,
      max_humidity: 50,
    });

    expect(stepper).toMatchObject({ value: '50', unit: '%', more: undefined });
    expect(stepper!.less).toMatchObject({ service: 'set_humidity', data: { humidity: 49 } });
  });

  it('says what the room measures when there is no setpoint to draw', () => {
    const shown = controls('climate.living', 'heat', { ...HEATER, supported_features: 16 });

    expect(shown.top).toBe('list');
    expect(shown.big).toBe(true);
    expect(shown.reading).toEqual({
      title: 'In the room',
      value: '19.5°',
      note: 'Measured 48 %',
    });
  });
});

describe('a domain without a full screen of its own yet', () => {
  it('has nothing on it', () => {
    expect(controls('switch.fan', 'on').groups).toEqual([]);
  });
});
