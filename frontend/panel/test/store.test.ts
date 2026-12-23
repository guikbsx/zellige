// What the editor follows: the screens, the rooms and the devices, from Home Assistant, and
// nothing else (B-18, B-19; FR-008).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';

import { EditorStore, type EditorState } from '../src/store/store';
import { FakeZellige, layoutOf, panelOf, screenOf } from './fake-zellige';

const FEEDS = [
  'zellige/catalog/subscribe',
  'zellige/home/subscribe',
  'zellige/layout/subscribe',
  'zellige/panels/subscribe',
  'zellige/rooms/subscribe',
  'zellige/suggestions/subscribe',
];

const settle = () => vi.advanceTimersByTimeAsync(0);

function follow() {
  const seen: Array<keyof EditorState> = [];
  const store = new EditorStore((what) => seen.push(what));
  return { store, seen };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('the state of the page', () => {
  it('starts with nothing, and says it is connected until Home Assistant says otherwise', () => {
    const { store } = follow();

    expect(store.state).toEqual({
      layout: undefined,
      unreadable: undefined,
      rooms: undefined,
      catalog: undefined,
      panels: undefined,
      connected: true,
    });
  });

  it('asks for every feed once it has a connection', async () => {
    const server = new FakeZellige();
    const { store } = follow();

    store.update(undefined);
    store.update({});
    await settle();
    expect(server.asked).toEqual([]);

    store.update(server.hass());
    store.update(server.hass());
    await settle();

    expect(server.asked.slice().sort()).toEqual(FEEDS);
  });

  it('keeps what each feed sends, the count of tiles it could not read included', async () => {
    const server = new FakeZellige(layoutOf(screenOf('salon', 'Salon')));
    server.unreadable = { screens: { salon: 2 }, home: 0 };
    server.rooms = { ...server.rooms, areas: [{ id: 'salon', name: 'Salon' }] };
    server.catalog = {
      areas: [{ id: 'salon', name: 'Salon', floor_id: null }],
      entities: [],
      floors: [],
      labels: [],
      integrations: [],
      sensors: [],
    };
    const { store } = follow();

    store.update(server.hass());
    await settle();

    expect(store.state.layout).toBe(server.layout);
    expect(store.state.unreadable).toEqual({ screens: { salon: 2 }, home: 0 });
    expect(store.state.rooms!.areas).toEqual([{ id: 'salon', name: 'Salon' }]);
    expect(store.state.catalog!.areas).toEqual([{ id: 'salon', name: 'Salon', floor_id: null }]);
  });

  it('reads an event without the count of unreadable tiles as none unreadable', async () => {
    const server = new FakeZellige();
    // A document of version 1.1 had no such count.
    server.unreadable = undefined;
    const { store } = follow();

    store.update(server.hass());
    await settle();

    expect(store.state.unreadable).toEqual({ screens: {}, home: 0 });
  });

  it('gives a new state at each change, and says what changed', async () => {
    const server = new FakeZellige(layoutOf(screenOf('salon', 'Salon')));
    const { store, seen } = follow();
    store.update(server.hass());
    await settle();
    const before = store.state;
    seen.length = 0;

    server.setLayout(layoutOf(screenOf('salon', 'Salon'), screenOf('cuisine', 'Cuisine')));

    expect(store.state).not.toBe(before);
    expect(before.layout!.screens).toHaveLength(1);
    expect(store.state.layout!.screens).toHaveLength(2);
    expect(seen).toEqual(['layout']);
  });

  it('follows the layout, the rooms and the devices as they change', async () => {
    const server = new FakeZellige();
    const { store, seen } = follow();
    store.update(server.hass());
    await settle();
    seen.length = 0;

    server.rooms = { ...server.rooms, persons: ['person.alix'] };
    server.push('zellige/rooms/subscribe');
    server.catalog = {
      ...server.catalog,
      areas: [{ id: 'cuisine', name: 'Cuisine', floor_id: null }],
    };
    server.push('zellige/catalog/subscribe');

    expect(seen).toEqual(['rooms', 'catalog']);
    expect(store.state.rooms!.persons).toEqual(['person.alix']);
    expect(store.state.catalog!.areas).toEqual([
      { id: 'cuisine', name: 'Cuisine', floor_id: null },
    ]);
  });

  it('is not stopped by a feed Home Assistant refuses: the others go on', async () => {
    // The commands of the devices come with a later lot of the integration.
    const server = new FakeZellige(layoutOf(screenOf('salon', 'Salon')));
    server.refused.set('zellige/catalog/subscribe', { code: 'unknown_command' });
    const { store } = follow();

    store.update(server.hass());
    await settle();

    expect(store.state.layout).toBe(server.layout);
    expect(store.state.catalog).toBeUndefined();

    server.refused.clear();
    await vi.advanceTimersByTimeAsync(5000);
    expect(store.state.catalog).toBe(server.catalog);
  });
});

describe('the panels', () => {
  it('keeps what the server says, with the moment it came in, and follows each change', async () => {
    const server = new FakeZellige();
    server.panels = { now: '2026-12-22T09:40:00+00:00', panels: [panelOf('a'.repeat(16), 1)] };
    const { store, seen } = follow();
    vi.setSystemTime(new Date('2026-12-22T09:40:03Z'));

    store.update(server.hass());
    await settle();

    expect(store.state.panels).toEqual({
      now: '2026-12-22T09:40:00+00:00',
      panels: [panelOf('a'.repeat(16), 1)],
      received: Date.parse('2026-12-22T09:40:03Z'),
    });
    expect(seen).toContain('panels');

    server.setPanels([], '2026-12-22T09:41:00+00:00');

    expect(store.state.panels?.panels).toEqual([]);
    expect(store.state.panels?.now).toBe('2026-12-22T09:41:00+00:00');
  });

  it('asks again while Zellige is not loaded, as the other feeds do', async () => {
    const server = new FakeZellige();
    server.refused.set('zellige/panels/subscribe', { code: 'not_loaded' });
    const { store } = follow();
    store.update(server.hass());
    await settle();
    expect(store.state.panels).toBeUndefined();

    server.refused.clear();
    await vi.advanceTimersByTimeAsync(5000);

    expect(store.state.panels).toBeDefined();
  });
});

describe('the connection (FR-008)', () => {
  it('lets go of every feed when the connection goes, and asks again when it is back', async () => {
    const server = new FakeZellige(layoutOf(screenOf('salon', 'Salon')));
    const { store, seen } = follow();
    store.update(server.hass());
    await settle();
    server.asked.length = 0;
    seen.length = 0;

    server.connected = false;
    store.update(server.hass());
    await settle();

    expect(store.state.connected).toBe(false);
    expect(server.unsubscribed.mock.calls.map(([type]) => type).sort()).toEqual(FEEDS);
    expect(server.following('zellige/layout/subscribe')).toBe(0);
    expect(server.asked).toEqual([]);
    expect(seen).toEqual(['connected']);
    // What it knew stays in sight: the page greys it, it does not blank it.
    expect(store.state.layout).toBeDefined();

    server.connected = true;
    server.layout = layoutOf(screenOf('salon', 'Séjour'));
    store.update(server.hass());
    await settle();

    expect(store.state.connected).toBe(true);
    expect(server.asked.slice().sort()).toEqual(FEEDS);
    expect(store.state.layout!.screens[0]!.name).toBe('Séjour');
  });

  it('only says again what changed', async () => {
    const server = new FakeZellige();
    const { store, seen } = follow();
    store.update(server.hass());
    await settle();
    seen.length = 0;

    store.update(server.hass());
    store.update(server.hass());

    expect(seen).toEqual([]);
  });
});

describe('leaving the page (B-19)', () => {
  it('lets go of every feed, and hears nothing more', async () => {
    const server = new FakeZellige();
    const { store, seen } = follow();
    store.update(server.hass());
    await settle();
    seen.length = 0;

    store.stop();
    await settle();

    expect(server.unsubscribed.mock.calls.map(([type]) => type).sort()).toEqual(FEEDS);
    server.push('zellige/layout/subscribe');
    expect(seen).toEqual([]);
  });

  it('does not ask again after it was stopped, whatever hass says', async () => {
    const server = new FakeZellige();
    const { store } = follow();
    store.stop();

    store.update(server.hass() as Hass);
    await settle();

    expect(server.asked).toEqual([]);
  });
});
