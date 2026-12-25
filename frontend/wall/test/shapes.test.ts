// @vitest-environment happy-dom
// The tall tile and the buttons of the wide one (specs/006-home-screens, FR-030 to FR-032).
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { HassState } from '@zellige/shared/hass';
import type { Tile } from '@zellige/shared/layout';
import { ZelligeTile } from '@zellige/shared/draw/tile';

import { Commands } from '../src/commands';
import { entity, fakeHass, pointer, states } from './fake';

async function mount(state: HassState, extra: Partial<Tile> = {}, properties: object = {}) {
  const { hass, callService } = fakeHass(states(state));
  const element = new ZelligeTile();
  element.commands = new Commands(() => element.requestUpdate());
  Object.assign(element, properties);
  element.hass = hass;
  element.tile = { kind: 'entity', entity_id: state.entity_id, size: 'medium', ...extra };
  const opened = vi.fn();
  element.addEventListener('zellige-open', opened);
  document.body.append(element);
  await element.updateComplete;
  const root = element.shadowRoot!;
  const read = (selector: string) =>
    root.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  const moves = () => Array.from(root.querySelectorAll<HTMLElement>('.move'));
  const press = async (label: string) => {
    const found = moves().find((one) => one.getAttribute('aria-label')!.endsWith(`: ${label}`))!;
    pointer(found, 'pointerdown');
    pointer(found, 'pointerup');
    await element.updateComplete;
  };
  /** The finger goes up the main button, of a tile 218 pixels high. */
  const drag = async (up: number) => {
    const main = root.querySelector<HTMLElement>('.main')!;
    main.getBoundingClientRect = () => ({ top: 0, height: 218 }) as DOMRect;
    pointer(main, 'pointerdown', 50, 200);
    pointer(main, 'pointermove', 50, 200 - up);
    pointer(main, 'pointerup', 50, 200 - up);
    await element.updateComplete;
  };
  return { element, root, read, moves, press, drag, callService, opened };
}

const LIGHT = entity('light.desk', 'on', {
  friendly_name: 'Desk',
  supported_color_modes: ['brightness'],
  brightness: 153,
});

const COVER = (deviceClass: string, state = 'closed') =>
  entity('cover.one', state, {
    friendly_name: 'One',
    device_class: deviceClass,
    supported_features: 15,
    current_position: state === 'closed' ? 0 : 50,
  });

const called = (callService: ReturnType<typeof fakeHass>['callService']) =>
  callService.mock.calls.map((call) => (call as unknown as unknown[]).slice(0, 3));

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe('the tall tile', () => {
  it('is a narrow gauge, the name under the icon and the handle on the right', async () => {
    const { root, read } = await mount(LIGHT, { size: 'tall' });

    expect(root.querySelector('.tile')!.classList).toContain('tall');
    expect(read('.name')).toBe('Desk');
    expect(read('.figure')).toBe('60 %');
    // 30 px of rest, then 60 % of the 106 left under the name.
    expect(root.querySelector<HTMLElement>('.fill')!.style.height).toBe('94px');
    expect(root.querySelector<HTMLElement>('.handle')!.style.bottom).toBe('79px');
    expect(ZelligeTile.styles.cssText).toMatch(/\.tall \.handle \{[^}]*right: 10px/);
  });

  it('follows the finger', async () => {
    const { drag, callService } = await mount(LIGHT, { size: 'tall' });

    // 53 pixels past the 24 a brush is allowed: half of the course of the gauge.
    await drag(24 + 53);

    expect(called(callService)).toEqual([
      ['light', 'turn_on', { entity_id: 'light.desk', brightness_pct: 100 }],
    ]);
  });

  it('never opens a garage by the finger: a tap asks on the full screen', async () => {
    const { drag, callService, opened, root } = await mount(COVER('garage'), { size: 'tall' });

    await drag(200);
    expect(callService).not.toHaveBeenCalled();

    const main = root.querySelector<HTMLElement>('.main')!;
    pointer(main, 'pointerdown');
    pointer(main, 'pointerup');
    expect(opened).toHaveBeenCalledTimes(1);
    expect(callService).not.toHaveBeenCalled();
  });
});

describe('the buttons of a wide tile', () => {
  it('lower and raise a light that dims, from the intensity last asked for', async () => {
    const { press, callService } = await mount(LIGHT);

    await press('Raise');
    await press('Raise');

    expect(
      called(callService).map((call) => (call[2] as { brightness_pct: number }).brightness_pct),
    ).toEqual([70, 80]);
  });

  it('are not drawn for a light that does not dim', async () => {
    const plain = entity('light.hall', 'on', { supported_color_modes: ['onoff'] });

    expect((await mount(plain)).moves()).toHaveLength(0);
  });

  it('move a setpoint by one step, down or up', async () => {
    const heater = entity('water_heater.one', 'eco', {
      friendly_name: 'Radiator',
      temperature: 20,
      min_temp: 10,
      max_temp: 60,
      supported_features: 1,
    });
    const { press, callService, moves } = await mount(heater);
    expect(moves()).toHaveLength(2);

    await press('Lower');

    expect(called(callService)).toEqual([
      ['water_heater', 'set_temperature', { entity_id: 'water_heater.one', temperature: 19 }],
    ]);
  });

  it('open, stop and close a shutter', async () => {
    const { press, callService, moves } = await mount(COVER('shutter'));
    expect(moves().map((one) => one.getAttribute('aria-label'))).toEqual([
      'One: Open',
      'One: Stop',
      'One: Close',
    ]);

    await press('Close');

    expect(called(callService)).toEqual([['cover', 'close_cover', { entity_id: 'cover.one' }]]);
  });

  it('say what a push does on a closed garage, and ask on the full screen', async () => {
    const { root, moves, callService, opened } = await mount(COVER('garage'));
    expect(moves()).toHaveLength(0);
    expect(root.querySelector('.ask')!.textContent).toContain('Push to open');

    const main = root.querySelector<HTMLElement>('.main')!;
    pointer(main, 'pointerdown');
    pointer(main, 'pointerup');

    expect(opened).toHaveBeenCalledTimes(1);
    expect(callService).not.toHaveBeenCalled();
  });

  it('go back, pause and go on for music', async () => {
    const player = entity('media_player.one', 'playing', {
      friendly_name: 'Speaker',
      supported_features: 1 | 16 | 32 | 16384,
    });
    const { press, callService, moves } = await mount(player);
    expect(moves()).toHaveLength(3);

    await press('Next');
    await press('Pause');

    expect(called(callService).map((call) => call[1])).toEqual([
      'media_next_track',
      'media_play_pause',
    ]);
  });

  it('are drawn and no more in the preview, and left out of a view that scrolls', async () => {
    const preview = await mount(LIGHT, {}, { readonly: true });
    expect(preview.moves()).toHaveLength(2);
    expect(preview.root.querySelector('button')).toBeNull();

    const scrolling = await mount(LIGHT, {}, { scrolls: true });
    expect(scrolling.moves()).toHaveLength(0);
  });

  it('are left out of a device that does not answer', async () => {
    const lost = entity('light.lost', 'unavailable', { supported_color_modes: ['brightness'] });

    expect((await mount(lost)).moves()).toHaveLength(0);
  });
});
