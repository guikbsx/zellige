import './setup';
import { describe, expect, it } from 'vitest';

import type { Hass, HassState } from '@zellige/shared/hass';
import { sayer } from '@zellige/shared/strings';

import { templateFor } from '@zellige/shared/draw/templates';
import type { View } from '@zellige/shared/draw/templates/types';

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
    text: sayer(() => undefined),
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
    // The word stands where the figure was.
    expect(light.figure).toEqual({ value: 'word off', unit: '' });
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
    // A long press opens the measures and the settings of a plug.
    expect(plug.sheet).toBe(true);
    expect(plug.toggle).toBe(true);
    expect(view('input_boolean.guest', 'off').sheet).toBe(false);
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

  // Some say no setpoint while off: the gauge stays, at the bottom (specs/006, FR-033).
  it.each([
    ['climate', { value: '—°', unit: '' }],
    ['water_heater', { value: '—°', unit: '' }],
    ['humidifier', { value: '—', unit: '%' }],
  ])('keeps the gauge of a %s that says no target, and asks nothing of it', (domain, figure) => {
    const attributes = { supported_features: 1, temperature: null };
    const shown = view(`${domain}.room`, 'off', attributes);

    expect(shown.figure).toBeUndefined();
    expect(shown.buttons).toBeUndefined();
    expect(shown.gauge?.value).toBe(0);
    expect(shown.gauge?.figure(0)).toEqual(figure);
    expect(shown.gauge?.set(0.5)).toBeUndefined();
  });
});

describe('lock', () => {
  it('opens its full screen from a tap when it is locked, with a chevron', () => {
    const lock = view('lock.door', 'locked');

    expect(lock.word).toBe('word locked');
    expect(lock.tap).toBe('sheet');
    expect(lock.circle).toBe('sheet');
    expect(lock.chevron).toBe(true);
    expect(lock.icon).toBe('lock');
    expect(lock.active).toBe(false);
  });

  it.each(['unlocked', 'open', 'unlocking'])('locks at a tap when it is %s', (state) => {
    const lock = view('lock.door', state);

    expect(lock.tap).toMatchObject({ domain: 'lock', service: 'lock' });
    expect(lock.circle).toEqual(lock.tap);
    expect(lock.action).toEqual({ label: 'Lock', icon: 'lock' });
    expect(lock.icon).toBe('lock-open');
    expect(lock.active).toBe(true);
  });

  it('is shown in the warning colour when it is jammed', () => {
    expect(view('lock.door', 'jammed').alert).toBe(true);
  });
});

describe('siren', () => {
  it('stops at a tap when it sounds, and is sounded from its full screen', () => {
    expect(view('siren.hall', 'on', { supported_features: 3 }).tap).toMatchObject({
      service: 'turn_off',
    });
    expect(view('siren.hall', 'off', { supported_features: 3 }).tap).toBe('sheet');
  });

  it('does nothing that it does not declare', () => {
    expect(view('siren.hall', 'off', { supported_features: 2 }).tap).toBeUndefined();
    expect(view('siren.hall', 'on', { supported_features: 1 }).tap).toBeUndefined();
  });
});

describe('cover', () => {
  const shutter = { device_class: 'shutter', supported_features: 15, current_position: 40 };

  it('shows its position and opens a shutter at a tap', () => {
    const closed = view('cover.shutter', 'closed', shutter);

    expect(closed.tap).toMatchObject({ service: 'open_cover' });
    expect(closed.figure).toEqual({ value: '0', unit: '%' });
    expect(view('cover.shutter', 'open', shutter).figure).toEqual({ value: '40', unit: '%' });
  });

  it('closes what is open, stops what moves', () => {
    expect(view('cover.shutter', 'open', shutter).tap).toMatchObject({ service: 'close_cover' });
    expect(view('cover.shutter', 'opening', shutter).tap).toMatchObject({ service: 'stop_cover' });
  });

  it.each(['garage', 'gate', 'door'])('opens a %s from its full screen only', (deviceClass) => {
    const closed = view('cover.access', 'closed', { ...shutter, device_class: deviceClass });

    expect(closed.tap).toBe('sheet');
    expect(closed.circle).toBe('sheet');
    expect(closed.chevron).toBe(true);
    expect(closed.gauge?.set(0.5)).toBeUndefined();
    expect(closed.gauge?.set(1)).toMatchObject({ service: 'open_cover' });
  });

  it('draws the open and the closed shutter differently', () => {
    expect(view('cover.shutter', 'open', shutter).icon).toBe('cover-shutter-open');
    expect(view('cover.shutter', 'closed', shutter).icon).toBe('cover-shutter');
  });

  it('sets a position on a gauge of a device that has one', () => {
    const gauge = view('cover.shutter', 'open', shutter).gauge!;

    expect(gauge.label).toBe('Opening');
    expect(gauge.set(0.3)).toMatchObject({ service: 'set_cover_position', data: { position: 30 } });
    expect(gauge.set(0)).toMatchObject({ data: { position: 0 } });
  });

  it('opens at the top and closes at the bottom when it has no position', () => {
    const gauge = view('cover.shutter', 'open', { supported_features: 3 }).gauge!;

    expect(gauge.set(1)).toMatchObject({ service: 'open_cover' });
    expect(gauge.set(0)).toMatchObject({ service: 'close_cover' });
    expect(gauge.set(0.5)).toBeUndefined();
  });
});

describe('valve', () => {
  const water = { device_class: 'water', supported_features: 15, current_position: 0 };

  it('closes at a tap, and is opened from its full screen', () => {
    expect(view('valve.garden', 'open', water).tap).toMatchObject({ service: 'close_valve' });
    expect(view('valve.garden', 'closed', water).tap).toBe('sheet');
  });
});

describe('scene, action and button', () => {
  it.each([
    ['scene.movie', 'scene', 'turn_on', 'Scene'],
    ['script.tidy', 'script', 'turn_on', ''],
    ['button.bin', 'button', 'press', ''],
    ['input_button.bell', 'input_button', 'press', ''],
  ])('%s runs at a tap and keeps no state', (entityId, domain, service, word) => {
    const action = view(entityId, 'unknown');

    expect(action.tap).toMatchObject({ domain, service });
    expect(action.circle).toEqual(action.tap);
    expect(action.word).toBe(word);
    expect(action.active).toBe(false);
    expect(action.sheet).toBe(false);
  });

  it('a script that waits offers to run, and one that runs says so and offers to stop', () => {
    expect(view('script.tidy', 'off').cue).toBe('Run');

    const running = view('script.tidy', 'on');

    expect(running).toMatchObject({ word: 'Running', active: true, busy: true, cue: 'Stop' });
    expect(running.tap).toMatchObject({ domain: 'script', service: 'turn_off' });
    expect(running.circle).toEqual(running.tap);
  });

  it.each(['button.box_restart', 'button.redemarrer_le_ruban', 'button.reboot'])(
    'a button that restarts by its name, with no class, asks for a push: %s',
    (entityId) => {
      expect(view(entityId, 'unknown')).toMatchObject({ tap: 'sheet', chevron: true });
    },
  );

  it('a restart button says what it does', () => {
    expect(view('button.box', 'unknown', { device_class: 'restart' }).word).toBe('Restart');
    expect(view('button.box', 'unknown', { device_class: 'update' }).word).toBe('Update');
  });

  it('gives a lamp that shines a colour that colour, and writes its intensity', () => {
    const shining = view('light.strip', 'on', {
      supported_color_modes: ['hs'],
      color_mode: 'hs',
      rgb_color: [10, 20, 250],
      brightness: 153,
    });

    expect(shining.tint).toEqual([10, 20, 250]);
    expect(shining.note).toBe('60 %');
    expect(view('light.desk', 'on', dimmable).tint).toBeUndefined();
  });

  it('has a key for each way of a switch whose state is only supposed', () => {
    const towel = view('switch.towel', 'off', { assumed_state: true });

    expect(towel.word).toBe('Assumed off');
    expect(towel.toggle).toBeUndefined();
    expect(towel.buttons?.map((key) => [key.text, key.label])).toEqual([
      ['I', 'Turn on'],
      ['O', 'Turn off'],
    ]);
    expect(towel.buttons?.[0]?.command).toMatchObject({ service: 'turn_on' });
    expect(towel.buttons?.[1]?.command).toMatchObject({ service: 'turn_off' });
  });

  it('shows an automation as enabled, never as a filled tile', () => {
    expect(view('automation.lights', 'on')).toMatchObject({ toggle: true, unlit: true });
  });

  it.each(['restart', 'update'])(
    'a button of class %s is pressed from its full screen only',
    (kind) => {
      const pushed = view('button.box', 'unknown', { device_class: kind });

      expect(pushed.tap).toBe('sheet');
      expect(pushed.circle).toBe('sheet');
      expect(pushed.sheet).toBe(true);
    },
  );

  it('a button of another class, or without one, runs at a tap', () => {
    for (const attributes of [{}, { device_class: 'identify' }]) {
      const plain = view('button.box', 'unknown', attributes);

      expect(plain.tap).not.toBe('sheet');
      expect(plain.sheet).toBe(false);
    }
  });

  it('is done when its state or its time of use changes', () => {
    const state: HassState = {
      entity_id: 'script.tidy',
      state: 'off',
      attributes: { last_triggered: 'before' },
    };
    const command = view('script.tidy', 'off', { last_triggered: 'before' }).tap as {
      done: (state: HassState) => boolean;
    };

    expect(command.done(state)).toBe(false);
    expect(command.done({ ...state, attributes: { last_triggered: 'after' } })).toBe(true);
    expect(command.done({ ...state, state: 'on' })).toBe(true);
  });
});

describe('alarm', () => {
  it.each(['disarmed', 'armed_away', 'triggered'])(
    'opens its full screen from a tap when %s',
    (state) => {
      const alarm = view('alarm_control_panel.house', state);

      expect(alarm.tap).toBe('sheet');
      expect(alarm.circle).toBe('sheet');
      expect(alarm.active).toBe(state !== 'disarmed');
      expect(alarm.alert).toBe(state === 'triggered');
    },
  );

  it('draws the mode', () => {
    expect(view('alarm_control_panel.house', 'armed_night').icon).toBe('alarm-night');
  });
});
