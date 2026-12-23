// A Home Assistant that answers the commands of Zellige as the integration does, for the tests
// of the editor: the feeds (`layout`, `rooms`, `catalog`, `panels`, `suggestions`) and the writes of a screen,
// with the revision that only the server moves; and the panels, with their name and their end.
import { vi } from 'vitest';

import type { Hass, HassConnection } from '@zellige/shared/hass';
import type { Layout, Rooms, Screen, Unreadable } from '@zellige/shared/layout';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';
import type { HomeEvent } from '@zellige/shared/websocket/home-subscribe';
import type { PanelsEvent, WallPanel } from '@zellige/shared/websocket/panels-subscribe';
import type { SuggestionsEvent } from '@zellige/shared/websocket/suggestions-subscribe';

import { FakeLovelace } from '../../shared/test/lovelace';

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

export const NO_CATALOG: Catalog = {
  areas: [],
  floors: [],
  labels: [],
  integrations: [],
  entities: [],
  sensors: [],
};

export const screenOf = (id: string, name: string, extra: Partial<Screen> = {}): Screen => ({
  id,
  rev: 1,
  name,
  area_ids: [],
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
  ...extra,
});

export const layoutOf = (...screens: Screen[]): Layout => ({
  screens,
  home: { rev: 1, weather: null },
  settings: { rev: 1, color: '#FFE14D', icons: 'zellige' },
});

export const STATES = {
  'light.desk': {
    entity_id: 'light.desk',
    state: 'on',
    attributes: { brightness: 128, supported_color_modes: ['brightness'] },
  },
  'switch.plug': { entity_id: 'switch.plug', state: 'off', attributes: {} },
};

type Feed =
  | 'zellige/layout/subscribe'
  | 'zellige/rooms/subscribe'
  | 'zellige/catalog/subscribe'
  | 'zellige/panels/subscribe'
  | 'zellige/suggestions/subscribe'
  | 'zellige/home/subscribe';

/** A panel as the server keeps it, with the defaults of one that has just arrived. */
export const panelOf = (id: string, number: number, extra: Partial<WallPanel> = {}): WallPanel => ({
  id,
  number,
  name: null,
  screen_id: null,
  seen_at: '2026-12-22T09:40:00+00:00',
  ...extra,
});

const KIND_ORDER = ['new_device', 'unreachable', 'gone'];
const byKind = (one: { kind: string }, other: { kind: string }) =>
  KIND_ORDER.indexOf(one.kind) - KIND_ORDER.indexOf(other.kind);

export class FakeZellige {
  layout: Layout;

  unreadable: Unreadable | undefined = { screens: {}, home: 0 };

  rooms: Rooms = NO_ROOMS;

  catalog: Catalog = NO_CATALOG;

  /** The panels the server knows, and its time. */
  panels: PanelsEvent = { now: '2026-12-22T09:40:00+00:00', panels: [] };

  /** The generated « Maison »: its rooms and their devices. */
  home: HomeEvent = { rooms: [] };

  /** What the server suggests, and what the administrator set aside. */
  suggestions: SuggestionsEvent = { suggestions: [], ignored: [] };

  /** Whether an account without administrator rights exists. */
  hasNonAdmin = true;

  /** What the registry of devices of Home Assistant answers, for the page of a device. */
  devices: Array<Record<string, unknown>> = [];

  connected = true;

  /** The feeds the server refuses, by type: Home Assistant answers with this error. */
  refused = new Map<string, { code: string }>();

  /** Every command asked for, in order: the feeds and the writes. */
  readonly asked: string[] = [];

  /** The dashboards of Home Assistant: their writes are kept apart from those of Zellige. */
  lovelace = new FakeLovelace();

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
    if (type === 'zellige/panels/subscribe') return this.panels;
    if (type === 'zellige/home/subscribe') return this.home;
    if (type === 'zellige/suggestions/subscribe') return this.suggestions;
    return type === 'zellige/rooms/subscribe' ? this.rooms : this.catalog;
  }

  /** The server has other panels, or another time, and tells those who follow them. */
  setPanels(panels: WallPanel[], now = this.panels.now) {
    this.panels = { now, panels };
    this.push('zellige/panels/subscribe');
  }

  /** The server composes « Maison » anew, and tells those who follow it. */
  setHome(home: HomeEvent) {
    this.home = home;
    this.push('zellige/home/subscribe');
  }

  /** The server has other suggestions, and tells those who follow them. */
  setSuggestions(suggestions: SuggestionsEvent) {
    this.suggestions = suggestions;
    this.push('zellige/suggestions/subscribe');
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
    if ((message.type as string).startsWith('lovelace/')) return this.lovelace.answer(message);
    this.writes.push(message);
    if (message.type === 'zellige/accounts/summary') return { has_non_admin: this.hasNonAdmin };
    if (message.type === 'config/device_registry/list') return this.devices;
    if (message.type === 'zellige/panels/rename') {
      return this.changePanels(message.panel_id as string, (panel) => ({
        ...panel,
        name: message.name as string | null,
      }));
    }
    if (message.type === 'zellige/panels/delete') {
      return this.changePanels(message.panel_id as string, () => undefined);
    }
    if (message.type === 'zellige/panels/dissociate') {
      return this.changePanels(message.panel_id as string, (panel) => ({
        ...panel,
        screen_id: null,
      }));
    }
    if (message.type === 'zellige/home/save') return this.saveHome(message);
    if (
      message.type === 'zellige/suggestions/ignore' ||
      message.type === 'zellige/suggestions/restore'
    ) {
      return this.mark(message);
    }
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

  /** As `zellige/home/save` does: what is not sent is kept, and the revision moves. */
  private saveHome(message: Record<string, unknown>) {
    const stored = this.layout.home;
    if ((stored.rev ?? 1) !== message.base_rev) throw { code: 'conflict' };
    const rev = (stored.rev ?? 1) + 1;
    this.setLayout({ ...this.layout, home: { ...stored, ...(message.home as object), rev } });
    return { rev };
  }

  /** « Ignorer » moves a card to the ones set aside, « Reprendre en compte » moves it back. */
  private mark(message: Record<string, unknown>) {
    const { suggestions, ignored } = this.suggestions;
    const same = (one: { screen_id: string; kind: string; entity_id: string }) =>
      one.screen_id === message.screen_id &&
      one.kind === message.kind &&
      one.entity_id === message.entity_id;
    const ignoring = message.type === 'zellige/suggestions/ignore';
    const found = (ignoring ? suggestions : ignored).find(same);
    if (found) {
      this.setSuggestions({
        suggestions: ignoring
          ? suggestions.filter((one) => !same(one))
          : [...suggestions, found].sort(byKind),
        ignored: ignoring
          ? [...ignored, { ...found, marked_at: '2026-12-22T09:40:00+00:00' }]
          : ignored.filter((one) => !same(one)),
      });
    }
    return null;
  }

  private changePanels(id: string, change: (panel: WallPanel) => WallPanel | undefined) {
    if (!this.panels.panels.some((panel) => panel.id === id)) throw { code: 'not_found' };
    this.setPanels(
      this.panels.panels.flatMap((panel) => (panel.id === id ? (change(panel) ?? []) : [panel])),
    );
    return null;
  }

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
