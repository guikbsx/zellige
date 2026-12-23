// What the tests of an open screen share: a fake server, a house with a living room and a
// kitchen, and the panel mounted on a screen. Written for `screen.test.ts` and `drag.test.ts`.
import { vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Screen, Tile } from '@zellige/shared/layout';
import type { Catalog, CatalogEntity } from '@zellige/shared/websocket/catalog-subscribe';

import { go } from '../src/route';
import '../src/zellige-panel';
import type { ZelligePanel } from '../src/zellige-panel';
import { FakeLovelace } from '../../shared/test/lovelace';
import { FakeZellige, layoutOf, NO_ROOMS, screenOf, STATES } from './fake-zellige';

export const DAY = 24 * 60 * 60 * 1000;

export const entity = (
  entity_id: string,
  name: string,
  area_id: string | null,
  added: number | null = null,
): CatalogEntity => ({
  entity_id,
  name,
  area_id,
  device_id: null,
  device_name: null,
  level: 1,
  why: null,
  added: added === null ? null : new Date(Date.now() - added * DAY).toISOString(),
  platform: null,
  device_class: null,
  labels: [],
});

export const state = (id: string, friendly: string, on = 'on') => ({
  entity_id: id,
  state: on,
  attributes: { friendly_name: friendly },
});

export const STATES_NAMED = {
  ...STATES,
  // A dimmer: every shape serves it.
  'light.desk': {
    ...state('light.desk', 'Desk lamp'),
    attributes: {
      friendly_name: 'Desk lamp',
      brightness: 128,
      supported_color_modes: ['brightness'],
    },
  },
  'switch.plug': state('switch.plug', 'Plug', 'off'),
  'light.corner': state('light.corner', 'Éclairage d’angle'),
  'cover.shutter': state('cover.shutter', 'Shutter', 'closed'),
  'light.kitchen': state('light.kitchen', 'Kitchen light'),
};

export const CATALOG: Catalog = {
  areas: [
    { id: 'living', name: 'Living room', floor_id: null },
    { id: 'kitchen', name: 'Kitchen', floor_id: null },
  ],
  entities: [
    entity('light.desk', 'Desk lamp', 'living', 90),
    entity('switch.plug', 'Plug', 'living', 90),
    entity('light.corner', 'Éclairage d’angle', 'living', 3),
    entity('cover.shutter', 'Shutter', 'living', 90),
    entity('light.kitchen', 'Kitchen light', 'kitchen', 90),
  ],
  floors: [],
  labels: [],
  integrations: [],
  sensors: [],
};

export const tile = (
  id: string,
  col: number,
  row: number,
  size: Tile['size'],
  extra = {},
): Tile => ({
  col,
  row,
  size,
  kind: 'entity',
  entity_id: id,
  ...extra,
});

export const salon = (pages?: Tile[][]): Screen =>
  screenOf('salon', 'Salon', {
    area_ids: ['living'],
    pages: (
      pages ?? [
        [tile('light.desk', 0, 0, 'small'), tile('switch.plug', 1, 0, 'medium')],
        [tile('cover.shutter', 0, 0, 'small')],
      ]
    ).map((tiles) => ({ tiles })),
  });

export const server = new FakeZellige();

export async function settle(panel: ZelligePanel) {
  for (let turn = 0; turn < 5; turn += 1) {
    await new Promise((resolve) => setTimeout(resolve));
    await panel.updateComplete;
  }
}

export const hass = (extra: Partial<Hass> = {}) => server.hass({ states: STATES_NAMED, ...extra });

export async function open(screen: Screen = salon(), catalog: Catalog = CATALOG) {
  server.layout = layoutOf(screen, screenOf('cuisine', 'Cuisine'));
  server.catalog = catalog;
  const panel = document.createElement('zellige-panel') as ZelligePanel;
  panel.hass = hass();
  document.body.append(panel);
  await settle(panel);
  go(view(panel), { view: 'screen', id: screen.id });
  await settle(panel);
  return panel;
}

export const view = (panel: ZelligePanel) =>
  panel.shadowRoot!.querySelector('main')!.firstElementChild!;
export const words = (node: ParentNode) => node.textContent!.replace(/\s+/g, ' ').trim();
export const inside = <T extends Element>(node: Element | ShadowRoot, selector: string) =>
  node.querySelector<T>(selector)!;

export const parts = (panel: ZelligePanel) => {
  const screen = view(panel);
  const root = screen.shadowRoot!;
  return {
    screen,
    root,
    // Read when asked: the settings of a tile give way to the move panel while a tile is moved.
    get devices() {
      return inside(root, 'zellige-ed-search').shadowRoot!;
    },
    get stage() {
      return inside<HTMLElement>(root, 'zellige-ed-stage');
    },
    get tile() {
      return inside<HTMLElement>(root, 'zellige-ed-tile').shadowRoot!;
    },
    picker: () =>
      inside<HTMLElement>(
        inside<HTMLElement>(root, 'zellige-ed-tile').shadowRoot!,
        'zellige-ed-size',
      )?.shadowRoot ?? null,
  };
};

/** The lines of the search by where their entity is: no tile, a tile here, a tile elsewhere. */
const PLACES = {
  'Not placed yet': 'free',
  'On this page': 'here',
  'On another page': 'elsewhere',
} as const;

export const rows = (panel: ZelligePanel, place: keyof typeof PLACES) =>
  Array.from(parts(panel).devices.querySelectorAll<HTMLElement>(`li.${PLACES[place]}`));
export const names = (rowsOf: HTMLElement[]) =>
  rowsOf.map((row) => row.querySelector('.name')!.textContent!.trim());

/** What the preview shows on the page in front, by the names of its tiles. */
export const onPage = (panel: ZelligePanel) =>
  Array.from(parts(panel).stage.shadowRoot!.querySelectorAll('.layer button'), (button) =>
    button.getAttribute('aria-label')!.replace(/^Adjust /, ''),
  );

/** The name of the tile whose settings are shown. */
export const titled = (panel: ZelligePanel) => words(parts(panel).tile.querySelector('h2')!);

export const lastWrite = () => server.writes.at(-1)!.screen as Screen;
export const status = (panel: ZelligePanel) =>
  words(inside(panel.shadowRoot!, 'zellige-ed-status').shadowRoot!);

export async function type(
  panel: ZelligePanel,
  input: HTMLInputElement,
  value: string,
  event = 'input',
) {
  input.value = value;
  input.dispatchEvent(new Event(event));
  await settle(panel);
}

export async function click(panel: ZelligePanel, element: Element | null) {
  (element as HTMLElement).click();
  await settle(panel);
}

export const hit = (panel: ZelligePanel, at: number) =>
  parts(panel).stage.shadowRoot!.querySelectorAll<HTMLButtonElement>('.layer button')[at]!;

export function resetScreenTests() {
  server.writes.length = 0;
  server.lovelace = new FakeLovelace();
  server.callService.mockClear();
  server.connected = true;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
}

export function cleanScreenTests() {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  server.rooms = NO_ROOMS;
}
