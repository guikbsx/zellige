// @vitest-environment happy-dom
// A panel that was deleted or sent back to the list of screens (specs/006-home-screens,
// FR-050, FR-051): what it learns from `zellige/panels/follow`, and what it does.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Layout, Screen } from '@zellige/shared/layout';

import { ZelligeWall } from '../src/zellige-wall';
import { entity, fakeHass, states, tile } from './fake';

const KEY = 'zellige.wall.screen';

const screen: Screen = {
  id: 'living',
  name: 'Living room',
  area_ids: ['living'],
  mode: 'light',
  sleep_after: 60,
  header: { temperature: null, humidity: null, third: null },
  pages: [{ tiles: [tile('light.ceiling')] }],
};

const layout: Layout = {
  screens: [screen],
  home: { weather: null, tiles: [] },
  settings: { color: '#FFE14D', icons: 'zellige' },
};

type Ask = Record<string, unknown>;

async function panel() {
  const feeds: Record<string, (event: unknown) => void> = {};
  const messages: Ask[] = [];
  const asked: Ask[] = [];
  const callWS = vi.fn(async (message: Ask) => {
    asked.push(message);
    return null;
  }) as unknown as NonNullable<Hass['callWS']>;
  const { hass } = fakeHass(states(entity('light.ceiling', 'on')), {
    language: 'en',
    callWS,
    connection: {
      subscribeMessage: async (callback, message) => {
        messages.push(message as Ask);
        feeds[message.type] = callback as (event: unknown) => void;
        return () => {};
      },
    },
  });
  localStorage.setItem(KEY, 'living');
  const wall = new ZelligeWall();
  wall.hass = hass;
  document.body.append(wall);
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(0);
    await wall.updateComplete;
  };
  await settle();
  feeds['zellige/layout/subscribe']!({ layout, wall: 'abc' });
  await settle();
  const root = wall.shadowRoot!;
  const read = (selector: string) =>
    root.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  const state = async (value: string) => {
    feeds['zellige/panels/follow']!({ state: value });
    await settle();
  };
  const pings = () => asked.filter((one) => one['type'] === 'zellige/panels/ping');
  return { wall, root, messages, asked, read, state, pings, settle };
}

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

describe('what a panel follows', () => {
  it('is its own state, under the identifier it drew', async () => {
    const wall = await panel();

    const follow = wall.messages.find((one) => one['type'] === 'zellige/panels/follow')!;
    expect(follow['panel_id']).toBe(localStorage.getItem('zellige.wall.panel'));
  });

  it('changes nothing while it says linked', async () => {
    const wall = await panel();

    await wall.state('linked');

    expect(wall.read('h1')).toBe('Living room');
    expect(localStorage.getItem(KEY)).toBe('living');
  });
});

describe('a panel that was deleted', () => {
  it('says so and forgets its screen, with a button to plug it back', async () => {
    const wall = await panel();

    await wall.state('deleted');

    expect(wall.read('.removed h1')).toBe('Panel deleted');
    expect(wall.read('.removed p')).toBe('It no longer shows any screen.');
    expect(wall.read('.replug')).toBe('Connect it again');
    expect(wall.root.querySelector('zellige-page')).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('is plugged back at the button, and then offers the list of screens', async () => {
    const wall = await panel();
    await wall.state('deleted');

    wall.root.querySelector<HTMLButtonElement>('.replug')!.click();
    await wall.settle();
    expect(wall.asked).toContainEqual({
      type: 'zellige/panels/restore',
      panel_id: localStorage.getItem('zellige.wall.panel'),
    });
    await wall.state('linked');

    expect(wall.read('h1')).toBe('Choose a screen');
  });

  it('wakes to say it when it was asleep', async () => {
    const wall = await panel();
    await vi.advanceTimersByTimeAsync(61_000);
    await wall.settle();
    expect(wall.root.querySelector('.sleep')).not.toBeNull();

    await wall.state('deleted');

    expect(wall.root.querySelector('.sleep')).toBeNull();
  });
});

describe('a panel that was sent back to the list', () => {
  it('forgets its screen, shows the list and says it shows none, at once', async () => {
    const wall = await panel();
    wall.asked.length = 0;

    await wall.state('dissociated');

    expect(wall.read('h1')).toBe('Choose a screen');
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(wall.pings().map((one) => one['screen_id'])).toContain(null);
  });

  it('says so again when it already showed the list', async () => {
    const wall = await panel();
    await wall.state('dissociated');
    wall.asked.length = 0;

    await wall.state('dissociated');

    expect(wall.pings().map((one) => one['screen_id'])).toEqual([null]);
  });

  it('keeps the screen chosen afterwards', async () => {
    const wall = await panel();
    await wall.state('dissociated');

    wall.root.querySelector<HTMLButtonElement>('.choice')!.click();
    await wall.settle();

    expect(localStorage.getItem(KEY)).toBe('living');
    expect(wall.read('h1')).toBe('Living room');
  });
});

describe('a wall opened on an address', () => {
  it('follows nothing: it is a look, not a panel', async () => {
    const messages: Ask[] = [];
    const { hass } = fakeHass(
      {},
      {
        callWS: vi.fn() as unknown as NonNullable<Hass['callWS']>,
        connection: {
          subscribeMessage: async (_callback, message) => {
            messages.push(message as Ask);
            return () => {};
          },
        },
      },
    );
    const wall = new ZelligeWall();
    wall.hass = hass;
    wall.route = { path: '/living' };
    document.body.append(wall);
    await vi.advanceTimersByTimeAsync(0);
    await wall.updateComplete;

    expect(messages.map((one) => one['type'])).not.toContain('zellige/panels/follow');
  });
});
