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
  it('has nothing but its switch when the light only switches', () => {
    expect(controls('light.hall', 'on', lamp('onoff')).groups).toEqual([]);
  });

  it('offers levels to a light that dims', () => {
    const shown = controls('light.desk', 'on', { ...lamp('brightness'), brightness: 77 });

    expect(titles(shown)).toEqual(['Levels']);
    expect(labels(shown)).toEqual(['Full', 'Dim', 'Night light']);
    expect(selected(shown)).toEqual(['Dim']);
    expect(choice(shown, 'Night light').command).toMatchObject({
      domain: 'light',
      service: 'turn_on',
      data: { brightness_pct: 5 },
    });
  });

  it('adds white to a light that declares it', () => {
    const shown = controls('light.desk', 'on', {
      ...lamp('color_temp'),
      color_mode: 'color_temp',
      color_temp_kelvin: 2700,
      min_color_temp_kelvin: 2000,
      max_color_temp_kelvin: 6500,
      brightness: 255,
    });

    expect(titles(shown)).toEqual(['White', 'Levels']);
    // The levels repeat what the gauge does: they wait behind a button.
    expect(shown.groups.map((group) => !!group.folded)).toEqual([false, true]);
    expect(labels(shown)).toEqual(['Warm', 'Neutral', 'Cool']);
    expect(selected(shown)).toEqual(['Warm']);
    expect(choice(shown, 'Cool').command).toMatchObject({
      service: 'turn_on',
      data: { color_temp_kelvin: 6000 },
    });
  });

  it('keeps white within what the light can do', () => {
    const shown = controls('light.desk', 'off', {
      ...lamp('color_temp'),
      min_color_temp_kelvin: 3000,
      max_color_temp_kelvin: 5000,
    });

    expect(choice(shown, 'Warm').command.data).toEqual({ color_temp_kelvin: 3000 });
    expect(choice(shown, 'Cool').command.data).toEqual({ color_temp_kelvin: 5000 });
    expect(selected(shown)).toEqual([]);
  });

  it('shows colour in place of the levels on a light that has white and colour', () => {
    const shown = controls('light.strip', 'on', {
      ...lamp('color_temp', 'hs'),
      color_mode: 'hs',
      hs_color: [228, 80],
      brightness: 255,
    });

    expect(titles(shown)).toEqual(['White', 'Colours']);
    expect(shown.groups.map((group) => !!group.folded)).toEqual([false, true]);
    expect(labels(shown, 1)).toEqual(['Red', 'Orange', 'Green', 'Cyan', 'Blue', 'Purple']);
    expect(selected(shown, 0)).toEqual([]);
    expect(selected(shown, 1)).toEqual(['Blue']);
    expect(shown.groups[1]!.choices.every((one) => one.swatch)).toBe(true);
  });

  it('offers colour and levels to a light without white', () => {
    const shown = controls('light.strip', 'off', lamp('rgb'));

    expect(titles(shown)).toEqual(['Colours', 'Levels']);
    expect(shown.groups.map((group) => !!group.folded)).toEqual([false, true]);
    expect(choice(shown, 'Red').command).toMatchObject({
      service: 'turn_on',
      data: { rgb_color: [255, 59, 48] },
    });
  });

  it('counts a colour as reached once the light shows a hue close to it', () => {
    const red = choice(controls('light.strip', 'off', lamp('hs')), 'Red').command;
    const reported = (attributes: Record<string, unknown>) =>
      red.done({ entity_id: 'light.strip', state: 'on', attributes });

    expect(reported({ color_mode: 'hs', hs_color: [12, 90] })).toBe(true);
    expect(reported({ color_mode: 'hs', hs_color: [350, 90] })).toBe(true);
    expect(reported({ color_mode: 'hs', hs_color: [200, 90] })).toBe(false);
    expect(reported({ color_mode: 'color_temp', hs_color: [12, 90] })).toBe(false);
  });

  it('keeps the last intensity when it turns a light on', () => {
    const shown = controls('light.strip', 'off', lamp('color_temp'), 40);

    expect(choice(shown, 'Warm').command.expected.attributes).toMatchObject({ brightness: 102 });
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
  it('offers the declared presets, under the name of the mode', () => {
    const shown = controls('climate.living', 'heat', HEATER);

    // The modes, « off » among them, then the presets behind their button.
    expect(titles(shown)).toEqual(['Mode', 'Preset']);
    expect(labels(shown, 1)).toEqual(['preset comfort', 'preset eco', 'preset away']);
    expect(selected(shown, 1)).toEqual(['preset eco']);
    expect(choice(shown, 'preset away').command).toMatchObject({
      domain: 'climate',
      service: 'set_preset_mode',
      data: { preset_mode: 'away' },
    });
  });

  it('offers the modes with « off » last, warm for heat and cold for cool', () => {
    const shown = controls('climate.living', 'cool', {
      ...HEATER,
      hvac_modes: ['off', 'heat', 'cool'],
    });

    expect(titles(shown)).toEqual(['Mode', 'Preset']);
    expect(shown.groups.map((group) => !!group.folded)).toEqual([false, true]);
    expect(shown.groups[0]!.choices.map((one) => one.label)).toEqual([
      'word heat',
      'word cool',
      'word off',
    ]);
    expect(shown.groups[0]!.choices.map((one) => one.tone)).toEqual(['hot', 'cold', undefined]);
    expect(selected(shown)).toContain('word cool');
    expect(choice(shown, 'word heat').command).toMatchObject({
      service: 'set_hvac_mode',
      data: { hvac_mode: 'heat' },
    });
  });

  it('shows no preset that the device does not declare as a feature', () => {
    expect(
      titles(controls('climate.living', 'heat', { ...HEATER, supported_features: 1 })),
    ).toEqual(['Mode']);
  });

  it('says what the room measures', () => {
    expect(controls('climate.living', 'heat', HEATER).reading).toEqual({
      title: 'In the room',
      value: '19.5°',
      note: 'Humidity 48 %',
    });
  });

  it('says nothing of a room it does not measure', () => {
    const attributes = { ...HEATER, current_temperature: undefined };

    expect(controls('climate.living', 'heat', attributes).reading).toBeUndefined();
  });
});

describe('a domain without a full screen of its own yet', () => {
  it('has nothing on it', () => {
    expect(controls('switch.fan', 'on').groups).toEqual([]);
  });
});
