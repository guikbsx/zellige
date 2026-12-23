// @vitest-environment happy-dom
// « Maison » in the editor (specs/006-home-screens, FR-020): the generated screen in the list,
// where a room is left out, an action added, and the whole duplicated into a screen of one's own.
import './setup';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Layout, NewScreen, SharedHome } from '@zellige/shared/layout';
import type { HomeEvent } from '@zellige/shared/websocket/home-subscribe';

import { homeAssistantLocalize } from '../../shared/test/localize';
import { go } from '../src/route';
import '../src/zellige-panel';
import type { ZelligePanel } from '../src/zellige-panel';
import { layoutOf, panelOf, screenOf } from './fake-zellige';
import { FakeSettings } from './fake-settings';
import { BROKEN, said } from './said';
import { clean, prepare, settle, view, words } from './settings-fixtures';

const HOME: HomeEvent = {
  rooms: [
    {
      area_id: 'salon',
      name: 'Salon',
      temperature: 'sensor.salon_temperature',
      hidden: false,
      devices: [
        { entity_id: 'light.ceiling', size: 'small' },
        { entity_id: 'climate.heater', size: 'medium' },
      ],
    },
    {
      area_id: 'cuisine',
      name: 'Cuisine',
      temperature: null,
      hidden: false,
      devices: [{ entity_id: 'light.kitchen', size: 'small' }],
    },
  ],
};

async function mount(home: Partial<SharedHome> = {}, language = 'en', unreadable = 0) {
  const server = new FakeSettings(layoutOf(screenOf('garage', 'Garage')));
  server.layout.home = { rev: 1, weather: null, ...home };
  server.unreadable = { screens: {}, home: unreadable };
  server.home = HOME;
  server.rooms = {
    ...server.rooms,
    areas: [
      { id: 'salon', name: 'Salon' },
      { id: 'cuisine', name: 'Cuisine' },
    ],
    lights: [
      { entity_id: 'light.ceiling', area_id: 'salon' },
      { entity_id: 'light.kitchen', area_id: 'cuisine' },
    ],
    weather: ['weather.home', 'weather.cabin'],
  };
  const panel = document.createElement('zellige-panel') as ZelligePanel;
  panel.hass = server.hass({
    language,
    states: {
      ...server.hass().states,
      'weather.cabin': {
        entity_id: 'weather.cabin',
        state: 'sunny',
        attributes: { friendly_name: 'Cabin' },
      },
    },
    loadBackendTranslation: async () => homeAssistantLocalize(language as 'en' | 'fr'),
  });
  document.body.append(panel);
  await settle(panel);
  return { server, panel };
}

const page = (panel: ZelligePanel) => view(panel).shadowRoot!;
const click = async (panel: ZelligePanel, element: Element | null | undefined) => {
  (element as HTMLElement).click();
  await settle(panel);
};
const openHome = async (panel: ZelligePanel) => {
  await click(panel, page(panel).querySelector('.home-card button'));
};
const saved = (server: FakeSettings) =>
  server.writes.filter((write) => write.type === 'zellige/home/save').map((write) => write.home);
const room = (panel: ZelligePanel, name: string) =>
  page(panel).querySelector<HTMLInputElement>(`input[aria-label="Show ${name}"]`)!;

beforeEach(prepare);
afterEach(clean);

describe('« Maison » in the list', () => {
  it('stands above the screens, with its rooms and the panels that show it', async () => {
    const { server, panel } = await mount();
    server.setPanels([panelOf('a'.repeat(16), 1, { screen_id: '_home' })]);
    await settle(panel);

    const card = page(panel).querySelector('.home-card')!;

    expect(words(card.querySelector('h2')!)).toBe('Home');
    expect(words(card)).toContain('Composed from your rooms');
    expect(words(card)).toContain('2 rooms');
    expect(said(card)).toContain('Online');
  });

  it('opens on its own page, which says it is not arranged by hand', async () => {
    const { panel } = await mount();

    await openHome(panel);

    expect(view(panel).localName).toBe('zellige-ed-home');
    expect(words(page(panel).querySelector('h1')!)).toBe('Home');
    expect(said(page(panel))).toContain('It is not arranged by hand');
    expect(page(panel).querySelector('zellige-ed-stage')).toBeNull();
  });
});

describe('the rooms of « Maison »', () => {
  it('are each shown until left out, and written as hidden rooms only', async () => {
    const { server, panel } = await mount();
    await openHome(panel);
    expect(room(panel, 'Cuisine').checked).toBe(true);

    await click(panel, room(panel, 'Cuisine'));

    expect(saved(server)).toEqual([{ weather: null, actions: null, hidden_areas: ['cuisine'] }]);
    expect(room(panel, 'Cuisine').checked).toBe(false);
    expect(words(page(panel))).toContain('Left out');

    await click(panel, room(panel, 'Cuisine'));

    expect(saved(server).at(-1)).toEqual({ weather: null, actions: null, hidden_areas: [] });
  });

  it('are listed with how many devices they have', async () => {
    const { panel } = await mount();
    await openHome(panel);

    expect(words(page(panel).querySelector('.rooms')!)).toContain('Salon 2 devices');
    expect(words(page(panel).querySelector('.rooms')!)).toContain('Cuisine 1 device');
  });
});

describe('the actions and the weather of « Maison »', () => {
  it('has the row of the house, and writes the actions added to it', async () => {
    const { server, panel } = await mount();
    await openHome(panel);
    const row = page(panel).querySelector('zellige-ed-row')!.shadowRoot!;
    expect(row.querySelector('.close')).toBeNull();
    expect(words(row.querySelector('.chosen .sub')!)).toBe('All the lights');

    await click(panel, row.querySelector('button[aria-label="Remove Turn everything off or on"]'));

    expect(saved(server)).toEqual([{ weather: null, actions: [], hidden_areas: [] }]);
  });

  it('keeps the weather chosen for its header', async () => {
    const { server, panel } = await mount();
    await openHome(panel);
    const select = page(panel).querySelector<HTMLSelectElement>('select')!;
    expect(select.value).toBe('');

    select.value = 'weather.cabin';
    select.dispatchEvent(new Event('change'));
    await settle(panel);

    expect(saved(server).at(-1)).toMatchObject({ weather: 'weather.cabin' });
    expect(words(select)).toContain('Cabin');
  });

  it('says that it was changed elsewhere, and reads it again when asked', async () => {
    const { server, panel } = await mount();
    await openHome(panel);
    server.setLayout({ ...server.layout, home: { ...server.layout.home, rev: 7 } });
    await settle(panel);

    const banner = panel.shadowRoot!.querySelector('.banner')!;
    expect(words(banner)).toContain('“Home” was changed elsewhere');
    await click(panel, banner.querySelector('button'));

    expect(panel.shadowRoot!.querySelector('.banner')).toBeNull();
  });

  it('says how many actions could not be read', async () => {
    const { panel } = await mount({}, 'en', 2);
    await openHome(panel);

    expect(words(panel.shadowRoot!.querySelector('.banner')!)).toContain(
      '2 actions could not be read.',
    );
  });
});

describe('the panels of « Maison »', () => {
  const ONE = 'a'.repeat(16);
  const TWO = 'b'.repeat(16);

  async function open(...ids: string[]) {
    const { server, panel } = await mount();
    server.setPanels(ids.map((id, at) => panelOf(id, at + 1, { screen_id: '_home' })));
    await openHome(panel);
    return { server, panel };
  }
  const group = (panel: ZelligePanel) => page(panel).querySelector<HTMLElement>('.panels-group')!;
  const actions = (panel: ZelligePanel) =>
    Array.from(group(panel).querySelectorAll('zellige-ed-panel-action'), (one) =>
      words(one.shadowRoot!.querySelector('button')),
    );
  const unlink = (panel: ZelligePanel) =>
    Array.from(group(panel).querySelectorAll('zellige-ed-panel-action'), (one) =>
      one.shadowRoot!.querySelector<HTMLButtonElement>('button.dissociate'),
    ).find(Boolean)!;

  it('unlinks the panel that shows it, beside « Connect a panel »', async () => {
    const { server, panel } = await open(ONE);
    expect(words(group(panel).querySelector('strong')!)).toBe('Panel 1');
    expect(actions(panel)).toEqual(['Delete', 'Unlink the panel']);
    const ways = group(panel).querySelector('.ways')!;
    expect(words(ways.querySelector('button')!)).toBe('Connect a panel');
    expect(ways.querySelector('zellige-ed-panel-action')).not.toBeNull();

    await click(panel, unlink(panel));

    expect(server.writes).toContainEqual({ type: 'zellige/panels/dissociate', panel_id: ONE });
    expect(words(group(panel).querySelector('zellige-ed-presence')!.shadowRoot!)).toBe('No panel');
  });

  it('gives each of several panels its own ways out', async () => {
    const { panel } = await open(ONE, TWO);

    expect(actions(panel)).toEqual(['Unlink the panel', 'Delete', 'Unlink the panel', 'Delete']);
  });

  it('offers nothing to unlink while no panel shows it', async () => {
    const { panel } = await open();

    expect(actions(panel)).toEqual([]);
    await click(panel, group(panel).querySelector('.ways button'));
    expect(view(panel).localName).toBe('zellige-ed-panels');
  });
});

describe('duplicating « Maison »', () => {
  const dialog = (panel: ZelligePanel) =>
    page(panel).querySelector('zellige-ed-home-duplicate')!.shadowRoot!;
  const created = (server: FakeSettings) =>
    server.writes.find((write) => write.type === 'zellige/screens/create')!.screen as NewScreen;

  it('makes a screen of the rooms shown, with their devices and the actions', async () => {
    const actions = [{ kind: 'lights' as const, name: 'Night' }];
    const { server, panel } = await mount({ actions, hidden_areas: ['cuisine'] });
    await openHome(panel);

    await click(panel, page(panel).querySelector('.duplicate'));
    const name = dialog(panel).querySelector<HTMLInputElement>('input[name="name"]')!;
    expect(name.value).toBe('My home');
    await click(panel, dialog(panel).querySelector('.create'));

    expect(created(server)).toEqual({
      name: 'My home',
      area_ids: ['salon'],
      mode: 'auto',
      sleep_after: 60,
      remind_lights: true,
      header: { temperature: 'sensor.salon_temperature', humidity: null, third: null },
      actions,
      pages: [
        {
          tiles: [
            { col: 0, row: 0, size: 'small', kind: 'entity', entity_id: 'light.ceiling' },
            { col: 1, row: 0, size: 'medium', kind: 'entity', entity_id: 'climate.heater' },
          ],
        },
      ],
    });
    // The new screen is opened.
    expect(view(panel).localName).toBe('zellige-ed-screen');
  });

  it('keeps no header measure for several rooms, and takes the format chosen', async () => {
    const { server, panel } = await mount();
    await openHome(panel);
    await click(panel, page(panel).querySelector('.duplicate'));
    await click(panel, dialog(panel).querySelector('input[value="adaptive"]'));
    await click(panel, dialog(panel).querySelector('.create'));

    const screen = created(server);
    expect(screen.format).toBe('adaptive');
    expect(screen.area_ids).toEqual(['salon', 'cuisine']);
    expect(screen.header.temperature).toBeNull();
    expect(screen.actions).toBeNull();
    expect(screen.pages).toHaveLength(2);
    expect(screen.pages.flatMap((one) => one.tiles).every((tile) => !('col' in tile))).toBe(true);
  });

  it('proposes a name that no screen has', async () => {
    const { server, panel } = await mount();
    server.setLayout({ ...server.layout, screens: [screenOf('m', 'My home')] } as Layout);
    await settle(panel);
    await openHome(panel);
    await click(panel, page(panel).querySelector('.duplicate'));

    expect(dialog(panel).querySelector<HTMLInputElement>('input[name="name"]')!.value).toBe(
      'My home 2',
    );
  });
});

describe('« Maison » in words', () => {
  it.each(['en', 'fr'] as const)('says whole sentences in %s', async (language) => {
    const { panel } = await mount({}, language);
    go(view(panel), { view: 'home' });
    await settle(panel);

    const text = said(page(panel));

    expect(text.length).toBeGreaterThan(200);
    expect(text.match(BROKEN)?.[0]).toBeUndefined();
  });
});
