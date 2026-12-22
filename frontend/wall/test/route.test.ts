// @vitest-environment happy-dom
// The wall opened on the address of a screen, `/zellige_wall/<id>`: a look at that screen that
// leaves what the panel remembers as it was (contracts/wall.md, 3; research.md, R15).
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Layout, Screen, Tile } from '@zellige/shared/layout';
import { screenInAddress } from '@zellige/shared/parent';

import { askedScreen, screenOfRoute } from '../src/address';
import { ZelligeWall } from '../src/zellige-wall';
import { entity, fakeHass, pointer, states, tile } from './fake';

vi.mock('@zellige/shared/parent', async (original) => ({
  ...(await original<typeof import('@zellige/shared/parent')>()),
  screenInAddress: vi.fn(() => null),
}));

const KEY = 'zellige.wall.screen';

const place = (col: number, row: number, kind: Tile['kind'], extra: Partial<Tile> = {}): Tile => ({
  col,
  row,
  size: kind === 'screen' ? 'medium' : 'small',
  kind,
  ...extra,
});

const screen = (id: string, name: string, tiles: Tile[]): Screen => ({
  id,
  name,
  area_id: id,
  mode: 'light',
  sleep_after: 60,
  header: { temperature: null, humidity: null, third: null },
  pages: [{ tiles }],
});

const LIVING = screen('living', 'Living room', [tile('light.ceiling')]);
const KITCHEN = screen('kitchen', 'Kitchen', [tile('light.kitchen_lamp')]);

const layout = (screens: Screen[] = [LIVING, KITCHEN]): Layout => ({
  screens,
  home: {
    weather: null,
    tiles: [
      place(0, 0, 'screen', { screen_id: 'living' }),
      place(2, 0, 'screen', { screen_id: 'kitchen' }),
    ],
  },
  settings: { color: '#FFE14D', icons: 'zellige' },
});

const DEVICES = states(
  entity('light.ceiling', 'on', { friendly_name: 'Ceiling', supported_color_modes: ['onoff'] }),
  entity('light.kitchen_lamp', 'on', {
    friendly_name: 'Counter',
    supported_color_modes: ['onoff'],
  }),
);

/** `route` is what Home Assistant puts on the element; `kept` what the panel had remembered. */
async function panel(options: { route?: unknown; kept?: string; screens?: Screen[] } = {}) {
  const feeds: Record<string, (event: unknown) => void> = {};
  const { hass, callService } = fakeHass(DEVICES, {
    language: 'en',
    formatEntityState: (state) => `word ${state.state}`,
    connection: {
      subscribeMessage: async (callback, message) => {
        feeds[message.type] = callback as (event: unknown) => void;
        return () => {};
      },
    },
  });
  if (options.kept) localStorage.setItem(KEY, options.kept);
  const wall = new ZelligeWall();
  wall.hass = hass;
  if ('route' in options) wall.route = options.route;
  document.body.append(wall);
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(0);
    await wall.updateComplete;
  };
  await settle();
  const send = async (screens = options.screens ?? [LIVING, KITCHEN]) => {
    feeds['zellige/layout/subscribe']!({ layout: layout(screens), wall: 'abc' });
    await settle();
  };
  await send();
  const root = wall.shadowRoot!;
  const read = (selector: string) => root.querySelector(selector)?.textContent?.trim();
  const goTo = async (route: unknown) => {
    wall.route = route;
    await settle();
  };
  return { wall, root, callService, settle, send, read, goTo };
}

const writes = () => vi.spyOn(Storage.prototype, 'setItem');

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  vi.mocked(screenInAddress).mockReturnValue(null);
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the address of a screen', () => {
  it('opens the screen it names, whatever the panel had kept', async () => {
    const wall = await panel({
      route: { prefix: '/zellige_wall', path: '/kitchen' },
      kept: 'living',
    });

    expect(wall.read('h1')).toBe('Kitchen');
  });

  it('takes a trailing slash for nothing', async () => {
    const wall = await panel({ route: { prefix: '/zellige_wall', path: '/kitchen/' } });

    expect(wall.read('h1')).toBe('Kitchen');
  });

  it('writes nothing in the storage of the panel, and leaves what it kept', async () => {
    const set = writes();
    const wall = await panel({
      route: { prefix: '/zellige_wall', path: '/kitchen' },
      kept: 'living',
    });

    expect(wall.read('h1')).toBe('Kitchen');
    expect(set).not.toHaveBeenCalled();
    expect(localStorage.getItem(KEY)).toBe('living');
  });

  it('writes nothing either to a panel that kept nothing', async () => {
    const set = writes();
    await panel({ route: { prefix: '/zellige_wall', path: '/kitchen' } });

    expect(set).not.toHaveBeenCalled();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('writes nothing when a room is visited, and when the person comes back', async () => {
    const set = writes();
    const wall = await panel({ route: { prefix: '/zellige_wall', path: '/kitchen' } });
    const stage = wall.root.querySelector<HTMLElement>('.stage')!;

    // The page « Maison », and the tile of the other room on it.
    pointer(stage, 'pointerdown', 240, 240);
    await vi.advanceTimersByTimeAsync(100);
    pointer(stage, 'pointermove', 40, 240);
    pointer(stage, 'pointerup', 40, 240);
    await wall.settle();
    const front = Array.from(wall.root.querySelectorAll<HTMLElement>('.page')).find(
      (page) => page.style.visibility !== 'hidden',
    )!;
    expect(front.querySelector('h1')!.textContent).toBe('Home');
    const main = front.querySelector('zellige-tile')!.shadowRoot!.querySelector('.main')!;
    pointer(main, 'pointerdown');
    pointer(main, 'pointerup');
    await wall.settle();
    expect(wall.read('h1')).toBe('Living room');
    wall.root.querySelector<HTMLButtonElement>('.pill.back')!.click();
    await wall.settle();

    expect(wall.read('h1')).toBe('Kitchen');
    expect(set).not.toHaveBeenCalled();
  });

  it('offers no list of screens to touch: a long press on the name brings nothing', async () => {
    const wall = await panel({ route: { prefix: '/zellige_wall', path: '/kitchen' } });
    const title = wall.root.querySelector('header .title')!;

    pointer(title, 'pointerdown');
    await vi.advanceTimersByTimeAsync(600);
    pointer(title, 'pointerup');
    await wall.settle();

    expect(wall.root.querySelectorAll('.choice')).toHaveLength(0);
    expect(wall.read('h1')).toBe('Kitchen');
  });

  it('says it is a look and no panel: nothing for the signal of presence to send', async () => {
    const wall = await panel({ route: { prefix: '/zellige_wall', path: '/kitchen' } });

    expect(wall.wall.openedByAddress).toBe(true);
  });
});

describe('an address that names no screen the panel has', () => {
  it('gives the waiting screen, with no list of screens to touch', async () => {
    const wall = await panel({
      route: { prefix: '/zellige_wall', path: '/attic' },
      kept: 'living',
    });

    expect(wall.read('h1')).toBe('Waiting for a screen');
    expect(wall.root.querySelectorAll('.choice')).toHaveLength(0);
    expect(wall.root.querySelectorAll('.page')).toHaveLength(0);
  });

  it('writes nothing, and the touch of the title chooses nothing', async () => {
    const set = writes();
    const wall = await panel({
      route: { prefix: '/zellige_wall', path: '/attic' },
      kept: 'living',
    });
    const title = wall.root.querySelector('header .title')!;

    pointer(title, 'pointerdown');
    await vi.advanceTimersByTimeAsync(600);
    pointer(title, 'pointerup');
    await wall.settle();

    expect(set).not.toHaveBeenCalled();
    expect(wall.root.querySelectorAll('.choice')).toHaveLength(0);
  });

  it('is what a screen that is deleted while shown comes to', async () => {
    const wall = await panel({ route: { prefix: '/zellige_wall', path: '/kitchen' } });
    expect(wall.read('h1')).toBe('Kitchen');

    await wall.send([LIVING]);

    expect(wall.read('h1')).toBe('Waiting for a screen');
    expect(wall.root.querySelectorAll('.choice')).toHaveLength(0);
  });

  it('shows the screen once it exists', async () => {
    const wall = await panel({
      route: { prefix: '/zellige_wall', path: '/kitchen' },
      screens: [LIVING],
    });
    expect(wall.read('h1')).toBe('Waiting for a screen');

    await wall.send([LIVING, KITCHEN]);

    expect(wall.read('h1')).toBe('Kitchen');
  });
});

describe('an address that names none', () => {
  it.each([
    ['no route at all', undefined],
    ['an empty path', { prefix: '/zellige_wall', path: '' }],
    ['the root', { prefix: '/zellige_wall', path: '/' }],
    ['a route that is not one', 'kitchen'],
    ['a path that is not text', { prefix: '/zellige_wall', path: 7 }],
  ])('opens what the panel kept, as before (%s)', async (_name, route) => {
    const set = writes();
    const wall = await panel({ route, kept: 'living' });

    expect(wall.read('h1')).toBe('Living room');
    expect(wall.wall.openedByAddress).toBe(false);
    expect(set).not.toHaveBeenCalled();
  });

  it('gives the list of screens to a panel that kept none, as before', async () => {
    const wall = await panel({ route: { prefix: '/zellige_wall', path: '' } });

    expect(wall.read('h1')).toBe('Choose a screen');
    expect(wall.root.querySelectorAll('.choice')).toHaveLength(2);
  });

  it('still lets the panel choose, and keeps what it chose', async () => {
    const wall = await panel({ route: { prefix: '/zellige_wall', path: '' } });

    wall.root.querySelectorAll<HTMLButtonElement>('.choice')[1]!.click();
    await wall.settle();

    expect(wall.read('h1')).toBe('Kitchen');
    expect(localStorage.getItem(KEY)).toBe('kitchen');
  });
});

describe('the address changes while the wall is open', () => {
  it('shows the other screen, on its first page', async () => {
    const wall = await panel({ route: { prefix: '/zellige_wall', path: '/kitchen' } });

    await wall.goTo({ prefix: '/zellige_wall', path: '/living' });

    expect(wall.read('h1')).toBe('Living room');
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('goes back to what the panel kept when the address no longer names a screen', async () => {
    const wall = await panel({
      route: { prefix: '/zellige_wall', path: '/kitchen' },
      kept: 'living',
    });

    await wall.goTo({ prefix: '/zellige_wall', path: '' });

    expect(wall.read('h1')).toBe('Living room');
    expect(wall.wall.openedByAddress).toBe(false);
  });
});

describe('the screen asked for in the query of the address (the way back)', () => {
  it('opens the screen it names, and writes nothing', async () => {
    const set = writes();
    vi.mocked(screenInAddress).mockReturnValue('kitchen');

    const wall = await panel({ route: { prefix: '/zellige_wall', path: '' }, kept: 'living' });

    expect(wall.read('h1')).toBe('Kitchen');
    expect(wall.wall.openedByAddress).toBe(true);
    expect(set).not.toHaveBeenCalled();
  });

  it('opens it for a wall that Home Assistant gave no route at all', async () => {
    vi.mocked(screenInAddress).mockReturnValue('kitchen');

    const wall = await panel({ kept: 'living' });

    expect(wall.read('h1')).toBe('Kitchen');
  });

  it('gives way to the path of the route, when both name a screen', async () => {
    vi.mocked(screenInAddress).mockReturnValue('living');

    const wall = await panel({ route: { prefix: '/zellige_wall', path: '/kitchen' } });

    expect(wall.read('h1')).toBe('Kitchen');
  });
});

describe('what is read of the route', () => {
  it('is the first part of the path', () => {
    expect(screenOfRoute({ path: '/kitchen' })).toBe('kitchen');
    expect(screenOfRoute({ path: 'kitchen' })).toBe('kitchen');
    expect(screenOfRoute({ path: '/kitchen/other' })).toBe('kitchen');
  });

  it('is nothing for what is not a path', () => {
    expect(screenOfRoute(null)).toBeNull();
    expect(screenOfRoute({})).toBeNull();
    expect(screenOfRoute({ path: '//' })).toBeNull();
  });

  it('comes before the query of the address', () => {
    vi.mocked(screenInAddress).mockReturnValue('living');

    expect(askedScreen({ path: '/kitchen' })).toBe('kitchen');
    expect(askedScreen({ path: '' })).toBe('living');
  });
});
