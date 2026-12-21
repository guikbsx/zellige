// @vitest-environment happy-dom
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { HassState } from '@zellige/shared/hass';
import type { Layout, Screen, Tile } from '@zellige/shared/layout';

import type { ZelligeSheet } from '../src/sheets/sheet';
import type { ZelligeTile } from '../src/tile';
import { ZelligeWall } from '../src/zellige-wall';
import { entity, fakeHass, pointer, states, tile } from './fake';

const CEILING = entity('light.ceiling', 'on', {
  friendly_name: 'Ceiling',
  supported_color_modes: ['color_temp'],
  color_mode: 'color_temp',
  color_temp_kelvin: 2700,
  brightness: 153,
});
const FAN = entity('switch.fan', 'off', { friendly_name: 'Fan' });
const HEATING = entity('climate.living', 'heat', {
  friendly_name: 'Heating',
  hvac_modes: ['off', 'heat'],
  supported_features: 1,
  temperature: 21,
});

const TILES: Tile[] = [
  tile('light.ceiling', { size: 'large' }),
  tile('switch.fan', { col: 2, size: 'medium' }),
  tile('climate.living', { col: 2, row: 1 }),
];

const layout = (tiles: Tile[] = TILES): Layout => ({
  screens: [
    {
      id: 'living',
      name: 'Living room',
      area_id: 'living',
      mode: 'light',
      sleep_after: 60,
      header: { temperature: null, humidity: null, third: null },
      pages: [{ tiles }],
    } satisfies Screen,
  ],
  home: { weather: null, tiles: [] },
  settings: { color: '#FFE14D', icons: 'zellige' },
});

async function mount() {
  const feeds: Record<string, (event: unknown) => void> = {};
  const { hass, callService } = fakeHass(states(CEILING, FAN, HEATING), {
    language: 'en',
    formatEntityName: (state, name) =>
      name[0]!.type === 'area' ? 'Living room' : (state.attributes.friendly_name as string),
    connection: {
      subscribeMessage: async (callback, message) => {
        feeds[message.type] = callback as (event: unknown) => void;
        return () => {};
      },
    },
  });
  const wall = new ZelligeWall();
  wall.hass = hass;
  document.body.append(wall);
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(0);
    await wall.updateComplete;
    await sheet()?.updateComplete;
  };
  const root = () => wall.shadowRoot!;
  const sheet = () => root().querySelector<ZelligeSheet>('zellige-sheet');
  const send = async (document: Layout) => {
    feeds['zellige/layout/subscribe']!({ layout: document, wall: 'abc' });
    await settle();
  };
  const change = async (...next: HassState[]) => {
    wall.hass = { ...wall.hass!, states: { ...wall.hass!.states, ...states(...next) } };
    await settle();
  };
  await settle();
  await send(layout());

  const part = async (index: number, selector: string) => {
    const element = root().querySelectorAll<ZelligeTile>('zellige-tile')[index]!;
    await element.updateComplete;
    return element.shadowRoot!.querySelector<HTMLElement>(selector)!;
  };
  const hold = async (index: number) => {
    const main = await part(index, '.main');
    pointer(main, 'pointerdown');
    await vi.advanceTimersByTimeAsync(450);
    pointer(main, 'pointerup');
    await settle();
  };
  const inside = () => sheet()!.shadowRoot!;
  const read = (selector: string) =>
    inside().querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  const button = (name: string) =>
    Array.from(inside().querySelectorAll<HTMLButtonElement>('button')).find(
      (one) => (one.getAttribute('aria-label') ?? one.textContent!.trim()) === name,
    )!;
  const press = async (name: string) => {
    const found = button(name);
    pointer(found, 'pointerdown');
    pointer(found, 'pointerup');
    await settle();
  };
  const slide = () => {
    const found = inside().querySelector<HTMLElement>('.slide')!;
    found.getBoundingClientRect = () => ({ top: 0, height: 386 }) as DOMRect;
    return found;
  };
  return { wall, callService, sheet, send, change, part, hold, read, button, press, slide, settle };
}

const reduceMotion = (reduce: boolean) => vi.stubGlobal('matchMedia', () => ({ matches: reduce }));

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  reduceMotion(true);
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the full screen', () => {
  it('opens on a long press, with the name, the room and the state', async () => {
    const wall = await mount();

    await wall.hold(0);

    expect(wall.read('h1')).toBe('Ceiling');
    expect(wall.read('.state')).toBe('Living room · word on');
    expect(wall.button('Close')).toBeDefined();
    expect(wall.callService).not.toHaveBeenCalled();
  });

  it('opens on a tap of the heating', async () => {
    const wall = await mount();

    const main = await wall.part(2, '.main');
    pointer(main, 'pointerdown');
    pointer(main, 'pointerup');
    await wall.settle();

    expect(wall.read('h1')).toBe('Heating');
  });

  it('opens on a long press of the circle too', async () => {
    const wall = await mount();

    const circle = await wall.part(0, '.hit');
    pointer(circle, 'pointerdown');
    await vi.advanceTimersByTimeAsync(450);
    pointer(circle, 'pointerup');
    await wall.settle();

    expect(wall.read('h1')).toBe('Ceiling');
    expect(wall.callService).not.toHaveBeenCalled();
  });

  it('is a tap on a device that has none', async () => {
    const wall = await mount();

    await wall.hold(1);

    expect(wall.sheet()).toBeNull();
    expect(wall.callService).toHaveBeenCalledWith(
      'switch',
      'turn_on',
      { entity_id: 'switch.fan' },
      undefined,
      false,
    );
  });

  it('closes on its button', async () => {
    const wall = await mount();
    await wall.hold(0);

    await wall.press('Close');

    expect(wall.sheet()).toBeNull();
    expect(wall.callService).not.toHaveBeenCalled();
  });

  it('closes on the Escape key', async () => {
    const wall = await mount();
    await wall.hold(0);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wall.settle();

    expect(wall.sheet()).toBeNull();
  });

  it('follows its device', async () => {
    const wall = await mount();
    await wall.hold(0);

    await wall.change({ ...CEILING, state: 'off', attributes: { ...CEILING.attributes } });

    expect(wall.read('.state')).toBe('Living room · word off');
  });

  it('keeps no control for a device that stops answering', async () => {
    const wall = await mount();
    await wall.hold(0);

    await wall.change(entity('light.ceiling', 'unavailable', { friendly_name: 'Ceiling' }));

    expect(wall.read('.state')).toBe('Living room · Unreachable');
    expect(wall.sheet()!.shadowRoot!.querySelectorAll('button')).toHaveLength(1);
  });

  it('closes when its tile leaves the screen', async () => {
    const wall = await mount();
    await wall.hold(0);

    await wall.send(layout(TILES.slice(1)));

    expect(wall.sheet()).toBeNull();
  });

  it('stays open while another tile changes', async () => {
    const wall = await mount();
    await wall.hold(0);

    await wall.send(layout(TILES.slice(0, 2)));

    expect(wall.read('h1')).toBe('Ceiling');
  });

  it('switches its device from the circle at the top', async () => {
    const wall = await mount();
    await wall.hold(0);

    await wall.press('Ceiling: Turn off');

    expect(wall.callService).toHaveBeenCalledWith(
      'light',
      'turn_off',
      { entity_id: 'light.ceiling' },
      undefined,
      false,
    );
  });

  it('sends a choice', async () => {
    const wall = await mount();
    await wall.hold(0);

    await wall.press('Cool');

    expect(wall.callService).toHaveBeenCalledWith(
      'light',
      'turn_on',
      { entity_id: 'light.ceiling', color_temp_kelvin: 6000 },
      undefined,
      false,
    );
  });

  it('ignores the click that may follow the long press', async () => {
    const wall = await mount();
    await wall.hold(0);

    wall.button('Ceiling: Turn off').dispatchEvent(new MouseEvent('click', { detail: 1 }));

    expect(wall.callService).not.toHaveBeenCalled();
  });

  it('sends the gauge once, when the finger is lifted', async () => {
    const wall = await mount();
    await wall.hold(0);
    const slide = wall.slide();

    pointer(slide, 'pointerdown', 100, 300);
    // A finger resting on the gauge before it moves is still a drag.
    await vi.advanceTimersByTimeAsync(800);
    pointer(slide, 'pointermove', 100, 200);
    expect(wall.callService).not.toHaveBeenCalled();
    pointer(slide, 'pointerup', 100, 200);

    expect(wall.callService).toHaveBeenCalledTimes(1);
    expect(wall.callService.mock.calls[0]).toEqual([
      'light',
      'turn_on',
      { entity_id: 'light.ceiling', brightness_pct: 82 },
      undefined,
      false,
    ]);
  });

  it('asks nothing for a brush on the gauge', async () => {
    const wall = await mount();
    await wall.hold(0);
    const slide = wall.slide();

    pointer(slide, 'pointerdown', 100, 300);
    pointer(slide, 'pointermove', 100, 280);
    pointer(slide, 'pointerup', 100, 280);

    expect(wall.callService).not.toHaveBeenCalled();
  });

  it('steps the gauge with its two buttons', async () => {
    const wall = await mount();
    await wall.hold(0);

    await wall.press('Raise');
    await wall.press('Raise');
    await wall.press('Lower');

    expect(wall.callService.mock.calls.map((call) => (call as unknown[])[2])).toEqual([
      { entity_id: 'light.ceiling', brightness_pct: 70 },
      { entity_id: 'light.ceiling', brightness_pct: 80 },
      { entity_id: 'light.ceiling', brightness_pct: 70 },
    ]);
  });

  it('asks nothing when a step cannot go further', async () => {
    const wall = await mount();
    await wall.change({ ...CEILING, attributes: { ...CEILING.attributes, brightness: 255 } });
    await wall.hold(0);

    await wall.press('Raise');

    expect(wall.callService).not.toHaveBeenCalled();
  });

  it('moves nothing when the device asks for less motion', async () => {
    const frames = vi.spyOn(window, 'requestAnimationFrame');
    const wall = await mount();

    await wall.hold(0);
    await wall.press('Raise');
    await wall.press('Close');

    expect(frames).not.toHaveBeenCalled();
    expect(wall.sheet()).toBeNull();
  });

  it('grows out of its tile and shrinks back into it', async () => {
    reduceMotion(false);
    const wall = await mount();

    await wall.hold(0);
    const frame = wall.sheet()!.shadowRoot!.querySelector<HTMLElement>('.sheet')!;
    expect(frame.style.clipPath).toContain('inset(');
    await vi.advanceTimersByTimeAsync(2000);
    expect(frame.style.clipPath).toBe('');

    await wall.press('Close');
    expect(wall.sheet()).not.toBeNull();
    await vi.advanceTimersByTimeAsync(2000);
    await wall.settle();

    expect(wall.sheet()).toBeNull();
  });
});
