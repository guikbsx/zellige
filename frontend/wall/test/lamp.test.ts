// @vitest-environment happy-dom
// The full screens of wave 2 (specs/008, FR-010 and FR-014): a group of lamps, the
// segments of a strip, a plug and a strip of sockets, a restart.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { HassState } from '@zellige/shared/hass';
import type { Sibling } from '@zellige/shared/websocket/device-get';

import { entity, pointer, tile } from './fake';
import { mountWall } from './mount';

const lamp = (id: string, state: string, attributes: Record<string, unknown> = {}) =>
  entity(id, state, {
    friendly_name: id.split('.')[1],
    supported_color_modes: ['brightness'],
    brightness: state === 'on' ? 128 : null,
    ...attributes,
  });

/** The wall with the full screen of its first device open, and the siblings of that device. */
async function open(states: HassState[], siblings: Array<[string, Sibling['group']]> = []) {
  const entities = siblings.map(([entity_id, group]) => ({
    entity_id,
    group,
    name: hassName(states, entity_id),
  }));
  const wall = await mountWall(states, [tile(states[0]!.entity_id, { size: 'medium' })], {
    callWS: (async () => ({ entities })) as never,
  });
  await wall.hold(0);
  await wall.settle();
  const inside = () => wall.sheet()!.shadowRoot!;
  const all = (selector: string) => Array.from(inside().querySelectorAll<HTMLElement>(selector));
  const texts = (selector: string) =>
    all(selector).map((one) => one.textContent!.replace(/\s+/g, ' ').trim());
  const tap = async (element: Element) => {
    pointer(element as HTMLElement, 'pointerdown');
    pointer(element as HTMLElement, 'pointerup');
    await wall.settle();
  };
  const sent = () => wall.callService.mock.calls.map((call) => (call as unknown[]).slice(0, 3));
  return { wall, all, texts, tap, sent };
}

const hassName = (states: HassState[], id: string) =>
  states.find((state) => state.entity_id === id)!.attributes.friendly_name as string;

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

const group = (ids: string[]) => lamp('light.all', 'on', { entity_id: ids });

describe('a group of lamps', () => {
  const few = [lamp('light.one', 'on'), lamp('light.two', 'off')];

  it('stands its lamps side by side, without a gauge of its own', async () => {
    const { wall, all, texts } = await open([group(['light.one', 'light.two']), ...few]);

    expect(wall.read('header .state')).toBe('1 on out of 2');
    expect(all('.gauge')).toHaveLength(0);
    expect(texts('.lamp-column .label')).toEqual(['one', 'two']);
    expect(texts('.lamp-column .now')).toEqual(['50 %', 'word off']);
  });

  it('switches one lamp, or all of them through the group', async () => {
    const { all, tap, sent } = await open([group(['light.one', 'light.two']), ...few]);

    await tap(all('.lamp-dot')[1]!);
    await tap(all('.feet .pill')[0]!);

    expect(sent()).toEqual([
      ['light', 'turn_on', { entity_id: 'light.two' }],
      ['light', 'turn_off', { entity_id: 'light.all' }],
    ]);
  });

  it('gives one lamp a line each beyond four, with its two steps', async () => {
    const many = ['a', 'b', 'c', 'd', 'e'].map((id) => lamp(`light.${id}`, 'on'));
    const { all, tap, sent } = await open([group(many.map((one) => one.entity_id)), ...many]);

    expect(all('.lamp-row')).toHaveLength(5);
    // Not the grid of the names to choose from, which would stack the two lines 52 px apart.
    expect(all('.lamp-row .names')).toHaveLength(0);
    expect(all('.lamp-row .lamp-name .label')).toHaveLength(5);
    await tap(all('.lamp-row .notch')[1]!);

    expect(sent()).toEqual([['light', 'turn_on', { entity_id: 'light.a', brightness_pct: 60 }]]);
  });
});

describe('the segments of a strip', () => {
  const coloured = { supported_color_modes: ['hs'], color_mode: 'hs' };
  const strip = [
    lamp('light.strip', 'on', coloured),
    lamp('light.segment_1', 'on', { ...coloured, hs_color: [220, 65] }),
    lamp('light.segment_2', 'off', coloured),
  ];
  const segments: Array<[string, Sibling['group']]> = [
    ['light.segment_2', 'segment'],
    ['light.segment_1', 'segment'],
  ];

  it('have their page, one in front', async () => {
    const { wall, all, texts, tap } = await open(strip, segments);

    expect(texts('.chip b')).toEqual(['1', '2']);
    await tap(all('.chip')[1]!);

    expect(all('.chip')[1]!.getAttribute('aria-pressed')).toBe('true');
    expect(wall.sheet()).not.toBeNull();
  });

  it('take a colour one at a time, or all that of the one in front', async () => {
    const { all, tap, sent } = await open(strip, segments);

    await tap(all('.swatches button')[0]!);
    await tap(all('.pill.same')[0]!);

    expect(sent()[0]).toEqual([
      'light',
      'turn_on',
      { entity_id: 'light.segment_1', hs_color: [0, 75] },
    ]);
    expect(sent()[1]).toEqual([
      'light',
      'turn_on',
      { entity_id: 'light.segment_2', hs_color: [0, 75], brightness: 128 },
    ]);
  });
});

describe('a plug', () => {
  const plug = entity('switch.plug', 'on', { friendly_name: 'Coffee', device_class: 'outlet' });
  const power = entity('sensor.power', '12', {
    friendly_name: 'Power',
    device_class: 'power',
    unit_of_measurement: 'W',
  });

  it('has its switch in large beside what it measures', async () => {
    const { wall, all, texts, tap, sent } = await open([plug, power], [['sensor.power', 'info']]);

    expect(wall.read('header .state')).toBe('Plug');
    expect(texts('.plug-measures .label')).toEqual(['Power']);
    await tap(all('.big-switch')[0]!);

    expect(sent()).toEqual([['switch', 'turn_off', { entity_id: 'switch.plug' }]]);
  });

  it('shows the sockets of its strip, and how many are on', async () => {
    const second = entity('switch.second', 'off', { friendly_name: 'Screen' });
    const { wall, all, tap, sent } = await open([plug, second], [['switch.second', 'socket']]);

    expect(wall.read('header .state')).toBe('1 socket on');
    expect(all('.socket')).toHaveLength(2);
    await tap(all('.socket')[1]!);

    expect(sent()).toEqual([['switch', 'turn_on', { entity_id: 'switch.second' }]]);
  });
});

describe('a button that restarts', () => {
  it('asks to push, and says that letting go does nothing', async () => {
    const { wall, texts, sent } = await open([
      entity('button.box_restart', 'unknown', { friendly_name: 'Box' }),
    ]);

    expect(wall.read('header .state')).toBe('Confirmation');
    expect(texts('.sheet').join(' ')).toContain('Let go before the top and nothing happens.');
    expect(sent()).toEqual([]);
  });
});
