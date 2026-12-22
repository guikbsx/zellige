// @vitest-environment happy-dom
// Pages, rooms and the page « Maison » (FR-015, FR-019, FR-020).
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
  [tile('light.ceiling', { size: 'medium' }), place(2, 0, 'lights_off')],
  [tile('switch.fan')],
]);
const KITCHEN = screen('kitchen', 'Kitchen', [[tile('light.kitchen_lamp')]], {
  header: { temperature: 'sensor.kitchen_temp', humidity: null, third: null },
});

const HOME: Layout['home'] = {
  weather: 'weather.home',
  tiles: [
    place(0, 0, 'screen', { screen_id: 'living' }),
    place(2, 0, 'screen', { screen_id: 'kitchen' }),
    place(0, 1, 'lights_off'),
  ],
};

const layout = (screens: Screen[], home: Layout['home'] = HOME): Layout => ({
  screens,
  home,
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
    expect(wall.dots().map((dot) => dot.className)).toEqual(['dot on', 'dot', 'dot']);
    expect(wall.root.querySelector('.dots')!.getAttribute('aria-label')).toBe('Page 1 of 3');
    expect(wall.tilesOf(wall.front())).toHaveLength(2);
  });

  it('hides the other pages from the eye and from the keyboard', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));

    const hidden = wall.pages().filter((page) => page.getAttribute('aria-hidden') === 'true');

    expect(hidden).toHaveLength(2);
    expect(hidden.every((page) => page.style.visibility === 'hidden')).toBe(true);
  });

  it('turns to the next page when the finger goes left, and back when it goes right', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));

    await wall.dragged(-200);
    expect(wall.dots().map((dot) => dot.className)).toEqual(['dot', 'dot on', 'dot']);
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
    await wall.dragged(-300);
    expect(wall.dots()[2]!.className).toBe('dot on');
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
      layout([screen('living', 'Living room', [[tile('light.ceiling')]]), KITCHEN], {
        weather: null,
        tiles: [],
      }),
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

describe('the page « Maison »', () => {
  const second = async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));
    await wall.dragged(-200);
    await wall.dragged(-200);
    return wall;
  };

  it('comes last, with the rooms that were put there, and not the room of this panel', async () => {
    const wall = await second();

    expect(wall.read('.page:nth-child(3) h1')).toBe('Home');
    const names = wall
      .tilesOf(wall.front())
      .map((one) => one.shadowRoot!.querySelector('.name')!.textContent);
    expect(names).toEqual(['Kitchen', 'All lights off']);
  });

  it('is not there when nothing is on it but the room of this panel', async () => {
    const wall = await panel(
      layout([LIVING, KITCHEN], {
        weather: null,
        tiles: [place(0, 0, 'screen', { screen_id: 'living' })],
      }),
    );

    expect(wall.pages()).toHaveLength(2);
    expect(wall.dots()).toHaveLength(2);
  });

  it('is not there when the installation has none', async () => {
    const wall = await panel(layout([LIVING, KITCHEN], { weather: null, tiles: [] }));

    expect(wall.pages()).toHaveLength(2);
  });

  it('says who is at home and what stands open in the house', async () => {
    const wall = await second();

    expect(wall.front().querySelector('.state')!.textContent).toBe('Alix at home · 1 open');
  });

  it('says that nobody is at home, and says nothing of openings that are closed', async () => {
    const wall = await second();

    await wall.hass2({
      states: {
        ...wall.hass.states,
        ...states(entity('person.alix', 'not_home'), entity('binary_sensor.window', 'off')),
      },
    });

    expect(wall.front().querySelector('.state')!.textContent).toBe('Nobody at home');
  });

  it('gives the weather outside with its drawing', async () => {
    const wall = await second();

    const pill = wall.front().querySelector('.pill.weather')!;

    expect(pill.textContent!.trim()).toBe('12°');
    expect(pill.querySelector('svg')).not.toBeNull();
  });

  it('shows a room with what is lit in it and how warm it is', async () => {
    const wall = await second();
    const room = named(wall.front(), 'Kitchen').shadowRoot!;

    expect(room.querySelector('.word')!.textContent).toBe('1 light on');
    expect(room.querySelector('.figure')!.textContent!.trim()).toBe('20.4°');
    expect(room.querySelector('.circle')!.classList).toContain('on');
    expect(room.querySelector('.chevron')).not.toBeNull();
  });

  it('fills a room with something lit, and says nothing more of one that is dark', async () => {
    const wall = await second();
    const room = () => named(wall.front(), 'Kitchen').shadowRoot!;
    const classes = () => room().querySelector('.tile')!.classList;
    expect(classes()).toContain('lit');
    expect(classes()).not.toContain('quiet');

    await wall.hass2({
      states: { ...wall.hass.states, ...states(entity('light.kitchen_lamp', 'off')) },
    });

    // « Everything is off » is what a neutral tile says already; it is still heard.
    expect(classes()).not.toContain('lit');
    expect(classes()).toContain('quiet');
    expect(room().querySelector('.main')!.getAttribute('aria-label')).toContain(
      'Everything is off',
    );
  });

  it('says that a room is not found when its screen was deleted', async () => {
    const wall = await panel(
      layout([LIVING, KITCHEN], {
        weather: null,
        tiles: [place(0, 0, 'screen', { screen_id: 'attic' }), place(2, 0, 'lights_off')],
      }),
    );
    await wall.dragged(-200);
    await wall.dragged(-200);

    const room = wall.tilesOf(wall.front())[0]!.shadowRoot!;

    expect(room.querySelector('.word')!.textContent).toBe('Room not found');
    expect(room.querySelector('.tile')!.classList).toContain('unavailable');
  });
});

describe('the page « Maison » of a screen that has one of its own', () => {
  const OWN: Layout['home'] = {
    weather: 'weather.garden',
    tiles: [place(0, 0, 'screen', { screen_id: 'kitchen' }), place(2, 0, 'lights_off')],
  };
  const withOwn = async (own: Screen['home'] = OWN) => {
    const wall = await panel(layout([{ ...LIVING, home: own }, KITCHEN]));
    await wall.dragged(-200);
    await wall.dragged(-200);
    return wall;
  };

  it('shows it in place of the shared one', async () => {
    const wall = await withOwn({
      weather: null,
      tiles: [place(0, 0, 'lights_off'), place(1, 0, 'screen', { screen_id: 'kitchen' })],
    });

    const names = wall
      .tilesOf(wall.front())
      .map((one) => one.shadowRoot!.querySelector('.name')!.textContent);

    expect(wall.pages()).toHaveLength(3);
    expect(names).toEqual(['All lights off', 'Kitchen']);
  });

  it('gives the weather of that page to its header', async () => {
    const wall = await withOwn();

    expect(wall.front().querySelector('.pill.weather')!.textContent!.trim()).toBe('6°');
  });

  it('looks for the first weather of the house when it chooses none', async () => {
    const wall = await withOwn({ ...OWN, weather: null });

    expect(wall.front().querySelector('.pill.weather')!.textContent!.trim()).toBe('12°');
  });

  it('is the page of this screen only: the others keep the shared one', async () => {
    const other = await panel(layout([{ ...LIVING, home: OWN }, KITCHEN]), {}, 'kitchen');
    await other.dragged(-200);

    const names = other
      .tilesOf(other.front())
      .map((one) => one.shadowRoot!.querySelector('.name')!.textContent);

    expect(names).toEqual(['Living room', 'All lights off']);
    expect(other.front().querySelector('.pill.weather')!.textContent!.trim()).toBe('12°');
  });

  it('is not there when it is empty', async () => {
    const wall = await panel(layout([{ ...LIVING, home: { weather: null, tiles: [] } }, KITCHEN]));

    expect(wall.pages()).toHaveLength(2);
  });

  it('hides the room of the screen, and is not there when that is all it has', async () => {
    const wall = await panel(
      layout([
        {
          ...LIVING,
          home: { weather: null, tiles: [place(0, 0, 'screen', { screen_id: 'living' })] },
        },
        KITCHEN,
      ]),
    );

    expect(wall.pages()).toHaveLength(2);
  });
});

describe('visiting another room', () => {
  const kitchen = async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));
    await wall.dragged(-200);
    await wall.dragged(-200);
    await wall.touch(named(wall.front(), 'Kitchen'));
    return wall;
  };

  it('shows the screen of that room, with a button back to the screen of this panel', async () => {
    const wall = await kitchen();

    expect(wall.read('h1')).toBe('Kitchen');
    expect(wall.read('.pill.back')).toBe('Living room');
    expect(wall.root.querySelector('.pill.back')!.getAttribute('aria-label')).toBe(
      'Back to Living room',
    );
    expect(wall.tilesOf(wall.front())).toHaveLength(1);
  });

  it('has no page « Maison » of its own', async () => {
    const wall = await kitchen();

    expect(wall.pages()).toHaveLength(1);
    expect(wall.dots()).toHaveLength(0);
  });

  it('comes back to the first page of the screen of this panel', async () => {
    const wall = await kitchen();

    wall.root.querySelector<HTMLButtonElement>('.pill.back')!.click();
    await wall.settle();

    expect(wall.read('h1')).toBe('Living room');
    expect(wall.dots()[0]!.className).toBe('dot on');
    // The one of the page « Maison » is out of sight.
    expect(wall.front().querySelector('.pill.back')).toBeNull();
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
    // The one of the page « Maison » is out of sight.
    expect(wall.front().querySelector('.pill.back')).toBeNull();
  });
});

describe('« Tout éteindre »', () => {
  const lights = (wall: Awaited<ReturnType<typeof panel>>) => named(wall.front(), 'All lights off');

  it('turns off the lights that are on in the room, and nothing else', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));

    await wall.touch(lights(wall));

    expect(wall.callService).toHaveBeenCalledTimes(1);
    expect(wall.callService).toHaveBeenCalledWith(
      'light',
      'turn_off',
      { entity_id: ['light.ceiling'] },
      undefined,
      false,
    );
  });

  it('turns off every light that is on in the house on the page « Maison »', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));
    await wall.dragged(-200);
    await wall.dragged(-200);

    await wall.touch(lights(wall));

    expect(wall.callService).toHaveBeenCalledWith(
      'light',
      'turn_off',
      { entity_id: ['light.ceiling', 'light.kitchen_lamp'] },
      undefined,
      false,
    );
  });

  it('never touches a plug, a heater or a player', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));
    await wall.touch(lights(wall));

    const ids = (
      wall.callService.mock.calls as unknown as [string, string, { entity_id: string[] }][]
    ).flatMap((call) => call[2].entity_id);

    expect(ids.every((id) => id.startsWith('light.'))).toBe(true);
    expect(wall.callService.mock.calls.map((call) => (call as unknown as string[])[0])).toEqual([
      'light',
    ]);
  });

  it('asks nothing when no light is on', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));
    await wall.hass2({
      states: { ...wall.hass.states, ...states(entity('light.ceiling', 'off')) },
    });

    await wall.touch(lights(wall));

    expect(wall.callService).not.toHaveBeenCalled();
  });

  it('says « Sending… » until the lights are off, then goes quiet', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));
    await wall.touch(lights(wall));

    expect(lights(wall).shadowRoot!.querySelector('.word')!.textContent).toBe('Sending…');

    await wall.hass2({
      states: { ...wall.hass.states, ...states(entity('light.ceiling', 'off')) },
    });

    expect(lights(wall).shadowRoot!.querySelector('.word')!.textContent).toBe('');
  });

  it('says « Sending… » on the button that was pressed, and not on the one of the house', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));
    const word = (page: number) =>
      named(wall.pages()[page]!, 'All lights off').shadowRoot!.querySelector('.word')!.textContent;
    expect(wall.pages()).toHaveLength(3);

    await wall.touch(lights(wall));
    expect([word(0), word(2)]).toEqual(['Sending…', '']);

    await wall.hass2({
      states: { ...wall.hass.states, ...states(entity('light.ceiling', 'off')) },
    });
    await wall.touch(named(wall.pages()[2]!, 'All lights off'));

    expect(wall.callService).toHaveBeenCalledTimes(2);
    expect([word(0), word(2)]).toEqual(['', 'Sending…']);
  });

  it('says « No reply » when a light stays on', async () => {
    const wall = await panel(layout([LIVING, KITCHEN]));
    await wall.touch(lights(wall));

    await vi.advanceTimersByTimeAsync(5000);
    await wall.settle();

    expect(lights(wall).shadowRoot!.querySelector('.word')!.textContent).toBe('No reply');
  });

  it('does nothing in a room that has no area', async () => {
    const wall = await panel(
      layout([screen('living', 'Living room', [[place(0, 0, 'lights_off')]], { area_id: null })]),
    );

    await wall.touch(lights(wall));

    expect(wall.callService).not.toHaveBeenCalled();
  });
});
