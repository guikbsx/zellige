// @vitest-environment happy-dom
// What the wall says of the page in front and of its sleep, for the device of its screen
// (tasks.md, T185; research.md, R21): `1` to `5`, `home`, nothing when the panel is not on the
// pages of its own screen, and whether the panel is dark.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Layout, Screen } from '@zellige/shared/layout';

import { Presence, SIGNAL_EVERY } from '../src/presence';
import { entity, pointer, tile } from './fake';
import { mountWall } from './mount';

vi.mock('@zellige/shared/parent', () => ({ reloadPage: vi.fn(), screenInAddress: () => null }));

type Ask = { type: string; page?: string | null; asleep?: boolean };

function server() {
  const asked: Ask[] = [];
  const callWS = vi.fn(async (message: Record<string, unknown>) => {
    asked.push(message as unknown as Ask);
    return null;
  }) as unknown as NonNullable<Hass['callWS']>;
  return { asked, callWS };
}

const pings = (asked: Ask[]) => asked.filter((one) => one.type === 'zellige/panels/ping');
const lastPing = (asked: Ask[]) => {
  const sent = pings(asked);
  return sent[sent.length - 1]!;
};

const screen = (id: string, name: string, pages: number): Screen => ({
  id,
  name,
  area_id: id,
  mode: 'light',
  sleep_after: 60,
  header: { temperature: null, humidity: null, third: null },
  pages: Array.from({ length: pages }, () => ({ tiles: [tile('light.ceiling')] })),
});

const layoutOf = (screens: Screen[]): Layout => ({
  screens,
  home: { weather: null, tiles: [] },
  settings: { color: '#FFE14D', icons: 'zellige' },
});

async function mount(pages: number) {
  const home_ = server();
  const shown = await mountWall([entity('light.ceiling', 'on')], [], { callWS: home_.callWS });
  // What Home Assistant puts on the element of a panel, besides `hass` (B-02).
  shown.wall.narrow = false;
  shown.wall.route = { prefix: '/zellige_wall', path: '' };
  shown.wall.panel = { config: { version: '0.0.0' } };
  await shown.send(
    layoutOf([screen('living', 'Living room', pages), screen('kitchen', 'Kitchen', 2)]),
  );
  const goTo = async (index: number) => {
    (shown.wall as unknown as { goTo(index: number, now: boolean): void }).goTo(index, true);
    await shown.settle();
  };
  return { ...shown, ...home_, goTo };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2027-01-04T10:04:00Z'));
  localStorage.clear();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('the page in front', () => {
  it('is the first one when the screens come', async () => {
    const wall = await mount(3);

    expect(lastPing(wall.asked)).toMatchObject({ page: '1', asleep: false });
  });

  it('follows the finger from one page to the next, by number', async () => {
    const wall = await mount(3);

    await wall.goTo(1);
    expect(lastPing(wall.asked).page).toBe('2');
    await wall.goTo(2);
    expect(lastPing(wall.asked).page).toBe('3');
  });

  it('is said at once, not at the next signal', async () => {
    const wall = await mount(3);
    wall.asked.length = 0;

    await wall.goTo(1);

    expect(pings(wall.asked)).toHaveLength(1);
  });

  it('is `home` while « Home » is in front, and the page left once back', async () => {
    const wall = await mount(2);
    await wall.goTo(1);

    (wall.wall as unknown as { push(view: { kind: 'house' }): void }).push({ kind: 'house' });
    await wall.settle();
    expect(lastPing(wall.asked)).toMatchObject({ screen_id: 'living', page: 'home' });

    (wall.wall as unknown as { back(): void }).back();
    await wall.settle();
    expect(lastPing(wall.asked).page).toBe('2');
  });

  it('is `home` on a panel given « Home » as its screen', async () => {
    const wall = await mount(2);

    (wall.wall as unknown as { choose(id: string): void }).choose('_home');
    await wall.settle();

    expect(lastPing(wall.asked)).toMatchObject({ screen_id: '_home', page: 'home' });
  });

  it('is nothing while the panel visits another room, and comes back with it', async () => {
    const wall = await mount(3);
    await wall.goTo(1);

    (wall.wall as unknown as { visit(id: string): void }).visit('kitchen');
    await wall.settle();
    expect(lastPing(wall.asked)).toMatchObject({ screen_id: 'living', page: null });

    (wall.wall as unknown as { back(): void }).back();
    await wall.settle();
    // The page the room was opened from.
    expect(lastPing(wall.asked).page).toBe('2');
  });

  it('is nothing while the list of screens is shown', async () => {
    const wall = await mount(3);

    (wall.wall as unknown as { pick(): void }).pick();
    await wall.settle();

    expect(lastPing(wall.asked).page).toBeNull();
  });

  it('is nothing when the panel has kept no screen', async () => {
    const home = server();
    const presence = new Presence();

    presence.update({ connected: true, callWS: home.callWS }, null, false, {
      page: null,
      asleep: false,
    });
    await vi.advanceTimersByTimeAsync(0);
    presence.stop();

    expect(lastPing(home.asked)).toMatchObject({ page: null, asleep: false });
  });
});

describe('the sleep', () => {
  it('is said when the panel falls asleep, and when it wakes', async () => {
    const wall = await mount(3);
    await wall.goTo(1);
    wall.asked.length = 0;

    await vi.advanceTimersByTimeAsync(61_000);
    await wall.settle();

    // Asleep, the panel forgets where it was: the first page, and dark.
    expect(lastPing(wall.asked)).toMatchObject({ page: '1', asleep: true });

    pointer(wall.wall, 'pointerdown');
    await wall.settle();

    expect(lastPing(wall.asked)).toMatchObject({ asleep: false });
  });
});

describe('the signal of the clock', () => {
  it('carries what is true now', async () => {
    const wall = await mount(3);
    await wall.goTo(2);
    wall.asked.length = 0;

    await vi.advanceTimersByTimeAsync(SIGNAL_EVERY);

    expect(pings(wall.asked)).toEqual([expect.objectContaining({ page: '3', asleep: false })]);
  });
});

describe('the presence on its own', () => {
  const connected = (callWS: NonNullable<Hass['callWS']>): Hass => ({ connected: true, callWS });

  it('says again when the page changes, not when it stays', async () => {
    const home = server();
    const presence = new Presence();
    const hass = connected(home.callWS);

    presence.update(hass, 'living', false, { page: '1', asleep: false });
    presence.update(hass, 'living', false, { page: '1', asleep: false });
    presence.update(hass, 'living', false, { page: '2', asleep: false });
    await vi.advanceTimersByTimeAsync(0);
    presence.stop();

    expect(pings(home.asked).map((one) => one.page)).toEqual(['1', '2']);
  });

  it('is told when the sleep changes alone', async () => {
    const home = server();
    const presence = new Presence();
    const hass = connected(home.callWS);

    presence.update(hass, 'living', false, { page: '1', asleep: false });
    presence.update(hass, 'living', false, { page: '1', asleep: true });
    await vi.advanceTimersByTimeAsync(0);
    presence.stop();

    expect(pings(home.asked).map((one) => one.asleep)).toEqual([false, true]);
  });
});
