// @vitest-environment happy-dom
// Sensors, detectors, counters and updates (specs/008, FR-029 and FR-032): their tiles and their
// full screens, on a whole wall.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass, HassState } from '@zellige/shared/hass';

import { entity, pointer, tile } from './fake';
import { mountWall } from './mount';

const NOW = new Date(2027, 0, 4, 16, 0, 0);
const AT = new Date(2027, 0, 4, 14, 2, 0).toISOString();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
  localStorage.clear();
});

async function placed(state: HassState, extra: Hass = {}, size: 'small' | 'medium' = 'medium') {
  const wall = await mountWall([state], [tile(state.entity_id, { size })], extra);
  const tileText = async (selector: string) =>
    (await wall.part(0, selector))?.textContent?.replace(/\s+/g, ' ').trim();
  return { ...wall, tileText };
}

async function opened(state: HassState, extra: Hass = {}) {
  const wall = await placed(state, extra);
  await wall.hold(0);
  await wall.settle();
  const inside = () => wall.sheet()!.shadowRoot!;
  const all = (selector: string) =>
    Array.from(inside().querySelectorAll<HTMLElement>(selector)).map((element) =>
      element.textContent!.replace(/\s+/g, ' ').trim(),
    );
  const push = async () => {
    const gauge = inside().querySelector('zellige-push')!.shadowRoot!.querySelector('.slide')!;
    pointer(gauge, 'pointerdown', 50, 400);
    pointer(gauge, 'pointermove', 50, 0);
    pointer(gauge, 'pointerup', 50, 0);
    await wall.settle();
  };
  return { ...wall, inside, all, push };
}

const called = (wall: { callService: ReturnType<typeof vi.fn> }) =>
  wall.callService.mock.calls.map((call) => call.slice(0, 3));

const sensor = (value: string, attributes: Record<string, unknown> = {}): HassState => ({
  ...entity('sensor.outside', value, { friendly_name: 'Outside', ...attributes }),
  last_changed: AT,
});

describe('a sensor', () => {
  const warm = sensor('21.5', { unit_of_measurement: '°C', device_class: 'temperature' });
  const written: Hass = { formatEntityState: (state, value) => `${value ?? state.state} °C` };

  it('shows its value large on a wide tile, written once', async () => {
    const wall = await placed(warm, written);

    expect(await wall.tileText('.figure')).toBe('21.5 °C');
    expect((await wall.part(0, '.tile')).classList.contains('quiet')).toBe(true);
  });

  it('writes its value under its name on a small tile', async () => {
    const wall = await placed(warm, written, 'small');

    expect(await wall.tileText('.word')).toBe('21.5 °C');
  });

  it('says it large on the full screen, since when, and changes nothing', async () => {
    const wall = await opened(warm, written);

    expect(wall.read('h1')).toBe('Outside');
    expect(wall.read('.state')).toBe('Since 2:02 PM');
    expect(wall.read('.huge')).toBe('21.5 °C');
    expect(wall.inside().querySelectorAll('.body button')).toHaveLength(0);
    expect(wall.callService).not.toHaveBeenCalled();
  });

  it('writes a text as it is', async () => {
    const wall = await opened(sensor('Washing'));

    expect(wall.read('.huge')).toBe('word Washing');
  });
});

describe('a detector', () => {
  const door = (value: string, deviceClass = 'door'): HassState => ({
    ...entity('binary_sensor.door', value, { friendly_name: 'Door', device_class: deviceClass }),
    last_changed: AT,
  });

  it('is filled while it detects, and in the warning colour for a danger', async () => {
    const open = await placed(door('on'));
    expect((await open.part(0, '.tile')).classList.contains('lit')).toBe(true);
    expect((await open.part(0, '.tile')).classList.contains('danger')).toBe(false);
    document.body.innerHTML = '';

    const smoke = await placed(door('on', 'smoke'));
    expect((await smoke.part(0, '.tile')).classList.contains('danger')).toBe(true);
    document.body.innerHTML = '';

    const flat = await placed(door('on', 'battery'));
    expect((await flat.part(0, '.tile')).classList.contains('alert')).toBe(true);
    expect((await flat.part(0, '.tile')).classList.contains('lit')).toBe(false);
  });

  it('says its state and since when on the full screen', async () => {
    const wall = await opened(door('off'));

    expect(wall.read('.huge')).toBe('word off');
    expect(wall.read('.state')).toBe('Since 2:02 PM');
    expect(wall.callService).not.toHaveBeenCalled();
  });
});

describe('a counter', () => {
  const litter = entity('counter.litter', '4', {
    friendly_name: 'Litter',
    step: 2,
    minimum: 0,
    maximum: 5,
    initial: 1,
  });

  it('counts more, less, and back to its start', async () => {
    const wall = await opened(litter);
    expect(wall.read('.state')).toBe('From 0 to 5');
    expect(wall.read('.huge')).toBe('word 4');

    await wall.press('Raise');
    await wall.change({ ...litter, state: '5' });
    await wall.press('Lower');
    await wall.change({ ...litter, state: '3' });
    await wall.press('Reset');

    expect(called(wall)).toEqual([
      ['counter', 'increment', { entity_id: 'counter.litter' }],
      ['counter', 'decrement', { entity_id: 'counter.litter' }],
      ['counter', 'reset', { entity_id: 'counter.litter' }],
    ]);
  });

  it('asks nothing past its bounds, nor to reset what is at its start', async () => {
    const wall = await opened({ ...litter, state: '5' });
    await wall.press('Raise');
    await wall.change({ ...litter, state: '1' });
    await wall.press('Reset');

    expect(wall.callService).not.toHaveBeenCalled();
  });
});

describe('an update', () => {
  const firmware = (more: Record<string, unknown> = {}, value = 'on') =>
    entity('update.box', value, {
      friendly_name: 'Box',
      installed_version: '1.0',
      latest_version: '2.0',
      release_summary: 'Faster start.',
      supported_features: 1,
      ...more,
    });
  const admin: Hass = { user: { is_admin: true } };

  it('says on its tile whether there is something to install', async () => {
    for (const [state, word] of [
      [firmware(), 'Available'],
      [firmware({ latest_version: '1.0' }, 'off'), 'Up to date'],
      [firmware({ skipped_version: '2.0' }, 'off'), 'Skipped'],
      [firmware({ in_progress: true, update_percentage: 45.4 }), 'Installing 45 %'],
    ] as const) {
      const wall = await placed(state);
      expect(await wall.tileText('.word')).toBe(word);
      document.body.innerHTML = '';
    }
  });

  it('shows the versions and what is new, and installs only by the gauge', async () => {
    const wall = await opened(firmware(), admin);
    expect(wall.all('.fact')).toEqual(['Installed 1.0', 'New 2.0']);
    expect(wall.read('.news p')).toBe('Faster start.');

    await wall.press('Install');
    expect(wall.callService).not.toHaveBeenCalled();
    await wall.push();

    expect(called(wall)).toEqual([['update', 'install', { entity_id: 'update.box' }]]);
  });

  it('skips a version, and stops skipping it', async () => {
    const wall = await opened(firmware(), admin);
    await wall.press('Skip this version');
    await wall.change(firmware({ skipped_version: '2.0' }, 'off'));
    await wall.press('Stop skipping');

    expect(called(wall)).toEqual([
      ['update', 'skip', { entity_id: 'update.box' }],
      ['update', 'clear_skipped', { entity_id: 'update.box' }],
    ]);
  });

  it('offers no skip to an update that installs itself', async () => {
    const wall = await opened(firmware({ auto_update: true }), admin);

    expect(wall.button('Skip this version')).toBeUndefined();
    expect(wall.button('Install')).toBeDefined();
  });

  it('tells an account that is not an administrator, and offers nothing', async () => {
    const wall = await opened(firmware(), { user: { is_admin: false } });

    expect(wall.read('.admin-only')).toBe('Only administrators can install updates.');
    expect(wall.button('Install')).toBeUndefined();
    expect(wall.button('Skip this version')).toBeUndefined();
    expect(wall.inside().querySelector('zellige-push')).toBeNull();
  });

  it('shows how far the installation is, only when the device says it', async () => {
    const wall = await opened(firmware({ in_progress: true, update_percentage: 45 }), admin);
    expect(wall.read('.huge')).toBe('45 %');
    expect(wall.inside().querySelector('.install-progress')).not.toBeNull();

    await wall.change(firmware({ in_progress: true, update_percentage: null }));
    expect(wall.read('.huge')).toBe('Installing');
    expect(wall.inside().querySelector('.install-progress')).toBeNull();
    expect(wall.button('Install')).toBeUndefined();
  });
});
