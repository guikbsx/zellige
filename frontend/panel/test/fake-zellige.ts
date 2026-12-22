// A Home Assistant that answers the commands of Zellige as the integration does, for the tests
// of the editor: the feeds (`layout`, `rooms`, `catalog`) and the writes of a screen, with the
// revision that only the server moves.
import { vi } from 'vitest';

import type { Hass, HassConnection } from '@zellige/shared/hass';
import type { Layout, Rooms, Screen, Unreadable } from '@zellige/shared/layout';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

export const NO_ROOMS: Rooms = {
  areas: [],
  lights: [],
  openings: [],
  safety: [],
  alarms: [],
  cleaners: [],
  persons: [],
  weather: [],
};

export const NO_CATALOG: Catalog = { areas: [], entities: [], sensors: [] };

export const screenOf = (id: string, name: string, extra: Partial<Screen> = {}): Screen => ({
  id,
  rev: 1,
  name,
  area_id: null,
  mode: 'light',
  sleep_after: 60,
  remind_lights: true,
  header: { temperature: null, humidity: null, third: null },
  pages: [
    {
      tiles: [
        { col: 0, row: 0, size: 'small', kind: 'entity', entity_id: 'light.desk' },
        { col: 1, row: 0, size: 'medium', kind: 'entity', entity_id: 'switch.plug' },
      ],
    },
  ],
  home: null,
  ...extra,
});

export const layoutOf = (...screens: Screen[]): Layout => ({
  screens,
  home: { rev: 1, weather: null, tiles: [] },
  settings: { rev: 1, color: '#FFE14D', icons: 'zellige' },
});

export const STATES = {
  'light.desk': { entity_id: 'light.desk', state: 'on', attributes: { brightness: 128 } },
  'switch.plug': { entity_id: 'switch.plug', state: 'off', attributes: {} },
};

type Feed = 'zellige/layout/subscribe' | 'zellige/rooms/subscribe' | 'zellige/catalog/subscribe';

export class FakeZellige {
  layout: Layout;

  unreadable: Unreadable | undefined = { screens: {}, home: 0 };

  rooms: Rooms = NO_ROOMS;

  catalog: Catalog = NO_CATALOG;

  connected = true;

  /** The feeds the server refuses, by type: Home Assistant answers with this error. */
  refused = new Map<string, { code: string }>();

  /** Every command asked for, in order: the feeds and the writes. */
  readonly asked: string[] = [];

  /** The writes received, whole. */
  readonly writes: Array<Record<string, unknown>> = [];

  readonly unsubscribed = vi.fn();

  /** What a device would be asked: the editor must never ask it anything. */
  readonly callService = vi.fn(async () => {});

  private readonly feeds = new Map<string, Set<(event: unknown) => void>>();

  constructor(layout: Layout = layoutOf()) {
    this.layout = layout;
  }

  readonly connection: HassConnection = {
    subscribeMessage: (async (callback: (event: unknown) => void, message: { type: string }) => {
      this.asked.push(message.type);
      const refused = this.refused.get(message.type);
      if (refused) throw refused;
      const listeners = this.feeds.get(message.type) ?? new Set();
      this.feeds.set(message.type, listeners);
      listeners.add(callback);
      callback(this.eventOf(message.type as Feed));
      return () => {
        listeners.delete(callback);
        this.unsubscribed(message.type);
      };
    }) as HassConnection['subscribeMessage'],
  };

  private eventOf(type: Feed): unknown {
    if (type === 'zellige/layout/subscribe') {
      return {
        layout: this.layout,
        wall: null,
        ...(this.unreadable ? { unreadable: this.unreadable } : {}),
      };
    }
    return type === 'zellige/rooms/subscribe' ? this.rooms : this.catalog;
  }

  /** How many listeners follow a feed. */
  following(type: string): number {
    return this.feeds.get(type)?.size ?? 0;
  }

  /** The server sends a feed again. */
  push(type: Feed) {
    this.feeds.get(type)?.forEach((callback) => callback(this.eventOf(type)));
  }

  /** The server has a new layout, and tells those who follow it. */
  setLayout(layout: Layout, unreadable: Unreadable | undefined = this.unreadable) {
    this.layout = layout;
    this.unreadable = unreadable;
    this.push('zellige/layout/subscribe');
  }

  /** Answers a write as the integration does: the event first, then the result. */
  readonly callWS = vi.fn(async (message: Record<string, unknown>) => {
    this.writes.push(message);
    if (message.type !== 'zellige/screens/save') throw { code: 'unknown_command' };
    const screen = message.screen as Screen;
    const stored = this.layout.screens.find((other) => other.id === screen.id);
    if (!stored) throw { code: 'not_found' };
    if (stored.rev !== message.base_rev) throw { code: 'conflict' };
    const rev = (stored.rev ?? 1) + 1;
    this.setLayout({
      ...this.layout,
      screens: this.layout.screens.map((other) =>
        other.id === screen.id ? { ...screen, rev } : other,
      ),
    });
    return { rev };
  });

  /** What Home Assistant passes to the panel, again each time something changes. */
  hass(extra: Partial<Hass> = {}): Hass {
    return {
      connected: this.connected,
      connection: this.connection,
      callWS: this.callWS,
      callService: this.callService,
      states: STATES,
      language: 'en',
      formatEntityState: (state) => `word ${state.state}`,
      ...extra,
    } as Hass;
  }
}
