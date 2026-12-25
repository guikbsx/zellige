// @vitest-environment happy-dom
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Tile } from '@zellige/shared/layout';

import { entity, pointer, tile } from './fake';
import { layout, mountWall } from './mount';
import { ZelligeSheet } from '../src/sheets/sheet';
import { pushStyles } from '../src/sheets/styles';

const CEILING = entity('light.ceiling', 'on', {
  friendly_name: 'Ceiling',
  supported_color_modes: ['color_temp'],
  color_mode: 'color_temp',
  color_temp_kelvin: 2700,
  brightness: 153,
});
const FAN = entity('input_boolean.fan', 'off', { friendly_name: 'Fan' });
const HEATING = entity('climate.living', 'heat', {
  friendly_name: 'Heating',
  hvac_modes: ['off', 'heat'],
  supported_features: 1,
  temperature: 21,
});

const TILES: Tile[] = [
  tile('light.ceiling', { size: 'large' }),
  tile('input_boolean.fan', { col: 2, size: 'medium' }),
  tile('climate.living', { col: 2, row: 1 }),
];

const mount = () => mountWall([CEILING, FAN, HEATING], TILES);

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
  // The line under the name.
  const line = (wall: Awaited<ReturnType<typeof mount>>) => wall.read('header .state');

  it('opens on a long press, with the name and the state written', async () => {
    const wall = await mount();

    await wall.hold(0);

    expect(wall.read('h1')).toBe('Ceiling');
    // A lamp on a white writes its temperature.
    expect(line(wall)).toBe('2700 K');
    expect(wall.button('Close')).toBeDefined();
    expect(wall.callService).not.toHaveBeenCalled();
  });

  it('writes a state that teaches something', async () => {
    const wall = await mount();

    await wall.hold(2);

    expect(line(wall)).toBe('word heat');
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
      'input_boolean',
      'turn_on',
      { entity_id: 'input_boolean.fan' },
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

    expect(line(wall)).toBe('word off');
  });

  it('keeps no control for a device that stops answering', async () => {
    const wall = await mount();
    await wall.hold(0);

    await wall.change(entity('light.ceiling', 'unavailable', { friendly_name: 'Ceiling' }));

    expect(line(wall)).toBe('Unreachable');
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

  it('takes no touch while it opens: a second quick tap would land on a control', async () => {
    reduceMotion(false);
    const wall = await mount();

    await wall.hold(0);
    const content = wall.sheet()!.shadowRoot!.querySelector<HTMLElement>('.content')!;
    expect(content.style.pointerEvents).toBe('none');
    await vi.advanceTimersByTimeAsync(100);
    expect(content.style.pointerEvents).toBe('none');
    await vi.advanceTimersByTimeAsync(2000);

    expect(content.style.pointerEvents).toBe('');
  });

  it('is ready at once when motion is reduced', async () => {
    reduceMotion(true);
    const wall = await mount();

    await wall.hold(0);

    expect(
      wall.sheet()!.shadowRoot!.querySelector<HTMLElement>('.content')!.style.pointerEvents,
    ).toBe('');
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

describe('a full screen that says little (specs/005, FR-011 and FR-012)', () => {
  const COLOUR = entity('light.ceiling', 'on', {
    friendly_name: 'Ceiling',
    supported_color_modes: ['color_temp', 'hs'],
    color_mode: 'color_temp',
    color_temp_kelvin: 2700,
    brightness: 181,
  });
  const inside = (wall: Awaited<ReturnType<typeof mount>>) => wall.sheet()!.shadowRoot!;
  const labels = (wall: Awaited<ReturnType<typeof mount>>, selector: string) =>
    Array.from(inside(wall).querySelectorAll(selector)).map((one) =>
      one.textContent!.replace(/\s+/g, ' ').trim(),
    );

  async function opened(state = COLOUR) {
    const wall = await mountWall([state], [tile('light.ceiling', { size: 'large' })]);
    await wall.hold(0);
    return wall;
  }

  it('draws a striped gauge with its figure, and no word or card around it', async () => {
    const wall = await opened();

    expect(inside(wall).querySelector('.gauge')!.className).toBe('gauge lamp narrow');
    expect(inside(wall).querySelector('.fill > .hatch')).not.toBeNull();
    expect(inside(wall).querySelector('.legend')).toBeNull();
    expect(inside(wall).querySelector('.over')).toBeNull();
    expect(wall.read('.gauge .figure')).toBe('71 %');
    expect(wall.slide().getAttribute('aria-label')).toBe('Brightness');
  });

  it('puts the whites and the colours under their tabs', async () => {
    const wall = await opened();

    expect(labels(wall, '.tabs button')).toEqual(['Colour', 'White']);
    expect(labels(wall, '.named button')).toEqual(['Cool', 'Neutral', 'Warm', 'Very warm']);
    expect(inside(wall).querySelector('zellige-kelvin')).not.toBeNull();

    await wall.press('Colour');

    expect(inside(wall).querySelector('zellige-wheel')).not.toBeNull();
    expect(wall.button('Colour').getAttribute('aria-pressed')).toBe('true');
    expect(line(wall)).toBe('Colour');
    expect(wall.callService).not.toHaveBeenCalled();
  });

  const line = (wall: Awaited<ReturnType<typeof mount>>) => wall.read('header .state');

  it('has no tab and a wide gauge for a light that only dims', async () => {
    const wall = await opened({
      ...COLOUR,
      attributes: { ...COLOUR.attributes, supported_color_modes: ['brightness'] },
    });

    expect(inside(wall).querySelector('.gauge')!.className).toBe('gauge lamp solo');
    expect(labels(wall, '.lamp-side button')).toEqual([]);
  });

  it('keeps the handle under the finger, up the whole card', async () => {
    const wall = await opened({
      ...COLOUR,
      attributes: { ...COLOUR.attributes, brightness: 26 },
    });
    const slide = wall.slide();
    const handle = () =>
      Number.parseFloat(inside(wall).querySelector<HTMLElement>('.handle')!.style.bottom);
    const from = handle();

    pointer(slide, 'pointerdown', 100, 360);
    pointer(slide, 'pointermove', 100, 236);
    await wall.settle();

    // 24 px of slop, then 100 px of climb on a card of 386.
    expect(Math.abs(handle() - from - 100)).toBeLessThanOrEqual(2);
  });

  it('keeps the stripes of the gauges, the one to push included', () => {
    expect(ZelligeSheet.styles.cssText).toMatch(
      /\.hatch \{[^}]*height: 384px;\s*background: repeating-linear-gradient\(\s*-55deg,\s*var\(--hatch-a\)/,
    );
    expect(ZelligeSheet.styles.cssText).toMatch(
      /\.fill\.lit \.hatch \{[^}]*var\(--accent-stripe\) 7px,\s*var\(--accent-stripe\) 9px/,
    );
    expect(pushStyles.cssText).toMatch(
      /\.fill \{[^}]*repeating-linear-gradient\([^)]*var\(--accent\)[^}]*var\(--accent-stripe\) 7px,\s*var\(--accent-stripe\) 9px/,
    );
  });

  it('stacks the two steps at the foot of the gauge, the raise above the lower', async () => {
    const css = ZelligeSheet.styles.cssText;
    const bottom = (selector: string) =>
      Number(new RegExp(`\\${selector} \\{\\s*bottom: (\\d+)px;`).exec(css)?.[1]);

    expect(bottom('.raise')).toBeGreaterThan(bottom('.lower'));
  });
});
