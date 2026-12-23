// @vitest-environment happy-dom
// Pages and rooms (FR-019): the pages of a screen, and the room a tile of a room opens.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Layout, Rooms, Screen, Tile } from '@zellige/shared/layout';

import { ZelligeWall } from '../src/zellige-wall';
import { entity, fakeHass, pointer, states, tile } from './fake';

const KEY = 'zellige.wall.screen';

const place = (col: number, row: number, kind: Tile['kind'], extra: Partial<Tile> = {}): Tile => ({
  col,
  row,
  size: kind === 'screen' ? 'medium' : 'small',
  kind,
  ...extra,
});

const screen = (
  id: string,
  name: string,
  pages: Tile[][],
  extra: Partial<Screen> = {},
): Screen => ({
  id,
  name,
  area_id: id,
  mode: 'light',
  sleep_after: 60,
  header: { temperature: null, humidity: null, third: null },
  pages: pages.map((tiles) => ({ tiles })),
  ...extra,
});

const LIVING = screen('living', 'Living room', [
  [tile('light.ceiling', { size: 'medium' }), place(2, 0, 'screen', { screen_id: 'kitchen' })],
  [tile('switch.fan')],
]);
const KITCHEN = screen('kitchen', 'Kitchen', [[tile('light.kitchen_lamp')]], {
  header: { temperature: 'sensor.kitchen_temp', humidity: null, third: null },
});

const layout = (screens: Screen[]): Layout => ({
  screens,
  home: { weather: null, tiles: [] },
  settings: { color: '#FFE14D', icons: 'zellige' },
});

const ROOMS: Rooms = {
  areas: [],
  lights: [
    { entity_id: 'light.ceiling', area_id: 'living' },
    { entity_id: 'light.lamp', area_id: 'living' },
    { entity_id: 'light.kitchen_lamp', area_id: 'kitchen' },
  ],
  openings: [
    { entity_id: 'binary_sensor.window', area_id: 'living' },
    { entity_id: 'binary_sensor.door', area_id: null },
  ],
  safety: [],
  alarms: [],
  cleaners: [],
  persons: ['person.alix', 'person.sam'],
  weather: ['weather.home'],
};

const DEVICES = states(
  entity('light.ceiling', 'on', { friendly_name: 'Ceiling', supported_color_modes: ['onoff'] }),
  entity('light.lamp', 'off', { friendly_name: 'Lamp', supported_color_modes: ['onoff'] }),
  entity('light.kitchen_lamp', 'on', {
    friendly_name: 'Counter',
    supported_color_modes: ['onoff'],
  }),
  entity('switch.fan', 'on', { friendly_name: 'Fan' }),
  entity('sensor.kitchen_temp', '20.4'),
  entity('person.alix', 'home', { friendly_name: 'Alix' }),
  entity('person.sam', 'not_home', { friendly_name: 'Sam' }),
  entity('binary_sensor.window', 'on'),
  entity('binary_sensor.door', 'off'),
  entity('weather.home', 'partlycloudy', { temperature: 12 }),
  entity('weather.garden', 'sunny', { temperature: 6 }),
);

async function panel(document: Layout, extra: Hass = {}, chosen = 'living') {
  const feeds: Record<string, (event: unknown) => void> = {};
  const { hass, callService } = fakeHass(DEVICES, {
    language: 'en',
    formatEntityState: (state) =>
      state.entity_id.startsWith('sensor.') ? `${state.state} °C` : `word ${state.state}`,
    formatEntityAttributeValue: (state, name) => `${state.attributes[name]} °C`,
    connection: {
      subscribeMessage: async (callback, message) => {
        feeds[message.type] = callback as (event: unknown) => void;
        return () => {};
      },
    },
    ...extra,
  });
  localStorage.setItem(KEY, chosen);
  const wall = new ZelligeWall();
  wall.hass = hass;
  globalThis.document.body.append(wall);
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(0);
    await wall.updateComplete;
  };
  await settle();
  feeds['zellige/layout/subscribe']!({ layout: document, wall: 'abc' });
  feeds['zellige/rooms/subscribe']!(ROOMS);
  await settle();
  const root = wall.shadowRoot!;
  const stage = root.querySelector<HTMLElement>('.stage')!;
  const read = (selector: string) => root.querySelector(selector)?.textContent?.trim();
  const pages = () => Array.from(root.querySelectorAll<HTMLElement>('.page'));
  const front = () => pages().find((page) => page.style.visibility !== 'hidden')!;
  const tilesOf = (page: Element) => Array.from(page.querySelectorAll('zellige-tile'));
  const dots = () => Array.from(root.querySelectorAll('.dot'));
  const dragged = async (dx: number, dy = 0, over = 100) => {
    pointer(stage, 'pointerdown', 240, 240);
    await vi.advanceTimersByTimeAsync(over);
    pointer(stage, 'pointermove', 240 + dx, 240 + dy);
    pointer(stage, 'pointerup', 240 + dx, 240 + dy);
    await settle();
  };
  const touch = async (element: Element) => {
    const main = element.shadowRoot!.querySelector('.main')!;
    pointer(main, 'pointerdown');
    pointer(main, 'pointerup');
    await settle();
  };
  const pressed = (key: string) => {
    stage.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    return settle();
  };
  const hass2 = (next: Hass) => {
    wall.hass = { ...wall.hass!, ...next };
    return settle();
  };
  return {
    wall,
    hass,
    callService,
    root,
    stage,
    read,
    pages,
    front,
    tilesOf,
    dots,
    dragged,
    touch,
    pressed,
    settle,
    hass2,
  };
}

const named = (element: Element, name: string) =>
  Array.from(element.querySelectorAll('zellige-tile')).find((one) =>
    one.shadowRoot!.querySelector('.name')?.textContent?.includes(name),
  )!;

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  // Springs stand still: the drawing is where it ends up.
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});

afterEach(() => {
  globalThis.document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the pages of a screen', () => {
  it('shows the first page, and one dot per page with the current one marked', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));

    expect(wall.read('h1')).toBe('Living room');
    expect(wall.dots().map((dot) => dot.className)).toEqual(['dot on', 'dot']);
    expect(wall.root.querySelector('.dots')!.getAttribute('aria-label')).toBe('Page 1 of 2');
    expect(wall.tilesOf(wall.front())).toHaveLength(2);
  });

  it('hides the other pages from the eye and from the keyboard', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));

    const hidden = wall.pages().filter((page) => page.getAttribute('aria-hidden') === 'true');

    expect(hidden).toHaveLength(1);
    expect(hidden.every((page) => page.style.visibility === 'hidden')).toBe(true);
  });

  it('turns to the next page when the finger goes left, and back when it goes right', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));

    await wall.dragged(-200);
    expect(wall.dots().map((dot) => dot.className)).toEqual(['dot', 'dot on']);
    expect(wall.stage.querySelector<HTMLElement>('.track')!.style.transform).toBe(
      'translateX(-480px)',
    );
    expect(wall.tilesOf(wall.front())).toHaveLength(1);

    await wall.dragged(200);
    expect(wall.dots()[0]!.className).toBe('dot on');
    expect(wall.read('.dots')).toBe('');
  });

  it('stays put when the finger has not gone far enough', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));

    await wall.dragged(-30, 0, 400);

    expect(wall.dots()[0]!.className).toBe('dot on');
  });

  it('turns on a quick flick, even a short one', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));

    await wall.dragged(-60, 0, 40);

    expect(wall.dots()[1]!.className).toBe('dot on');
  });

  it('does not go past the first page or the last', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));

    await wall.dragged(300);
    expect(wall.dots()[0]!.className).toBe('dot on');

    await wall.dragged(-300);
    await wall.dragged(-300);
    expect(wall.dots()[1]!.className).toBe('dot on');
  });

  it('does not turn the page for a finger that goes up or down', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));

    await wall.dragged(20, -250);

    expect(wall.dots()[0]!.className).toBe('dot on');
  });

  it('follows the finger while it is down, and settles when it lets go', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));

    pointer(wall.stage, 'pointerdown', 240, 240);
    pointer(wall.stage, 'pointermove', 140, 240);
    await wall.settle();

    // 100 of 480 pixels: a fifth of the way.
    const track = wall.stage.querySelector<HTMLElement>('.track')!;
    expect(track.style.transform).toBe(`translateX(${-(100 / 480) * 480}px)`);
    expect(wall.dots()[0]!.className).toBe('dot on');
  });

  it('lets the pages go when a long press opens a full screen under a finger that slides', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));
    const main = wall.tilesOf(wall.front())[0]!.shadowRoot!.querySelector('.main')!;
    const track = wall.stage.querySelector<HTMLElement>('.track')!;

    pointer(main, 'pointerdown', 240, 240);
    await vi.advanceTimersByTimeAsync(600);
    await wall.settle();
    expect(wall.root.querySelector('zellige-sheet')).not.toBeNull();
    pointer(main, 'pointermove', 40, 240);
    pointer(main, 'pointermove', -160, 240);
    await wall.settle();
    expect(track.style.transform).toBe('translateX(0px)');
    pointer(main, 'pointerup', -160, 240);
    await wall.settle();

    expect(track.style.transform).toBe('translateX(0px)');
    expect(wall.dots()[0]!.className).toBe('dot on');
  });

  it('puts the pages back when a finger already dragging them loses its right to', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));
    const track = wall.stage.querySelector<HTMLElement>('.track')!;

    pointer(wall.stage, 'pointerdown', 240, 240);
    pointer(wall.stage, 'pointermove', 140, 240);
    await wall.settle();
    expect(track.style.transform).toBe('translateX(-100px)');
    // A full screen comes up (an alert, the list of screens): nothing to swipe any more.
    await wall.hass2({ connected: false });
    pointer(wall.stage, 'pointermove', 40, 240);
    await wall.settle();

    expect(track.style.transform).toBe('translateX(0px)');
    pointer(wall.stage, 'pointerup', 40, 240);
    await wall.settle();
    expect(wall.dots()[0]!.className).toBe('dot on');
  });

  it('forgets a full screen asked for a tile that is no longer there, and opens the next', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));
    const element = wall.tilesOf(wall.front())[0] as HTMLElement;

    // A long press that ended after the screen had changed.
    (wall.wall as unknown as { open: unknown }).open = { key: 'gone', from: {} };
    await wall.settle();
    expect(wall.root.querySelector('zellige-sheet')).toBeNull();

    const main = element.shadowRoot!.querySelector('.main')!;
    pointer(main, 'pointerdown');
    await vi.advanceTimersByTimeAsync(600);
    pointer(main, 'pointerup');
    await wall.settle();

    expect(wall.root.querySelector('zellige-sheet')).not.toBeNull();
  });

  it('has no dots and no swipe when a screen has one page', async () => {
    const wall = await panel(
      layout([screen('living', 'Living room', [[tile('light.ceiling')]]), KITCHEN]),
    );

    await wall.dragged(-300);

    expect(wall.dots()).toHaveLength(0);
    expect(wall.pages()).toHaveLength(1);
  });

  it('turns with the arrow keys', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));

    await wall.pressed('ArrowRight');
    expect(wall.dots()[1]!.className).toBe('dot on');

    await wall.pressed('ArrowLeft');
    expect(wall.dots()[0]!.className).toBe('dot on');
  });

  it('ignores a swipe while a full screen is open', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));
    const light = wall.tilesOf(wall.front())[0]!;
    const main = light.shadowRoot!.querySelector('.main')!;
    pointer(main, 'pointerdown');
    await vi.advanceTimersByTimeAsync(600);
    pointer(main, 'pointerup');
    await wall.settle();
    expect(wall.root.querySelector('zellige-sheet')).not.toBeNull();

    await wall.dragged(-300);

    expect(wall.dots()[0]!.className).toBe('dot on');
  });
});

describe('visiting another room', () => {
  const kitchen = async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));
    await wall.touch(named(wall.front(), 'Kitchen'));
    return wall;
  };
  const back = async (wall: Awaited<ReturnType<typeof panel>>) => {
    wall.root.querySelector<HTMLButtonElement>('.round.back')!.click();
    await wall.settle();
  };

  it('shows the screen of that room, with an arrow back to the screen of this panel', async () => {
    const wall = await kitchen();

    expect(wall.read('h1')).toBe('Kitchen');
    expect(wall.root.querySelector('.round.back')!.getAttribute('aria-label')).toBe(
      'Back to Living room',
    );
    expect(wall.tilesOf(wall.front())).toHaveLength(1);
  });

  it('has its own pages only', async () => {
    const wall = await kitchen();

    expect(wall.pages()).toHaveLength(1);
    expect(wall.dots()).toHaveLength(0);
  });

  it('comes back to the page of the screen of this panel it was opened from', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));
    await wall.touch(named(wall.front(), 'Kitchen'));

    await back(wall);

    expect(wall.read('h1')).toBe('Living room');
    expect(wall.dots()[0]!.className).toBe('dot on');
    expect(wall.root.querySelector('.round.back')).toBeNull();
  });

  it('comes back when the room that is visited is deleted', async () => {
    const wall = await kitchen();
    const feed = (wall.wall as unknown as { layout: Layout }).layout;

    (wall.wall as unknown as { layout: Layout }).layout = layout([LIVING]);
    await wall.settle();

    expect(feed.screens).toHaveLength(2);
    expect(wall.read('h1')).toBe('Living room');
  });

  it('comes back on its own screen when the list of screens is asked for', async () => {
    const wall = await kitchen();
    const title = wall.root.querySelector('header .title')!;

    pointer(title, 'pointerdown');
    await vi.advanceTimersByTimeAsync(600);
    pointer(title, 'pointerup');
    await wall.settle();
    wall.root.querySelectorAll<HTMLButtonElement>('.choice')[0]!.click();
    await wall.settle();

    expect(wall.read('h1')).toBe('Living room');
    expect(wall.root.querySelector('.round.back')).toBeNull();
  });
});
