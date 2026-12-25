// SC-004: each of the domains has a template that answers every size it is
// given, and the other templates (switches, media, fans, lists of modes,
// numbers, times, robots, pictures, lists) do what docs/produit/domaines.md says.
import './setup';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DOMAINS } from '@zellige/shared/domains';
import type { Hass, HassState } from '@zellige/shared/hass';
import { sayer } from '@zellige/shared/strings';

import { sheetFor, panelFor } from '../src/sheets';
import { templateFor } from '@zellige/shared/draw/templates';
import type { Context, Controls, View } from '@zellige/shared/draw/templates/types';

const hass: Hass = {
  language: 'en',
  formatEntityState: (state, value) => `word ${value ?? state.state}`,
  formatEntityAttributeValue: (state, attribute, value) => {
    const written = String(value ?? state.attributes[attribute]);
    return attribute.includes('temperature') || attribute === 'templow' ? `${written} °C` : written;
  },
};

const state = (
  entityId: string,
  value: string,
  attributes: Record<string, unknown> = {},
): HassState => ({ entity_id: entityId, state: value, attributes });

function context(entity: HassState, extra: Partial<Context> = {}): Context {
  return {
    hass,
    entityId: entity.entity_id,
    state: entity,
    level: undefined,
    text: sayer(() => undefined),
    ...extra,
  };
}

const view = (entity: HassState, extra?: Partial<Context>): View =>
  templateFor(entity.entity_id.split('.')[0]!)(context(entity, extra));

const controls = (entity: HassState, extra?: Partial<Context>): Controls =>
  sheetFor(entity.entity_id.split('.')[0]!)(context(entity, extra));

// One device of each domain, as Home Assistant would describe it.
const SAMPLES: Record<string, HassState> = {
  alarm_control_panel: state('alarm_control_panel.home', 'disarmed', { supported_features: 15 }),
  automation: state('automation.lights', 'on'),
  binary_sensor: state('binary_sensor.door', 'off', { device_class: 'door' }),
  counter: state('counter.visits', '2', { step: 1 }),
  sensor: state('sensor.outside', '21', { unit_of_measurement: '°C' }),
  update: state('update.box', 'on', { installed_version: '1', latest_version: '2' }),
  button: state('button.doorbell', '2027-01-01T00:00:00+00:00'),
  calendar: state('calendar.family', 'off', {
    message: 'Dentist',
    start_time: '2027-01-02 14:00:00',
  }),
  camera: state('camera.porch', 'idle', {
    entity_picture: '/api/camera_proxy/camera.porch?token=a',
  }),
  climate: state('climate.living', 'heat', {
    supported_features: 1,
    hvac_modes: ['off', 'heat'],
    temperature: 20,
  }),
  cover: state('cover.blind', 'open', { supported_features: 15, current_position: 50 }),
  fan: state('fan.desk', 'on', { supported_features: 1, percentage: 50 }),
  humidifier: state('humidifier.bedroom', 'on', { humidity: 50 }),
  image: state('image.map', '2027-01-01T00:00:00+00:00', {
    entity_picture: '/api/image_proxy/image.map?token=a',
  }),
  input_boolean: state('input_boolean.guest', 'on'),
  input_button: state('input_button.ring', 'unknown'),
  input_datetime: state('input_datetime.alarm', '07:30:00', { has_date: false, has_time: true }),
  input_number: state('input_number.target', '5', { min: 0, max: 10, step: 1 }),
  input_select: state('input_select.mode', 'eco', { options: ['eco', 'comfort'] }),
  lawn_mower: state('lawn_mower.garden', 'docked', { supported_features: 7 }),
  light: state('light.desk', 'on', { supported_color_modes: ['brightness'], brightness: 128 }),
  lock: state('lock.door', 'locked'),
  media_player: state('media_player.tv', 'playing', {
    supported_features: 0xffff,
    volume_level: 0.3,
  }),
  number: state('number.speed', '5', { min: 0, max: 10, step: 1 }),
  remote: state('remote.tv', 'on'),
  scene: state('scene.movie', '2027-01-01T00:00:00+00:00'),
  script: state('script.goodnight', 'off'),
  select: state('select.profile', 'a', { options: ['a', 'b'] }),
  siren: state('siren.hall', 'off', { supported_features: 3 }),
  switch: state('switch.plug', 'on'),
  time: state('time.alarm', '07:30:00'),
  timer: state('timer.tea', 'idle', { duration: '0:05:00' }),
  todo: state('todo.shopping', '3', { supported_features: 4 }),
  vacuum: state('vacuum.robot', 'docked', { supported_features: 0xffff }),
  valve: state('valve.garden', 'closed', { supported_features: 15, current_position: 0 }),
  water_heater: state('water_heater.tank', 'eco', {
    supported_features: 15,
    temperature: 50,
    operation_list: ['off', 'eco', 'performance'],
  }),
  weather: state('weather.home', 'sunny', { temperature: 12 }),
};

const PARTS = [0, 0.01, 0.25, 0.5, 0.75, 1];

const domains = Object.keys(DOMAINS);

describe('every domain of the table', () => {
  it('has a device to try, and no more', () => {
    expect(Object.keys(SAMPLES).sort()).toEqual([...domains].sort());
    expect(domains).toHaveLength(37);
  });

  it.each(domains)('%s has a template of its own', (domain) => {
    expect(templateFor(domain)).not.toBe(templateFor('no_such_domain'));
  });

  it.each(domains)('%s answers each of its sizes', (domain) => {
    const shown = view(SAMPLES[domain]!);

    expect(typeof shown.word).toBe('string');
    expect(shown.tap).toBeDefined();
    for (const size of DOMAINS[domain]!.sizes) {
      // A large tile is a gauge; the others read the figure or the word.
      if (size === 'large') expect(shown.gauge).toBeDefined();
    }
    if (!DOMAINS[domain]!.sizes.includes('large'))
      expect(shown.gauge?.value ?? 0).toBeGreaterThanOrEqual(0);
    for (const part of PARTS) {
      const value = shown.gauge?.set(part);
      expect(value === undefined || typeof value.service === 'string').toBe(true);
      shown.gauge?.figure(part);
    }
  });

  it.each(domains)('%s has a full screen that answers', (domain) => {
    const shown = view(SAMPLES[domain]!);
    const full = controls(SAMPLES[domain]!);
    // Those that draw their own full screen are tried on it (media.test.ts).
    if (panelFor(domain)) return;

    expect(Array.isArray(full.groups)).toBe(true);
    // A tile that opens a full screen has something there, or a gauge, or a switch.
    if (shown.sheet && shown.tap === 'sheet') {
      const something =
        shown.gauge ||
        full.groups.length ||
        full.picture ||
        full.reading ||
        full.help ||
        full.push ||
        full.keypad ||
        typeof shown.circle === 'object';
      expect(something).toBeTruthy();
    }
  });
});

describe('the switches', () => {
  it('flip a virtual switch and a remote in their own domain', () => {
    expect(view(SAMPLES.input_boolean!).tap).toMatchObject({
      domain: 'input_boolean',
      service: 'turn_off',
    });
    expect(view(state('remote.tv', 'off')).tap).toMatchObject({
      domain: 'remote',
      service: 'turn_on',
    });
  });

  it('say active or paused for an automation, and never run it', () => {
    const on = view(SAMPLES.automation!);
    const paused = view(state('automation.lights', 'off'));

    expect(on.word).toBe('Active');
    expect(on.tap).toMatchObject({ domain: 'automation', service: 'turn_off' });
    expect(paused.word).toBe('Paused');
    expect(paused.tap).toMatchObject({ service: 'turn_on' });
    expect(paused.sheet).toBe(false);
  });
});

describe('the media players', () => {
  const player = (value: string, attributes: Record<string, unknown> = {}) =>
    state('media_player.tv', value, { supported_features: 0, ...attributes });

  it('switch on and off when they can, with their volume as the gauge', () => {
    const shown = view(player('playing', { supported_features: 4 | 128 | 256, volume_level: 0.3 }));

    expect(shown.circle).toMatchObject({ service: 'turn_off' });
    expect(shown.tap).toBe('sheet');
    expect(shown.gauge?.value).toBeCloseTo(0.3);
    expect(shown.gauge?.figure(0.5)).toEqual({ value: '50', unit: '%' });
    expect(shown.gauge?.set(0.5)).toMatchObject({
      service: 'volume_set',
      data: { volume_level: 0.5 },
    });
  });

  it('turn on from off, and have no gauge without a volume', () => {
    const shown = view(player('off', { supported_features: 128 | 256 }));

    expect(shown.active).toBe(false);
    expect(shown.circle).toMatchObject({ service: 'turn_on' });
    expect(shown.gauge).toBeUndefined();
  });

  // Off, Home Assistant gives no volume: the gauge stays, at the bottom (FR-033).
  it('keep their gauge at the bottom while off, where nothing can be asked', () => {
    const shown = view(player('off', { supported_features: 4 | 128 | 256 }));

    expect(shown.gauge?.value).toBe(0);
    expect(shown.gauge?.figure(0)).toEqual({ value: '0', unit: '%' });
    expect(shown.gauge?.set(0.5)).toBeUndefined();
  });

  it('set the volume of a player on standby, which says it', () => {
    const shown = view(player('standby', { supported_features: 4, volume_level: 0.3 }));

    expect(shown.gauge?.set(0.5)).toMatchObject({ service: 'volume_set' });
  });

  it('play and pause with the circle when they have no power of their own', () => {
    const shown = view(player('playing', { supported_features: 1 | 16384 }));

    expect(shown.circle).toMatchObject({ service: 'media_play_pause' });
    expect(shown.action?.label).toBe('Pause');
    expect(view(player('paused', { supported_features: 1 | 16384 })).action?.label).toBe('Play');
  });

  it('ask for a push on the full screen of a button that restarts or installs an update', () => {
    const restart = controls(state('button.box', 'unknown', { device_class: 'restart' }));
    const update = controls(state('button.box', 'unknown', { device_class: 'update' }));
    const plain = controls(state('button.box', 'unknown', { device_class: 'identify' }));

    expect(restart.push).toMatchObject({ label: 'Restart', command: { service: 'press' } });
    expect(update.push).toMatchObject({ label: 'Update', command: { service: 'press' } });
    expect(update.help![0]).toMatch(/update/);
    expect(plain.push).toBeUndefined();
  });
});

describe('the fans, the humidifiers and the water heaters', () => {
  it('give a fan a gauge of speed, and a switch', () => {
    const shown = view(SAMPLES.fan!);

    expect(shown.tap).toMatchObject({ domain: 'fan', service: 'turn_off' });
    expect(shown.figure).toEqual({ value: '50', unit: '%' });
    expect(shown.gauge?.set(0.75)).toMatchObject({
      domain: 'fan',
      service: 'set_percentage',
      data: { percentage: 75 },
    });
    expect(shown.gauge?.set(0)).toMatchObject({ service: 'turn_off' });
  });

  it('give a fan with three speeds a larger step', () => {
    const shown = view(
      state('fan.desk', 'on', { supported_features: 1, percentage: 33, percentage_step: 33.3 }),
    );

    expect(shown.gauge?.step).toBeCloseTo(0.333);
  });

  it('offer a fan its oscillation, its direction and its modes, when it declares them', () => {
    const full = controls(
      state('fan.desk', 'on', {
        supported_features: 1 | 2 | 4 | 8,
        oscillating: false,
        direction: 'forward',
        preset_modes: ['auto', 'sleep'],
        preset_mode: 'auto',
      }),
    );

    expect(full.groups[0]!.choices.map((choice) => choice.label)).toEqual([
      'Oscillation',
      'Reverse',
    ]);
    expect(full.groups[0]!.choices[0]!.command).toMatchObject({
      service: 'oscillate',
      data: { oscillating: true },
    });
    expect(full.groups[1]!.choices.map((choice) => choice.label)).toEqual(['auto', 'sleep']);
    expect(controls(SAMPLES.fan!).groups).toEqual([]);
  });

  it('give a humidifier a gauge between its bounds', () => {
    const shown = view(
      state('humidifier.bedroom', 'on', { humidity: 50, min_humidity: 30, max_humidity: 80 }),
    );

    expect(shown.gauge?.value).toBeCloseTo(0.4);
    expect(shown.gauge?.figure(1)).toEqual({ value: '80', unit: '%' });
    expect(shown.gauge?.set(0)).toMatchObject({
      service: 'set_humidity',
      data: { humidity: 30 },
    });
  });

  it('read the humidity of the room on the full screen of a humidifier', () => {
    const full = controls(
      state('humidifier.bedroom', 'on', {
        supported_features: 1,
        available_modes: ['eco', 'boost'],
        mode: 'eco',
        current_humidity: 41,
      }),
    );

    expect(full.groups[0]!.choices.map((choice) => choice.label)).toEqual(['eco', 'boost']);
    expect(full.reading).toEqual({ title: 'Measured humidity', value: '41' });
  });

  it('switch a water heater, and set its temperature', () => {
    const shown = view(SAMPLES.water_heater!);

    expect(shown.circle).toMatchObject({ domain: 'water_heater', service: 'turn_off' });
    expect(shown.gauge?.set(1)).toMatchObject({
      domain: 'water_heater',
      service: 'set_temperature',
      data: { temperature: 70 },
    });
  });

  it('use the mode "off" as the switch of a water heater that has none', () => {
    const heater = (value: string) =>
      state('water_heater.tank', value, {
        supported_features: 2,
        operation_list: ['off', 'eco'],
      });

    expect(view(heater('eco')).circle).toMatchObject({
      service: 'set_operation_mode',
      data: { operation_mode: 'off' },
    });
    expect(view(heater('off')).circle).toMatchObject({ data: { operation_mode: 'eco' } });
    expect(
      view(state('water_heater.tank', 'eco', { supported_features: 0 })).circle,
    ).toBeUndefined();
  });

  it('offer a water heater its modes and its absence', () => {
    const full = controls(
      state('water_heater.tank', 'eco', {
        supported_features: 2 | 4,
        operation_list: ['off', 'eco', 'performance'],
        away_mode: 'off',
        current_temperature: 48,
      }),
    );

    expect(full.groups[0]!.choices.map((choice) => choice.label)).toEqual([
      'word eco',
      'word performance',
    ]);
    expect(full.groups[1]!.choices[0]!.command).toMatchObject({
      service: 'set_away_mode',
      data: { away_mode: true },
    });
    expect(full.reading?.value).toBe('48°');
  });
});

describe('the lists of modes and the numbers', () => {
  it('say the mode in force, and open the options with a touch', () => {
    const shown = view(SAMPLES.select!);

    expect(shown.word).toBe('word a');
    expect(shown.figure).toEqual({ value: 'word a', unit: '' });
    expect(shown.reading).toBe(true);
    expect(shown.tap).toBe('sheet');
    expect(shown.circle).toBe('sheet');
  });

  it('give a number a gauge on its bounds and its step', () => {
    const shown = view(
      state('number.speed', '40', { min: 0, max: 100, step: 5, unit_of_measurement: '%' }),
    );

    expect(shown.gauge?.value).toBeCloseTo(0.4);
    expect(shown.gauge?.set(0.52)).toMatchObject({
      domain: 'number',
      service: 'set_value',
      data: { value: 50 },
    });
    expect(shown.gauge?.set(1)).toMatchObject({ data: { value: 100 } });
    expect(shown.figure).toEqual({ value: 'word 40', unit: '' });
  });

  it('split the unit from the value when Home Assistant writes it after', () => {
    const shown = view(
      state('input_number.heat', '21', { min: 0, max: 30, unit_of_measurement: '°C' }),
    );
    const formatted = templateFor('input_number')(
      context(state('input_number.heat', '21', { min: 0, max: 30, unit_of_measurement: '°C' }), {
        hass: { ...hass, formatEntityState: (_, value) => `${value} °C` },
      }),
    );

    expect(shown.gauge).toBeDefined();
    expect(formatted.figure).toEqual({ value: '21', unit: '°C' });
  });

  it('keep the digits of a step of a tenth', () => {
    const shown = view(state('number.gain', '0.3', { min: 0, max: 1, step: 0.1 }));

    expect(shown.gauge?.set(0.7)).toMatchObject({ data: { value: 0.7 } });
  });

  it('show a number that is not one as a word alone', () => {
    const shown = view(state('number.speed', 'unknown'));

    expect(shown.gauge).toBeUndefined();
    expect(shown.figure).toBeUndefined();
  });
});

describe('the times and the timers', () => {
  afterEach(() => vi.useRealTimers());

  it('read a time of day as the account writes it', () => {
    const shown = view(SAMPLES.time!);

    expect(shown.figure?.value).toMatch(/7:30/);
    expect(shown.tap).toBe('sheet');
  });

  it('take no date: an input with one is read and not touched', () => {
    const shown = view(state('input_datetime.birthday', '2027-01-02', { has_date: true }));

    expect(shown.tap).toBeUndefined();
    expect(shown.sheet).toBe(false);
  });

  it('start an idle timer, pause a running one and resume a paused one', () => {
    expect(view(SAMPLES.timer!).tap).toMatchObject({ domain: 'timer', service: 'start' });
    expect(view(state('timer.tea', 'active', { duration: '0:05:00' })).tap).toMatchObject({
      service: 'pause',
    });
    const paused = view(
      state('timer.tea', 'paused', { duration: '0:05:00', remaining: '0:03:10' }),
    );
    expect(paused.tap).toMatchObject({ service: 'start' });
    expect(paused.action?.label).toBe('Resume');
    expect(paused.figure?.value).toBe('3:10');
  });

  it('count down from the time it finishes, and ask to be drawn again', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-01T10:00:00Z'));
    const running = state('timer.tea', 'active', {
      duration: '0:05:00',
      finishes_at: '2027-01-01T10:03:25Z',
    });

    const first = view(running);
    vi.setSystemTime(new Date('2027-01-01T10:00:05Z'));
    const later = view(running);

    expect(first.figure?.value).toBe('3:25');
    expect(later.figure?.value).toBe('3:20');
    expect(first.ticking).toBe(true);
    expect(view(SAMPLES.timer!).ticking).toBeUndefined();
  });

  it('write an hour and more, and an idle timer by its duration', () => {
    const long = view(state('timer.oven', 'idle', { duration: '1:05:09' }));

    expect(long.figure?.value).toBe('1:05:09');
    expect(view(SAMPLES.timer!).figure?.value).toBe('5:00');
  });

  it('say what a timer does on a wide tile, and what is left on a small one', () => {
    const shown = view(SAMPLES.timer!);

    expect(shown).toMatchObject({ word: 'Ready', wide: 'Ready', note: '5:00', written: true });
    expect(view(state('timer.tea', 'active', { duration: '0:05:00' }))).toMatchObject({
      word: 'Running',
      active: true,
      icon: 'media-pause',
    });
  });
});

describe('the vacuums and the lawn mowers', () => {
  const vacuum = (value: string, features = 0xffff) =>
    state('vacuum.robot', value, { supported_features: features });

  it('start at a tap, and send home when at work', () => {
    expect(view(vacuum('docked')).tap).toMatchObject({ domain: 'vacuum', service: 'start' });
    const working = view(vacuum('cleaning'));
    expect(working.tap).toMatchObject({ service: 'return_to_base' });
    expect(working.circle).toEqual(working.tap);
    expect(working.active).toBe(true);
  });

  it('open the full screen when it cannot be started by a tap', () => {
    const shown = view(vacuum('docked', 16));

    expect(shown.tap).toBe('sheet');
    expect(shown.circle).toBeUndefined();
  });

  it('warn of an error', () => {
    expect(view(vacuum('error')).danger).toBe(true);
  });

  it('mow at a tap, and go home when mowing', () => {
    const mower = (value: string) => state('lawn_mower.garden', value, { supported_features: 7 });

    expect(view(mower('docked')).tap).toMatchObject({
      domain: 'lawn_mower',
      service: 'start_mowing',
    });
    expect(view(mower('mowing')).tap).toMatchObject({ service: 'dock' });
  });
});

describe('the pictures', () => {
  it('draw no thumbnail on the tile, and open the picture with a touch', () => {
    const shown = view(SAMPLES.camera!);

    expect(shown.figure).toBeUndefined();
    expect(shown.tap).toBe('sheet');
    expect(shown.circle).toBe('sheet');
  });
});

describe('the lists', () => {
  it('count what is left of a to-do list', () => {
    const shown = view(SAMPLES.todo!);

    expect(shown).toMatchObject({ word: 'to do', wide: '3 to do', badge: '3', plain: true });
    expect(shown.figure).toEqual({ value: '3', unit: '' });
    expect(view(state('todo.shopping', '0'))).toMatchObject({
      word: 'All done',
      dim: true,
      plain: false,
    });
    expect(view(state('todo.shopping', '0')).badge).toBeUndefined();
  });

  it('say the next event of a calendar, and when it is', () => {
    const next = view(
      state('calendar.family', 'off', { message: 'Dentist', start_time: '2999-01-02 14:00:00' }),
    );

    expect(next.word).toBe('Dentist');
    expect(next.over).toMatch(/^January 2, (2:00|14:00)/);
    expect(view(state('calendar.family', 'off'))).toMatchObject({
      word: 'Nothing planned',
      dim: true,
    });
    expect(
      view(
        state('calendar.family', 'on', {
          message: 'Party',
          all_day: true,
          start_time: '2999-01-02 00:00:00',
        }),
      ),
    ).toMatchObject({ word: 'Party', over: 'Today, all day', active: true });
  });

  it('say until when an event that is on goes', () => {
    const shown = view(
      state('calendar.family', 'on', {
        message: 'Piano',
        start_time: '2027-01-04 20:00:00',
        end_time: '2027-01-04 21:00:00',
      }),
    );

    expect(shown.over).toMatch(/^Now, until (9:00|21:00)/);
  });

  it('draw the sky and the temperature outside for the weather', () => {
    const shown = view(SAMPLES.weather!);

    expect(shown.icon).toBe('weather-sunny');
    expect(shown.figure).toBeDefined();
    expect(view(state('weather.home', 'partlycloudy', { temperature: 3 })).icon).toBe(
      'weather-partly-cloudy',
    );
    expect(view(state('weather.home', 'unheard-of', { temperature: 3 })).icon).toBe(
      'weather-partly-cloudy',
    );
  });
});
