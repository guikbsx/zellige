// @vitest-environment happy-dom
// The rules every page and full screen share (specs/008, wave 0).
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Tile } from '@zellige/shared/layout';
import { measuresOf } from '@zellige/shared/draw/header';
import { tileStyles } from '@zellige/shared/draw/styles';

import { entity, states, tile } from './fake';
import { mountWall } from './mount';

const HEATING = entity('climate.living', 'heat', {
  friendly_name: 'Heating',
  hvac_modes: ['off', 'heat', 'cool'],
  supported_features: 1 | 128 | 256,
  temperature: 21,
});
const BOILER = entity('water_heater.boiler', 'eco', {
  friendly_name: 'Boiler',
  supported_features: 8,
  temperature: 55,
});
const FAN = entity('fan.ceiling', 'on', {
  friendly_name: 'Breeze',
  supported_features: 11,
  percentage: 60,
  oscillating: false,
  preset_modes: ['auto'],
});
const HUMIDIFIER = entity('humidifier.office', 'on', {
  friendly_name: 'Humidifier',
  humidity: 45,
  current_humidity: 52,
});
const LOCK = entity('lock.door', 'locked', { friendly_name: 'Door' });
// Its source waits one level down.
const SPEAKER = entity('media_player.kitchen', 'idle', {
  friendly_name: 'Speaker',
  supported_features: 2048,
  source: 'Radio',
  source_list: ['Radio', 'Aux'],
});

const TILES: Tile[] = [
  tile('climate.living', { size: 'large' }),
  tile('water_heater.boiler', { col: 2 }),
  tile('fan.ceiling', { col: 3 }),
  tile('humidifier.office', { col: 2, row: 1 }),
  tile('lock.door', { col: 3, row: 1 }),
  tile('media_player.kitchen', { row: 2 }),
];

const mount = () =>
  mountWall([HEATING, BOILER, FAN, HUMIDIFIER, LOCK, SPEAKER], TILES, {
    formatEntityState: (state, value) => `word ${value ?? state.state}`,
  });

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

type Wall = Awaited<ReturnType<typeof mount>>;

const inside = (wall: Wall) => wall.sheet()!.shadowRoot!;

describe('a full screen', () => {
  it('has its name, its state written, a way to close and a switch', async () => {
    const wall = await mount();

    await wall.hold(2);

    expect(wall.read('h1')).toBe('Breeze');
    expect(wall.read('header .state')).toBe('word on');
    expect(inside(wall).querySelector('header .state.quiet')).toBeNull();
    expect(wall.button('Close')).toBeDefined();
    expect(wall.button('Breeze: Turn off').classList.contains('on')).toBe(true);
  });

  it('of the heating has no switch: off is one of its modes', async () => {
    const wall = await mount();

    await wall.hold(0);

    expect(inside(wall).querySelector('[aria-label^="Heating:"]')).toBeNull();
    const modes = [...inside(wall).querySelectorAll('.mode')].map((mode) =>
      mode.textContent!.trim(),
    );
    expect(modes).toEqual(['word heat', 'word cool', 'word off']);
    expect(inside(wall).querySelector('.mode.on')!.classList.contains('hot')).toBe(true);
    await wall.press('word off');
    expect(wall.callService).toHaveBeenCalledWith(
      'climate',
      'set_hvac_mode',
      { entity_id: 'climate.living', hvac_mode: 'off' },
      undefined,
      false,
    );
  });

  it('of a water heater keeps its switch', async () => {
    const wall = await mount();

    await wall.hold(1);

    expect(wall.button('Boiler: Turn off')).toBeDefined();
  });

  it('writes the unit of a large figure small, after a space', async () => {
    const wall = await mount();

    await wall.hold(3);

    const [target, measured] = [...inside(wall).querySelectorAll('.big')];
    expect(target!.querySelector('small')!.textContent).toBe(' %');
    expect(target!.textContent!.trim()).toBe('45 %');
    expect(measured!.textContent!.trim()).toBe('52 %');
  });

  it('gives way to a back arrow one level down', async () => {
    const wall = await mount();
    await wall.hold(5);

    await wall.press('Radio');

    expect(wall.button('Close')).toBeUndefined();
    expect(wall.read('h1')).toBe('Source');
    expect(wall.read('header .state')).toBe('Speaker');
    await wall.press('Back');
    expect(wall.read('h1')).toBe('Speaker');
    expect(wall.button('Close')).toBeDefined();
  });

  it('asks a push for the risky way, in the same words everywhere', async () => {
    const wall = await mount();

    await wall.hold(4);

    const push = inside(wall).querySelector('zellige-push')!;
    expect(push.getAttribute('label')).toBe('Push to unlock');
    expect(push.getAttribute('release')).toBe('Let go');
  });
});

describe('the large tile of the heating', () => {
  it('has no round switch', async () => {
    const wall = await mount();

    expect(await wall.part(0, '.head .circle')).toBeNull();
    expect((await wall.part(0, '.hit')).classList.contains('none')).toBe(true);
  });
});

describe('a fan that runs', () => {
  it('turns its icon, and stops with less motion', async () => {
    const wall = await mount();

    expect((await wall.part(2, '.circle')).classList.contains('spin')).toBe(true);
    await wall.change({ ...FAN, state: 'off' });
    expect((await wall.part(2, '.circle')).classList.contains('spin')).toBe(false);
    expect(tileStyles.cssText).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{[^@]*\.circle\.spin svg \{\s*animation: none/,
    );
  });
});

describe('the measures of a room', () => {
  const sensor = (id: string, value: string, deviceClass: string) =>
    entity(id, value, { device_class: deviceClass });

  it('are all written, each with its drawing; one out of the ordinary in the warning colour', () => {
    const hass = {
      states: states(
        sensor('sensor.t', '21', 'temperature'),
        sensor('sensor.h', '50', 'humidity'),
        sensor('sensor.c', '1400', 'carbon_dioxide'),
      ),
    };

    const header = { temperature: 'sensor.t', humidity: 'sensor.h', third: 'sensor.c' };
    const found = measuresOf(hass, { header }, undefined);

    expect(found.map((one) => [one.icon, one.look])).toEqual([
      ['temperature', 'plain'],
      ['humidity', 'plain'],
      ['carbon-dioxide', 'warning'],
    ]);
  });
});
