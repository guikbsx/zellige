// What the tests of the page « Maison » share: a house with three screens and a room that has
// none, the page they show, and the write of that page, which the fake server does not know.
import type { HomePage, Layout, Screen, Tile } from '@zellige/shared/layout';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

import { go } from '../src/route';
import '../src/zellige-panel';
import type { ZelligePanel } from '../src/zellige-panel';
import { layoutOf, NO_ROOMS, screenOf } from './fake-zellige';
import {
  CATALOG,
  entity,
  hass,
  inside,
  parts,
  salon,
  server,
  settle,
  state,
  STATES_NAMED,
  tile,
  view,
} from './screen-fixtures';

export const room = (
  id: string,
  col: number,
  row: number,
  size: Tile['size'] = 'medium',
): Tile => ({
  col,
  row,
  size,
  kind: 'screen',
  screen_id: id,
});

export const AREAS: Catalog = {
  ...CATALOG,
  areas: [...CATALOG.areas, { id: 'bedroom', name: 'Bedroom' }, { id: 'garage', name: 'Garage' }],
  entities: [...CATALOG.entities, entity('scene.evening', 'Evening', null, 90)],
};

export const home = (tiles: Tile[], weather: string | null = null): HomePage => ({
  weather,
  tiles,
});

/** The shared page: the kitchen, the living room (hidden on its own panel) and a scene. */
export const SHARED = home([
  room('cuisine', 0, 0),
  room('salon', 2, 0),
  tile('scene.evening', 0, 1, 'small'),
]);

export const houseOf = (shared: HomePage = SHARED, ...own: Partial<Screen>[]): Layout => {
  const [living = {}, ...more] = own;
  const layout = layoutOf(
    { ...salon(), ...living },
    screenOf('cuisine', 'Cuisine', { area_id: 'kitchen', ...more[0] }),
    screenOf('chambre', 'Chambre', { area_id: 'bedroom', ...more[1] }),
  );
  return { ...layout, home: { ...shared, rev: 1 } };
};

/** The server answers `zellige/home/save` as the integration does. */
export function acceptHomeSaves() {
  const before = server.callWS.getMockImplementation()!;
  server.callWS.mockImplementation(async (message: Record<string, unknown>) => {
    if (message.type !== 'zellige/home/save') return before(message);
    server.writes.push(message);
    const stored = server.layout.home as HomePage & { rev: number };
    if (stored.rev !== message.base_rev) throw { code: 'conflict' };
    const rev = stored.rev + 1;
    server.setLayout({ ...server.layout, home: { ...(message.home as HomePage), rev } });
    return { rev };
  });
  return () => server.callWS.mockImplementation(before);
}

export const WEATHER_STATES = {
  ...STATES_NAMED,
  'scene.evening': state('scene.evening', 'Evening', 'unknown'),
  'weather.home': state('weather.home', 'Home weather', 'sunny'),
  'weather.cabin': state('weather.cabin', 'Cabin weather', 'cloudy'),
};

/** The panel, on the living room of `layout`, with the tab « Home » in front. */
export async function openHome(layout: Layout = houseOf(), catalog: Catalog = AREAS) {
  server.layout = layout;
  server.catalog = catalog;
  server.rooms = { ...NO_ROOMS, weather: ['weather.home', 'weather.cabin'] };
  const panel = document.createElement('zellige-panel') as ZelligePanel;
  panel.hass = hass({ states: WEATHER_STATES });
  document.body.append(panel);
  await settle(panel);
  go(view(panel), { view: 'screen', id: 'salon' });
  await settle(panel);
  const tabs = inside(parts(panel).root, 'zellige-ed-tabs').shadowRoot!;
  inside<HTMLElement>(tabs, '[data-home]').click();
  await settle(panel);
  return panel;
}

export const list = (panel: ZelligePanel) =>
  inside(parts(panel).root, 'zellige-ed-home-list').shadowRoot!;
export const settings = (panel: ZelligePanel) =>
  inside(parts(panel).root, 'zellige-ed-home-page').shadowRoot!;
export const section = (panel: ZelligePanel, name: string) =>
  list(panel).querySelector(`section[aria-label="${name}"]`)!;
export const rowNames = (panel: ZelligePanel, name: string) =>
  Array.from(section(panel, name).querySelectorAll('li .name')).map((one) =>
    one.textContent!.trim(),
  );
export const lastHomeWrite = () =>
  server.writes.filter((write) => write.type === 'zellige/home/save').at(-1)! as {
    base_rev: number;
    home: HomePage;
  };
