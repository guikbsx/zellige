// @vitest-environment happy-dom
// « Maison » on the wall (specs/006-home-screens, FR-020 to FR-027): the cards of the square
// panel, the sections of a window that scrolls, the rooms that open over them, the slide, and
// the way back.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass, HassState } from '@zellige/shared/hass';
import type { Layout, Rooms, Screen } from '@zellige/shared/layout';
import type { HomeRoom } from '@zellige/shared/websocket/home-subscribe';

import { ZelligeWall } from '../src/zellige-wall';
import { entity, fakeHass, pointer, states, tile } from './fake';

const screen = (id: string, name: string, extra: Partial<Screen> = {}): Screen => ({
  id,
  name,
  area_ids: [id],
  mode: 'light',
  sleep_after: 600,
  header: { temperature: null, humidity: null, third: null },
  pages: [{ tiles: [tile('light.ceiling')] }],
  ...extra,
});

const LIVING = screen('salon', 'Salon');

const layout = (screens: Screen[] = [LIVING], home: Partial<Layout['home']> = {}): Layout => ({
  screens,
  home: { weather: null, tiles: [], ...home },
  settings: { color: '#FFE14D', icons: 'zellige' },
});

const ROOMS: Rooms = {
  areas: [
    { id: 'salon', name: 'Salon' },
    { id: 'kitchen', name: 'Cuisine' },
    { id: 'bedroom', name: 'Chambre' },
  ],
  lights: [
    { entity_id: 'light.ceiling', area_id: 'salon' },
    { entity_id: 'light.lamp', area_id: 'salon' },
    { entity_id: 'light.counter', area_id: 'kitchen' },
  ],
  covers: [{ entity_id: 'cover.blind', area_id: 'bedroom' }],
  players: [{ entity_id: 'media_player.speaker', area_id: 'salon' }],
  locks: [],
  openings: [{ entity_id: 'binary_sensor.window', area_id: 'kitchen' }],
  safety: [],
  alarms: [],
  cleaners: [],
  persons: ['person.alix', 'person.sam'],
  weather: ['weather.house'],
};

const device = (entity_id: string, size: 'small' | 'medium' = 'small') => ({ entity_id, size });

const HOME: HomeRoom[] = [
  {
    area_id: 'salon',
    name: 'Salon',
    temperature: 'sensor.salon',
    hidden: false,
    devices: [
      device('light.ceiling'),
      device('light.lamp'),
      device('media_player.speaker', 'medium'),
    ],
  },
  {
    area_id: 'kitchen',
    name: 'Cuisine',
    temperature: 'sensor.kitchen',
    hidden: false,
    devices: [device('light.counter'), device('climate.kitchen', 'medium')],
  },
  {
    area_id: 'bedroom',
    name: 'Chambre',
    temperature: null,
    hidden: false,
    devices: [device('cover.blind', 'medium')],
  },
  {
    area_id: 'attic',
    name: 'Grenier',
    temperature: null,
    hidden: true,
    devices: [device('light.attic')],
  },
];

const named = (id: string, name: string, state: string, extra: Record<string, unknown> = {}) =>
  entity(id, state, { friendly_name: name, ...extra });

const DEVICES: HassState[] = [
  named('light.ceiling', 'Salon Plafonnier', 'on', { supported_color_modes: ['onoff'] }),
  named('light.lamp', 'Salon Lampadaire', 'off', { supported_color_modes: ['onoff'] }),
  named('light.counter', 'Cuisine Plan de travail', 'off', { supported_color_modes: ['onoff'] }),
  named('media_player.speaker', 'Salon Enceinte', 'playing', { supported_features: 1 }),
  named('climate.kitchen', 'Cuisine Radiateur', 'heat', { temperature: 19, hvac_modes: ['heat'] }),
  named('cover.blind', 'Chambre Volet', 'closed', {
    supported_features: 15,
    device_class: 'blind',
  }),
  named('binary_sensor.window', 'Fenêtre', 'on', { device_class: 'window' }),
  entity('sensor.salon', '21.5'),
  entity('sensor.kitchen', '21'),
  named('person.alix', 'Alix', 'home'),
  named('person.sam', 'Sam', 'home'),
  entity('weather.house', 'partlycloudy', { temperature: 12 }),
  named('scene.night', 'Bonne nuit', '2027-01-01T00:00:00+00:00'),
];

/** The area of an entity is that of its name: how Home Assistant would say it. */
const AREAS: Record<string, string> = {
  'light.ceiling': 'Salon',
  'light.lamp': 'Salon',
  'light.counter': 'Cuisine',
  'media_player.speaker': 'Salon',
  'climate.kitchen': 'Cuisine',
  'cover.blind': 'Chambre',
};

async function panel(
  options: {
    document?: Layout;
    home?: HomeRoom[] | null;
    chosen?: string;
    size?: [number, number];
  } = {},
) {
  const feeds: Record<string, (event: unknown) => void> = {};
  const { hass, callService } = fakeHass(states(...DEVICES), {
    language: 'en',
    formatEntityState: (state) =>
      state.entity_id.startsWith('sensor.') ? `${state.state} °C` : `word ${state.state}`,
    formatEntityAttributeValue: (state, name) => `${state.attributes[name]} °C`,
    formatEntityName: (state, name) =>
      name[0]!.type === 'area'
        ? (AREAS[state.entity_id] ?? '')
        : (state.attributes.friendly_name as string),
    connection: {
      subscribeMessage: async (callback, message) => {
        feeds[message.type] = callback as (event: unknown) => void;
        return () => {};
      },
    },
  });
  localStorage.setItem('zellige.wall.screen', options.chosen ?? 'salon');
  const wall = new ZelligeWall();
  wall.hass = hass;
  if (options.size) {
    const [width, height] = options.size;
    wall.getBoundingClientRect = () => ({ width, height }) as DOMRect;
  }
  globalThis.document.body.append(wall);
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(0);
    await wall.updateComplete;
  };
  await settle();
  window.dispatchEvent(new Event('resize'));
  feeds['zellige/layout/subscribe']!({ layout: options.document ?? layout(), wall: 'abc' });
  feeds['zellige/rooms/subscribe']!(ROOMS);
  if (options.home !== null) feeds['zellige/home/subscribe']!({ rooms: options.home ?? HOME });
  await settle();
  const root = wall.shadowRoot!;
  const front = () =>
    root.querySelector<HTMLElement>('.view:not(.recede):not(.leave)') ?? root.host;
  const read = (selector: string) =>
    front().querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  const all = (selector: string) =>
    Array.from(front().querySelectorAll(selector), (one) =>
      one.textContent!.replace(/\s+/g, ' ').trim(),
    );
  const touch = async (element: Element) => {
    pointer(element, 'pointerdown');
    pointer(element, 'pointerup');
    await settle();
  };
  const button = (label: string) =>
    front().querySelector<HTMLButtonElement>(`button[aria-label^="${label}"]`)!;
  const press = async (label: string) => touch(button(label));
  const home = async () => press('Home');
  const tileNames = () =>
    Array.from(front().querySelectorAll('zellige-tile'), (one) =>
      one.shadowRoot!.querySelector('.name')?.textContent?.trim(),
    );
  const change = async (...next: HassState[]) => {
    wall.hass = { ...wall.hass!, states: { ...wall.hass!.states, ...states(...next) } } as Hass;
    await settle();
  };
  return {
    wall,
    root,
    feeds,
    callService,
    settle,
    read,
    all,
    front,
    touch,
    button,
    press,
    home,
    tileNames,
    change,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2027-01-04T20:10:00Z'));
  localStorage.clear();
  // Springs stand still and nothing slides, unless a test asks for it.
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});

afterEach(() => {
  globalThis.document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the way to « Maison »', () => {
  it('is a button on the screen of a room, and the arrow leads back', async () => {
    const wall = await panel();

    await wall.home();

    expect(wall.read('h1')).toBe('Home');
    expect(wall.button('Home')).toBeNull();
    await wall.press('Back to Salon');
    expect(wall.read('h1')).toBe('Salon');
  });

  it('is not on a screen without a room', async () => {
    const wall = await panel({ document: layout([screen('salon', 'Entrée', { area_ids: [] })]) });

    expect(wall.button('Home')).toBeNull();
  });

  it('is the screen of a panel that was given it, with the list offering it', async () => {
    const wall = await panel({ chosen: 'gone' });

    expect(
      Array.from(wall.root.querySelectorAll('.choice'), (one) => one.textContent!.trim()),
    ).toEqual(['Salon', 'Home']);
    wall.root.querySelectorAll<HTMLButtonElement>('.choice')[1]!.click();
    await wall.settle();

    expect(wall.read('h1')).toBe('Home');
    expect(localStorage.getItem('zellige.wall.screen')).toBe('_home');
    expect(wall.button('Back to')).toBeNull();
  });
});

describe('the cards of the square panel', () => {
  const cards = async (options: Parameters<typeof panel>[0] = {}) => {
    const wall = await panel(options);
    await wall.home();
    return wall;
  };

  it('say a room each, a hidden one left out, four to a page', async () => {
    const wall = await cards();

    expect(wall.all('.card-name')).toEqual(['Salon', 'Cuisine', 'Chambre']);
    expect(wall.all('.card-temp')).toEqual(['21.5°', '21°', '']);
    expect(wall.read('h1')).toBe('Home');
    expect(wall.read('.pill.weather')).toBe('12°');
  });

  it('turn sideways past four rooms, with a dot each page', async () => {
    const many = [0, 1, 2, 3, 4].map((at) => ({ ...HOME[0]!, area_id: `room${at}` }));
    const wall = await cards({ home: many });

    expect(wall.front().querySelectorAll('.summary')).toHaveLength(2);
    expect(wall.front().querySelectorAll('.dot')).toHaveLength(2);
  });

  it('say the lights in one button, which turns them off or on', async () => {
    const wall = await cards();
    expect(wall.all('.lights')).toEqual(['1 on', 'Off']);

    await wall.press('Salon: 1 on');
    expect(wall.callService).toHaveBeenLastCalledWith(
      'light',
      'turn_off',
      { entity_id: ['light.ceiling'] },
      undefined,
      false,
    );
    await wall.press('Cuisine: Off');
    expect(wall.callService).toHaveBeenLastCalledWith(
      'light',
      'turn_on',
      { entity_id: ['light.counter'] },
      undefined,
      false,
    );
  });

  it('say two lines at most, what is wrong first', async () => {
    const wall = await cards();
    const lines = Array.from(wall.front().querySelectorAll('.card'), (card) =>
      Array.from(card.querySelectorAll('.line'), (line) => line.textContent!.trim()),
    );

    expect(lines).toEqual([
      ['Music playing'],
      ['Window open', 'Radiateur 19°'],
      ['Volet word closed'],
    ]);
    expect(wall.front().querySelector('.line.warning')!.textContent!.trim()).toBe('Window open');
  });

  it('keep the row of « Maison », over the whole house', async () => {
    const wall = await cards({
      document: layout([LIVING], {
        actions: [{ kind: 'lights' }, { kind: 'entity', entity_id: 'scene.night' }],
      }),
    });

    expect(wall.all('.capsule')).toEqual(['All lights off', 'Bonne nuit']);
    await wall.press('All lights off');
    expect(wall.callService).toHaveBeenCalledWith(
      'light',
      'turn_off',
      { entity_id: ['light.ceiling'] },
      undefined,
      false,
    );
  });

  it('wait with « Loading… » until the rooms arrive', async () => {
    const wall = await cards({ home: null });

    expect(wall.read('.loading')).toBe('Loading…');
    expect(wall.front().querySelector('.card')).toBeNull();
  });
});

describe('a room opened from « Maison »', () => {
  it('is its screen, when one has it, with the arrow back to « Maison »', async () => {
    const wall = await panel({ document: layout([LIVING, screen('kitchen', 'La cuisine')]) });
    await wall.home();

    await wall.press('Open Cuisine');

    expect(wall.read('h1')).toBe('La cuisine');
    await wall.press('Back to Home');
    expect(wall.read('h1')).toBe('Home');
    await wall.press('Back to Salon');
    expect(wall.read('h1')).toBe('Salon');
  });

  it('is composed with its recommended devices when none has it', async () => {
    const wall = await panel();
    await wall.home();

    await wall.press('Open Chambre');

    expect(wall.read('h1')).toBe('Chambre');
    expect(wall.tileNames()).toEqual(['Volet']);
    // A wide tile with its buttons, and its own row.
    const moves = wall.front().querySelector('zellige-tile')!.shadowRoot!.querySelectorAll('.move');
    expect(moves).toHaveLength(3);
    expect(wall.button('Home')).toBeNull();
  });

  it('closes when the room is no longer in the house', async () => {
    const wall = await panel();
    await wall.home();
    await wall.press('Open Chambre');

    wall.feeds['zellige/home/subscribe']!({ rooms: HOME.slice(0, 2) });
    await wall.settle();

    expect(wall.read('h1')).toBe('Home');
  });

  it('comes back to its screen after the delay of sleep, or a minute without sleep', async () => {
    const wall = await panel({
      document: layout([screen('salon', 'Salon', { sleep_after: null })]),
    });
    await wall.home();
    await wall.press('Open Chambre');

    await vi.advanceTimersByTimeAsync(59_000);
    await wall.settle();
    expect(wall.read('h1')).toBe('Chambre');
    await vi.advanceTimersByTimeAsync(2000);
    await wall.settle();

    expect(wall.read('h1')).toBe('Salon');
    expect(wall.root.querySelector('.sleep')).toBeNull();
  });
});

describe('the sections of a window that scrolls', () => {
  const sections = async (size: [number, number] = [800, 1280], chosen = '_home') => {
    const wall = await panel({ size, chosen });
    return wall;
  };

  it('are the view of a panel given « Maison » in a window that is not a small square', async () => {
    for (const size of [
      [800, 1280],
      [390, 844],
      [1280, 800],
      [1000, 1000],
    ] as const) {
      const wall = await sections([...size]);
      expect(wall.front().querySelector('.sections'), size.join('x')).not.toBeNull();
      wall.wall.remove();
    }
    const square = await sections([480, 480]);
    expect(square.front().querySelector('.sections')).toBeNull();
    expect(square.front().querySelector('.card')).not.toBeNull();
  });

  it('are those of « Maison » opened from a screen that is not square', async () => {
    const wall = await panel({
      size: [480, 480],
      document: layout([screen('salon', 'Salon', { format: 'portrait' })]),
    });

    await wall.home();

    expect(wall.front().querySelector('.sections')).not.toBeNull();
  });

  it('have a title a room, their devices, and nothing to slide (FR-023, SC-006)', async () => {
    const wall = await sections();

    expect(wall.all('.room-name')).toEqual(['Salon', 'Cuisine', 'Chambre']);
    expect(wall.all('.room-warning')).toEqual(['', 'Window open', '']);
    expect(wall.read('.aside')).toBe('Alix and Sam are home');
    const tiles = Array.from(wall.front().querySelectorAll('zellige-tile'));
    expect(tiles.every((one) => one.hasAttribute('scrolls'))).toBe(true);
    expect(tiles.map((one) => one.getAttribute('style'))).toContain('grid-column:span 2');
    for (const one of tiles) {
      const root = one.shadowRoot!;
      expect(root.querySelector('.handle, .move, .fill')).toBeNull();
    }
    // The room is said by the title, not on each of its devices.
    expect(wall.tileNames().slice(0, 3)).toEqual(['Plafonnier', 'Lampadaire', 'Enceinte']);
    // A finger that goes up a tile moves the page, and sends nothing.
    const main = tiles[0]!.shadowRoot!.querySelector('.main')!;
    pointer(main, 'pointerdown', 40, 200);
    pointer(main, 'pointermove', 40, 80);
    pointer(main, 'pointerup', 40, 80);
    await wall.settle();
    expect(wall.callService).not.toHaveBeenCalled();
  });

  it('act at a tap, open the full screen at a long press, and the room by its title', async () => {
    const wall = await sections();
    const tile = () => wall.front().querySelector('zellige-tile')!.shadowRoot!;

    await wall.touch(tile().querySelector('.main')!);
    expect(wall.callService).toHaveBeenCalledWith(
      'light',
      'turn_off',
      { entity_id: 'light.ceiling' },
      undefined,
      false,
    );
    pointer(tile().querySelector('.main')!, 'pointerdown');
    await vi.advanceTimersByTimeAsync(600);
    pointer(tile().querySelector('.main')!, 'pointerup');
    await wall.settle();
    expect(wall.root.querySelector('zellige-sheet')).not.toBeNull();

    (wall.wall as unknown as { open: undefined }).open = undefined;
    await wall.settle();
    await wall.press('Open Cuisine');
    expect(wall.read('h1')).toBe('Cuisine');
    expect(wall.front().querySelector('.round.back')).not.toBeNull();
  });
});

describe('the slide (FR-025)', () => {
  it('keeps both views while it goes, then the new one only', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const wall = await panel();

    await wall.home();

    const views = () => Array.from(wall.root.querySelectorAll('.view'), (one) => one.className);
    expect(views()).toEqual(['view recede', 'view enter']);
    await vi.advanceTimersByTimeAsync(700);
    await wall.settle();
    expect(views()).toEqual(['view']);

    await wall.press('Back to Salon');
    expect(views()).toEqual(['view return', 'view leave']);
    wall.root.querySelector('.view.return')!.dispatchEvent(new Event('animationend'));
    await wall.settle();
    expect(views()).toEqual(['view']);
    expect(wall.read('h1')).toBe('Salon');
  });

  it('moves nothing when the device asks for less motion', async () => {
    const wall = await panel();

    await wall.home();

    expect(wall.root.querySelectorAll('.view')).toHaveLength(1);
    expect(wall.wall.shadowRoot!.querySelector('.view')!.className).toBe('view');
  });
});
