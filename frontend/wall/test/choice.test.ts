// @vitest-environment happy-dom
// A panel learns its screen on the spot and keeps it (FR-026, FR-027).
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Layout, Screen } from '@zellige/shared/layout';

import { ZelligeWall } from '../src/zellige-wall';
import { entity, fakeHass, pointer, states, tile } from './fake';

const KEY = 'zellige.wall.screen';

const screen = (id: string, name: string): Screen => ({
  id,
  name,
  area_id: id,
  mode: 'light',
  sleep_after: 60,
  header: { temperature: null, humidity: null, third: null },
  pages: [{ tiles: [tile(`light.${id}`)] }],
});

const layout = (...screens: Screen[]): Layout => ({
  screens,
  home: { weather: null, tiles: [] },
  settings: { color: '#FFE14D', icons: 'zellige' },
});

const LIVING = screen('living', 'Living room');
const KITCHEN = screen('kitchen', 'Kitchen');

/** A panel, on a Home Assistant that gives it the screens in `document`. */
async function panel(document: Layout) {
  const feeds: Record<string, (event: unknown) => void> = {};
  const { hass, callService } = fakeHass(
    states(entity('light.living', 'on'), entity('light.kitchen', 'off')),
    {
      language: 'en',
      user: { is_admin: false },
      callWS: vi.fn() as unknown as NonNullable<Hass['callWS']>,
      connection: {
        subscribeMessage: async (callback, message) => {
          feeds[message.type] = callback as (event: unknown) => void;
          return () => {};
        },
      },
    },
  );
  const wall = new ZelligeWall();
  wall.hass = hass;
  globalThis.document.body.append(wall);
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(0);
    await wall.updateComplete;
  };
  await settle();
  const send = async (next: Layout) => {
    feeds['zellige/layout/subscribe']!({ layout: next, wall: 'abc' });
    await settle();
  };
  await send(document);
  const root = wall.shadowRoot!;
  const read = (selector: string) => root.querySelector(selector)?.textContent?.trim();
  const choices = () => Array.from(root.querySelectorAll<HTMLButtonElement>('.choice'));
  const names = () => choices().map((button) => button.textContent!.trim());
  const touch = async (name: string) => {
    choices()
      .find((button) => button.textContent!.includes(name))!
      .click();
    await settle();
  };
  const holdTitle = async (for_ = 600) => {
    const title = root.querySelector('header .title')!;
    pointer(title, 'pointerdown');
    await vi.advanceTimersByTimeAsync(for_);
    pointer(title, 'pointerup');
    await settle();
  };
  return { wall, hass, callService, send, settle, read, choices, names, touch, holdTitle, root };
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
});

afterEach(() => {
  globalThis.document.body.replaceChildren();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a panel that has no screen yet', () => {
  it('waits with the time and offers the screens that exist', async () => {
    const wall = await panel(layout(LIVING, KITCHEN));

    expect(wall.read('h1')).toBe('Choose a screen');
    expect(wall.read('.state')).toBe('Touch the one this panel should show.');
    expect(wall.read('.clock')).toMatch(/\d/);
    expect(wall.names()).toEqual(['Living room', 'Kitchen']);
    expect(wall.root.querySelectorAll('zellige-tile')).toHaveLength(0);
  });

  it('offers the list even when there is only one screen', async () => {
    const wall = await panel(layout(LIVING));

    expect(wall.names()).toEqual(['Living room']);
    expect(wall.root.querySelectorAll('zellige-tile')).toHaveLength(0);
  });

  it('says so when no screen exists yet', async () => {
    const wall = await panel(layout());

    expect(wall.read('h1')).toBe('Waiting for a screen');
    expect(wall.read('.waiting')).toBe('No screen has been created yet.');
    expect(wall.choices()).toHaveLength(0);
  });

  it('offers a screen created later, without being touched', async () => {
    const wall = await panel(layout());

    await wall.send(layout(LIVING));

    expect(wall.names()).toEqual(['Living room']);
  });
});

describe('choosing a screen', () => {
  it('shows it, and keeps the choice on the panel', async () => {
    const wall = await panel(layout(LIVING, KITCHEN));

    await wall.touch('Kitchen');

    expect(wall.read('h1')).toBe('Kitchen');
    expect(wall.root.querySelectorAll('zellige-tile')).toHaveLength(1);
    expect(localStorage.getItem(KEY)).toBe('kitchen');
  });

  it('shows it again after a restart, with an account that cannot write', async () => {
    const first = await panel(layout(LIVING, KITCHEN));
    await first.touch('Kitchen');
    globalThis.document.body.replaceChildren();

    const second = await panel(layout(LIVING, KITCHEN));

    expect(second.read('h1')).toBe('Kitchen');
    expect(second.choices()).toHaveLength(0);
  });

  it('writes nothing to Home Assistant but the signal of the panel, neither the choice nor anything else', async () => {
    const wall = await panel(layout(LIVING, KITCHEN));

    await wall.touch('Living room');
    await wall.holdTitle();
    await wall.touch('Kitchen');

    expect(wall.callService).not.toHaveBeenCalled();
    // The signal that says the panel is there is the one thing the wall sends (R14).
    const asked = vi.mocked(wall.hass.callWS!).mock.calls.map((call) => call[0].type);
    expect(asked.filter((type) => type !== 'zellige/panels/ping')).toEqual([]);
  });

  it('gives two panels two screens', async () => {
    const one = await panel(layout(LIVING, KITCHEN));
    await one.touch('Living room');
    const first = localStorage.getItem(KEY);
    localStorage.clear();
    globalThis.document.body.replaceChildren();
    const two = await panel(layout(LIVING, KITCHEN));
    await two.touch('Kitchen');

    expect([first, localStorage.getItem(KEY)]).toEqual(['living', 'kitchen']);
  });
});

describe('a screen that has gone', () => {
  it('sends the panel back to the list, not to another screen', async () => {
    localStorage.setItem(KEY, 'kitchen');
    const wall = await panel(layout(LIVING, KITCHEN));
    expect(wall.read('h1')).toBe('Kitchen');

    await wall.send(layout(LIVING));

    expect(wall.read('h1')).toBe('Choose a screen');
    expect(wall.names()).toEqual(['Living room']);
  });

  it('is an unknown screen from the start when the panel remembers a stranger', async () => {
    localStorage.setItem(KEY, 'attic');

    const wall = await panel(layout(LIVING));

    expect(wall.read('h1')).toBe('Choose a screen');
  });
});

describe('the name of the room', () => {
  beforeEach(() => localStorage.setItem(KEY, 'living'));

  it('brings the list back when it is held, with the current screen marked', async () => {
    const wall = await panel(layout(LIVING, KITCHEN));
    expect(wall.read('h1')).toBe('Living room');

    await wall.holdTitle();

    expect(wall.read('h1')).toBe('Choose a screen');
    expect(wall.names()).toEqual(['Living room', 'Kitchen']);
    const current = wall.choices().filter((button) => button.getAttribute('aria-current'));
    expect(current.map((button) => button.textContent!.trim())).toEqual(['Living room']);
  });

  it('does nothing when it is only touched', async () => {
    const wall = await panel(layout(LIVING, KITCHEN));

    await wall.holdTitle(100);

    expect(wall.read('h1')).toBe('Living room');
    expect(wall.choices()).toHaveLength(0);
  });

  it('goes back to the screen when its own row is touched', async () => {
    const wall = await panel(layout(LIVING, KITCHEN));
    await wall.holdTitle();

    await wall.touch('Living room');

    expect(wall.read('h1')).toBe('Living room');
    expect(localStorage.getItem(KEY)).toBe('living');
  });

  it('changes the screen of the panel when another row is touched', async () => {
    const wall = await panel(layout(LIVING, KITCHEN));
    await wall.holdTitle();

    await wall.touch('Kitchen');

    expect(wall.read('h1')).toBe('Kitchen');
    expect(localStorage.getItem(KEY)).toBe('kitchen');
  });

  it('shows the screen again after the list when the panel is restarted', async () => {
    const wall = await panel(layout(LIVING, KITCHEN));
    await wall.holdTitle();
    globalThis.document.body.replaceChildren();

    const again = await panel(layout(LIVING, KITCHEN));

    expect(again.read('h1')).toBe('Living room');
    expect(wall.wall.isConnected).toBe(false);
  });

  it('closes a full screen that was open', async () => {
    const wall = await panel(layout(LIVING, KITCHEN));
    await wall.holdTitle();

    expect(wall.root.querySelector('zellige-sheet')).toBeNull();
  });
});

describe('a browser that keeps nothing', () => {
  it('still lets the panel choose, for as long as the page lives', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    const wall = await panel(layout(LIVING, KITCHEN));
    expect(wall.names()).toEqual(['Living room', 'Kitchen']);

    await wall.touch('Kitchen');

    expect(wall.read('h1')).toBe('Kitchen');
    expect(wall.choices()).toHaveLength(0);

    await wall.holdTitle();
    await wall.touch('Living room');

    expect(wall.read('h1')).toBe('Living room');
  });
});
