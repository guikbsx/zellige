// @vitest-environment happy-dom
// The pages of a device beside its full screen, and the lists that scroll (specs/008, US3).
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Sibling } from '@zellige/shared/websocket/device-get';

import { entity, pointer, tile } from './fake';
import { mountWall } from './mount';
import { sheetStyles } from '../src/sheets/styles';

const STRIP = entity('light.strip', 'on', {
  friendly_name: 'Strip',
  supported_color_modes: ['brightness'],
  brightness: 204,
  supported_features: 4,
  effect_list: ['off', 'candle', 'fire'],
  effect: 'fire',
});
const BESIDE = [
  entity('number.speed', '128', { min: 0, max: 255, step: 1 }),
  entity('select.palette', 'Ocean', { options: ['Ocean', 'Forest'] }),
  entity('switch.reverse', 'off'),
  entity('button.identify', 'unknown'),
  entity('button.restart', 'unknown', { device_class: 'restart' }),
  entity('sensor.current', '820', { unit_of_measurement: 'mA' }),
  entity('update.firmware', 'off', { installed_version: '0.15.1' }),
];
const sibling = (entity_id: string, name: string, group: Sibling['group']): Sibling => ({
  entity_id,
  name,
  group,
});
const SIBLINGS = [
  sibling('button.identify', 'Identify', 'settings'),
  sibling('button.restart', 'Restart', 'settings'),
  sibling('light.segment', 'Segment', 'segment'),
  sibling('number.speed', 'Speed', 'settings'),
  sibling('select.palette', 'Palette', 'settings'),
  sibling('switch.reverse', 'Reverse', 'settings'),
  sibling('sensor.current', 'Current', 'info'),
  sibling('update.firmware', 'Firmware', 'info'),
];

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** A Home Assistant that answers the command about the device, after `refusals`. */
function answering(entities: Sibling[], refusals = 0) {
  return vi.fn(async (message: { type: string }) => {
    if (message.type !== 'zellige/device/get') return {};
    if (refusals-- > 0) throw { code: 'not_loaded' };
    return { entities };
  });
}

async function open(siblings: Sibling[] = SIBLINGS, asked = answering(siblings)) {
  const wall = await mountWall([STRIP, ...BESIDE], [tile('light.strip', { size: 'large' })], {
    callWS: asked as never,
    formatEntityState: (state, value) => {
      const unit = state.attributes.unit_of_measurement;
      return unit ? `${value ?? state.state} ${unit}` : (value ?? state.state);
    },
  });
  await wall.hold(0);
  await wall.settle();
  const root = () => wall.sheet()!.shadowRoot!;
  const all = <T extends HTMLElement>(selector: string) =>
    Array.from(root().querySelectorAll<T>(selector));
  /** A finger that goes sideways across the pages. */
  const turn = async (by: number) => {
    const body = root().querySelector<HTMLElement>('.body')!;
    body.getBoundingClientRect = () => ({ width: 480 }) as DOMRect;
    pointer(body, 'pointerdown', 300, 200);
    pointer(body, 'pointermove', 300 - by * 200, 205);
    pointer(body, 'pointerup', 300 - by * 200, 205);
    await wall.settle();
  };
  const dots = () => all('.page-dots span');
  const front = () => dots().findIndex((dot) => dot.classList.contains('on'));
  return { ...wall, asked, all, turn, dots, front };
}

describe('the pages of a device', () => {
  it('asks what stands beside the entity, once', async () => {
    const wall = await open();
    await wall.change({ ...STRIP, attributes: { ...STRIP.attributes, brightness: 100 } });

    const calls = wall.asked.mock.calls.filter(([one]) => one.type === 'zellige/device/get');
    expect(calls).toEqual([[{ type: 'zellige/device/get', entity_id: 'light.strip' }]]);
  });

  it('has a dot a page, and keeps the name over « Settings » and « Info »', async () => {
    const wall = await open();

    expect(wall.dots()).toHaveLength(3);
    expect(wall.front()).toBe(0);

    await wall.turn(1);

    expect(wall.read('h1')).toBe('Strip');
    expect(wall.read('header .state')).toBe('Settings');
    expect(wall.all('header .round')).toHaveLength(1);

    await wall.turn(1);

    expect(wall.read('header .state')).toBe('Info');
    expect(wall.front()).toBe(2);

    await wall.turn(1);
    expect(wall.front()).toBe(2);

    await wall.turn(-1);
    expect(wall.front()).toBe(1);
    expect(wall.sheet()).not.toBeNull();
  });

  it('has neither other page nor dots without anything to show', async () => {
    const wall = await open([sibling('light.segment', 'Segment', 'segment')]);

    expect(wall.dots()).toHaveLength(0);
    expect(wall.all('.sheet-page')).toHaveLength(1);
  });

  it('asks again after a refusal, at the next change of the entity', async () => {
    const wall = await open(SIBLINGS, answering(SIBLINGS, 1));
    expect(wall.dots()).toHaveLength(0);

    await wall.change({ ...STRIP, attributes: { ...STRIP.attributes, brightness: 100 } });
    await wall.settle();

    expect(wall.dots()).toHaveLength(3);
  });

  it('steps a number, and goes on from what was asked', async () => {
    const wall = await open();
    await wall.turn(1);

    await wall.press('Speed: Raise');
    await wall.press('Speed: Raise');

    expect(wall.callService).toHaveBeenLastCalledWith(
      'number',
      'set_value',
      { entity_id: 'number.speed', value: 130 },
      undefined,
      false,
    );
    expect(wall.read('.setting .value')).toBe('130');
  });

  it('turns a switch and presses a button, but never restarts at a tap', async () => {
    const wall = await open();
    await wall.turn(1);
    const halves = () => wall.all<HTMLButtonElement>('.half');

    expect(halves().map((half) => half.querySelector('.label')!.textContent)).toEqual([
      'Identify',
      'Reverse',
    ]);
    pointer(halves()[1]!, 'pointerdown');
    pointer(halves()[1]!, 'pointerup');
    await wall.settle();

    expect(wall.callService).toHaveBeenLastCalledWith(
      'switch',
      'turn_on',
      { entity_id: 'switch.reverse' },
      undefined,
      false,
    );
    expect(halves()[1]!.classList.contains('on')).toBe(true);
  });

  it('opens the choices of a setting over its page, with the way back', async () => {
    const wall = await open();
    await wall.turn(1);
    const row = wall.all<HTMLButtonElement>('button.setting')[0]!;
    pointer(row, 'pointerdown');
    pointer(row, 'pointerup');
    await wall.settle();

    expect(wall.read('h1')).toBe('Palette');
    expect(wall.read('header .state')).toBe('Strip');
    expect(wall.dots()).toHaveLength(0);
    expect(wall.button('Ocean').getAttribute('aria-pressed')).toBe('true');

    await wall.press('Forest');
    expect(wall.callService).toHaveBeenLastCalledWith(
      'select',
      'select_option',
      { entity_id: 'select.palette', option: 'Forest' },
      undefined,
      false,
    );
    // No page is turned from a level of its own.
    await wall.turn(1);
    expect(wall.read('h1')).toBe('Palette');

    await wall.press('Back');
    expect(wall.read('h1')).toBe('Strip');
    expect(wall.front()).toBe(1);
  });

  it('only reads the measures, their units apart', async () => {
    const wall = await open();
    await wall.turn(1);
    await wall.turn(1);

    const measures = wall.all('.measure');
    expect(measures.map((one) => one.textContent!.replace(/\s+/g, ' ').trim())).toEqual([
      'Current 820 mA',
      'Firmware 0.15.1',
    ]);
    expect(measures.flatMap((one) => Array.from(one.querySelectorAll('button')))).toEqual([]);
  });

  it('draws a measure again when it changes', async () => {
    const wall = await open();

    await wall.change(entity('sensor.current', '900', { unit_of_measurement: 'mA' }));

    expect(wall.all('.measure .value')[0]!.textContent).toContain('900');
  });

  it('takes a gauge dragged up or down as the gauge, not as a page', async () => {
    const wall = await open();
    const slide = wall.slide();
    pointer(slide, 'pointerdown', 100, 300);
    pointer(slide, 'pointermove', 105, 100);
    pointer(slide, 'pointerup', 105, 100);
    await wall.settle();

    expect(wall.front()).toBe(0);
    expect(wall.callService).toHaveBeenCalledTimes(1);
  });
});

describe('the effects of a light', () => {
  const effects = async () => {
    const wall = await open([]);
    await wall.press('Effects');
    return wall;
  };

  it('are two columns under their own title, beside a narrow gauge', async () => {
    const wall = await effects();

    expect(wall.read('h1')).toBe('Effects');
    expect(wall.read('header .state')).toBe('Strip');
    expect(wall.all('.gauge.slim')).toHaveLength(1);
    expect(wall.all('.list.choices .pill').map((pill) => pill.textContent!.trim())).toEqual([
      'off',
      'candle',
      'fire',
    ]);
    expect(wall.button('fire').getAttribute('aria-pressed')).toBe('true');
  });

  it('send the one that is chosen', async () => {
    const wall = await effects();

    await wall.press('candle');

    expect(wall.callService).toHaveBeenLastCalledWith(
      'light',
      'turn_on',
      { entity_id: 'light.strip', effect: 'candle' },
      undefined,
      false,
    );
  });

  it('ring their button only while one runs', async () => {
    const wall = await open([]);
    expect(wall.all('.more.current')).toHaveLength(1);

    await wall.change({ ...STRIP, attributes: { ...STRIP.attributes, effect: 'off' } });

    expect(wall.all('.more.current')).toHaveLength(0);
  });

  it('are not offered by a light that declares none', async () => {
    const wall = await open([]);
    await wall.change({ ...STRIP, attributes: { ...STRIP.attributes, supported_features: 0 } });

    expect(wall.button('Effects')).toBeUndefined();
  });
});

describe('a list longer than its place', () => {
  it('opens on the choice in force, then stays where it was left', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockReturnValue(300);
    const wall = await open([]);
    await wall.press('Effects');
    const list = () => wall.all('.list.choices')[0]!;

    expect(list().scrollTop).toBe(300);

    list().scrollTop = 40;
    await wall.change({ ...STRIP, attributes: { ...STRIP.attributes, effect: 'candle' } });

    expect(list().scrollTop).toBe(40);
  });

  it('scrolls under a finger', () => {
    const written = sheetStyles.cssText;

    expect(written).toMatch(/\.pill \{[^}]*touch-action: pan-y/);
    expect(written).toMatch(/\.row,\s*\.scroll,\s*\.scroll button \{\s*touch-action: pan-y/);
  });
});
