// @vitest-environment happy-dom
// The list of the screens (tasks.md, T064; FR-009 to FR-012; mockups ED-1, ED-11).
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Layout, Screen } from '@zellige/shared/layout';
import { homeAssistantLocalize } from '../../shared/test/localize';

import { GO, type Route } from '../src/route';
import type { EditorState } from '../src/store/store';
import { hasHomePage, ZelligeEdList } from '../src/list/list';
import type { WallPanel } from '@zellige/shared/websocket/panels-subscribe';
import type { PanelsState } from '../src/panels/presence';
import { FakeZellige, layoutOf, NO_ROOMS, panelOf, screenOf } from './fake-zellige';

const server = new FakeZellige();

const stateOf = (layout: Layout | undefined): EditorState => ({
  layout,
  unreadable: { screens: {}, home: 0 },
  rooms: NO_ROOMS,
  catalog: undefined,
  connected: true,
});

const SALON = screenOf('salon', 'Salon', {
  mode: 'auto',
  pages: [{ tiles: [] }, { tiles: [] }],
});
const CUISINE = screenOf('cuisine', 'Cuisine', { mode: 'light' });
const CHAMBRE = screenOf('chambre', 'Chambre', { mode: 'dark' });

const HOME_TILE = {
  col: 0,
  row: 0,
  size: 'small',
  kind: 'entity',
  entity_id: 'light.desk',
} as const;

function withHome(...screens: Screen[]): Layout {
  const layout = layoutOf(...screens);
  layout.home.tiles = [HOME_TILE];
  return layout;
}

const NOW = '2026-12-22T09:40:12+00:00';
const ONE = 'k3m9x2q7v1b8n4c6';
const TWO = 'b7d2f9a4c1e8m5q3';

const heard = (panels: WallPanel[]): PanelsState => ({
  now: NOW,
  panels,
  received: Date.parse(NOW),
});

const seen = (id: string, number: number, seconds: number, extra: Partial<WallPanel> = {}) =>
  panelOf(id, number, {
    seen_at: new Date(Date.parse(NOW) - seconds * 1000).toISOString().replace('.000Z', '+00:00'),
    ...extra,
  });

const presence = (card: Element) =>
  card.querySelector('zellige-ed-presence')!.shadowRoot!.textContent!.replace(/\s+/g, ' ').trim();

async function mount(
  layout: Layout | undefined,
  language: 'en' | 'fr' = 'en',
  panels?: PanelsState,
) {
  const list = document.createElement('zellige-ed-list') as ZelligeEdList;
  list.hass = server.hass({ language }) as Hass;
  list.localize = homeAssistantLocalize(language);
  list.state = { ...stateOf(layout), panels };
  document.body.append(list);
  await list.updateComplete;
  return list;
}

const root = (list: ZelligeEdList) => list.shadowRoot!;
const cards = (list: ZelligeEdList) => Array.from(root(list).querySelectorAll('.card'));
const button = (list: ZelligeEdList, label: string) =>
  Array.from(root(list).querySelectorAll('button')).find((one) =>
    one.textContent!.trim().startsWith(label),
  )!;
const wanted = (list: ZelligeEdList) => {
  const routes: Route[] = [];
  list.addEventListener(GO, (event) => routes.push((event as CustomEvent<Route>).detail));
  return routes;
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.parse(NOW));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the list of the screens', () => {
  it('waits for the screens without saying there are none', async () => {
    const list = await mount(undefined);

    expect(root(list).textContent).toContain('Loading…');
    expect(root(list).textContent).not.toContain('No wall screen yet');
    expect(cards(list)).toHaveLength(0);
  });

  it('says how many wall screens there are', async () => {
    expect(root(await mount(layoutOf(SALON))).querySelector('.count')!.textContent).toBe(
      '1 wall screen',
    );
    expect(
      root(await mount(layoutOf(SALON, CUISINE, CHAMBRE))).querySelector('.count')!.textContent,
    ).toBe('3 wall screens');
  });

  it('shows one card by screen, in the order of the screens, with its name', async () => {
    const list = await mount(layoutOf(SALON, CUISINE, CHAMBRE));

    expect(cards(list).map((card) => card.querySelector('h2')!.textContent)).toEqual([
      'Salon',
      'Cuisine',
      'Chambre',
    ]);
  });

  it('draws the first page of each screen in its own mode', async () => {
    const list = await mount(layoutOf(SALON, CUISINE, CHAMBRE));

    const drawn = Array.from(root(list).querySelectorAll('zellige-ed-preview')).map((preview) => [
      (preview as unknown as { screen: Screen }).screen.id,
      (preview as unknown as { index?: number }).index ?? 0,
    ]);
    expect(drawn).toEqual([
      ['salon', 0],
      ['cuisine', 0],
      ['chambre', 0],
    ]);
    // Drawn for real: the page of each, in the mode of its screen and not the editor's.
    const papers = await Promise.all(
      Array.from(
        root(list).querySelectorAll<HTMLElement & { updateComplete: Promise<unknown> }>(
          'zellige-ed-preview',
        ),
      ).map(async (preview) => {
        await preview.updateComplete;
        return preview
          .shadowRoot!.querySelector<HTMLElement>('.frame')!
          .style.getPropertyValue('--paper');
      }),
    );
    expect(papers).toEqual(['#f1f2ee', '#f1f2ee', '#111210']);
  });

  it('says the mode of each screen', async () => {
    const list = await mount(layoutOf(SALON, CUISINE, CHAMBRE));

    expect(cards(list).map((card) => card.querySelectorAll('.meta')[0]!.textContent)).toEqual([
      'Auto mode',
      'Light mode',
      'Dark mode',
    ]);
  });

  it('says how many pages each has, with the page « Home » when a panel turns to one', async () => {
    const without = await mount(layoutOf(SALON, CUISINE));
    expect(cards(without).map((card) => card.querySelectorAll('.meta')[1]!.textContent)).toEqual([
      '2 pages',
      '1 page',
    ]);

    const list = await mount(withHome(SALON, CUISINE));
    expect(cards(list).map((card) => card.querySelectorAll('.meta')[1]!.textContent)).toEqual([
      '2 pages and the Home page',
      '1 page and the Home page',
    ]);
  });

  it('reads the home page of a screen as the wall does', () => {
    const own = screenOf('salon', 'Salon', { home: { weather: null, tiles: [HOME_TILE] } });
    const ownEmpty = screenOf('salon', 'Salon', { home: { weather: null, tiles: [] } });
    const shared = withHome(CUISINE);
    // The shared page hides the room of the panel it is shown on: a page with only that room
    // is no page.
    const onlyThatRoom = layoutOf(CUISINE);
    onlyThatRoom.home.tiles = [
      { col: 0, row: 0, size: 'small', kind: 'screen', screen_id: 'cuisine' },
    ];

    const ownOnlyThatRoom = screenOf('salon', 'Salon', {
      home: {
        weather: null,
        tiles: [{ col: 0, row: 0, size: 'small', kind: 'screen', screen_id: 'salon' }],
      },
    });

    expect(hasHomePage(layoutOf(own), own)).toBe(true);
    expect(hasHomePage(withHome(ownOnlyThatRoom), ownOnlyThatRoom)).toBe(false);
    expect(hasHomePage(shared, ownEmpty)).toBe(false);
    expect(hasHomePage(shared, CUISINE)).toBe(true);
    expect(hasHomePage(onlyThatRoom, CUISINE)).toBe(false);
    expect(hasHomePage(layoutOf(CUISINE), CUISINE)).toBe(false);
  });

  it('opens a screen from « Edit », and says which one to a screen reader', async () => {
    const list = await mount(layoutOf(SALON, CUISINE));
    const routes = wanted(list);

    const edit = cards(list)[1]!.querySelector('button')!;
    edit.click();

    expect(edit.textContent!.trim()).toBe('Edit');
    expect(edit.getAttribute('aria-label')).toBe('Edit Cuisine');
    expect(routes).toEqual([{ view: 'screen', id: 'cuisine' }]);
  });

  it('offers « New screen », « Settings » and « Connect a panel »', async () => {
    const list = await mount(layoutOf(SALON));
    const routes = wanted(list);

    button(list, 'New screen').click();
    button(list, 'Settings').click();
    button(list, 'See the addresses').click();

    expect(root(list).querySelector('.panels h2')!.textContent).toBe('Connect a panel');
    expect(routes).toEqual([{ view: 'create' }, { view: 'settings' }, { view: 'panels' }]);
  });

  it('says nothing of suggestions, which no lot brings yet', async () => {
    const list = await mount(layoutOf(SALON, CUISINE));

    const words = root(list).textContent!.toLowerCase();

    expect(words).not.toContain('suggestion');
    expect(words).not.toContain('nothing to report');
    expect(root(list).querySelector('[role="tablist"], .filter')).toBeNull();
  });

  it('says nothing of the panels until the server has told of them', async () => {
    const list = await mount(layoutOf(SALON, CUISINE));

    const states = cards(list).map((card) => presence(card));

    expect(states).toEqual(['', '']);
  });

  it('says on each card whether a panel shows the screen (FR-047)', async () => {
    const list = await mount(
      layoutOf(SALON, CUISINE, CHAMBRE),
      'en',
      heard([
        seen(ONE, 1, 12, { screen_id: 'salon' }),
        seen(TWO, 2, 3 * 3600, { screen_id: 'cuisine', name: 'Kitchen wall' }),
        seen('c'.repeat(16), 3, 20, { screen_id: 'salon' }),
      ]),
    );

    expect(cards(list).map((card) => presence(card))).toEqual([
      'Online 2 panels online',
      'Offline for 3 h Kitchen wall',
      'No panel',
    ]);
  });

  it('says it in French', async () => {
    const list = await mount(
      layoutOf(SALON, CUISINE),
      'fr',
      heard([seen(ONE, 1, 12, { screen_id: 'salon' })]),
    );

    expect(cards(list).map((card) => presence(card))).toEqual([
      'En ligne Panneau 1 · vu il y a 12 s',
      'Aucun panneau',
    ]);
  });

  it('shows an empty state with its three steps when there is no screen', async () => {
    const list = await mount(layoutOf());
    const routes = wanted(list);

    expect(root(list).querySelector('.empty h2')!.textContent).toBe('No wall screen yet');
    expect(
      Array.from(root(list).querySelectorAll('.steps li')).map(
        (step) => step.querySelector('strong')!.textContent,
      ),
    ).toEqual(['Pick a room', 'Adjust the tiles', 'Connect the panel']);
    expect(root(list).querySelector('.count')).toBeNull();
    expect(root(list).querySelector('.panels')).toBeNull();

    button(list, 'Create my first screen').click();
    button(list, 'New screen').click();

    expect(routes).toEqual([{ view: 'create' }, { view: 'create' }]);
  });

  it('is in French, with the words of the mockups', async () => {
    const list = await mount(withHome(SALON, CUISINE, CHAMBRE), 'fr');

    expect(root(list).querySelector('h1')!.textContent).toBe('Écrans');
    expect(root(list).querySelector('.count')!.textContent).toBe('3 écrans muraux');
    expect(cards(list)[0]!.querySelectorAll('.meta')[0]!.textContent).toBe('Mode auto');
    expect(cards(list)[0]!.querySelectorAll('.meta')[1]!.textContent).toBe(
      '2 pages et la page Maison',
    );
    expect(cards(list)[1]!.querySelectorAll('.meta')[1]!.textContent).toBe(
      '1 page et la page Maison',
    );
    expect(button(list, 'Modifier')).toBeDefined();
    expect(button(list, 'Brancher un panneau')).toBeUndefined();
    expect(root(list).querySelector('.panels h2')!.textContent).toBe('Brancher un panneau');
  });

  it('is in French when empty', async () => {
    const list = await mount(layoutOf(), 'fr');

    expect(root(list).querySelector('.empty h2')!.textContent).toBe(
      "Aucun écran mural pour l'instant",
    );
    expect(button(list, 'Créer mon premier écran')).toBeDefined();
    expect(
      Array.from(root(list).querySelectorAll('.steps strong')).map((step) => step.textContent),
    ).toEqual(['Choisis une pièce', 'Retouche les cellules', 'Branche le panneau']);
  });

  it('never commands a device, and writes nothing', async () => {
    const list = await mount(layoutOf(SALON, CUISINE));

    for (const one of Array.from(root(list).querySelectorAll('button'))) one.click();

    expect(server.callService).not.toHaveBeenCalled();
    expect(server.callWS).not.toHaveBeenCalled();
  });

  // The first real Home Assistant (T175) showed the pills of a card on three lines, the
  // suggestions one pressed against the edge: the column beside the drawing was 112 px wide.
  // happy-dom draws nothing, so the sizes are read back from the styles, and 201 px is what the
  // longest line, « 9 suggestions en attente », measured in Chrome at 14 px.
  describe('the room a card leaves for its pills', () => {
    const css = ZelligeEdList.styles
      .map((one) => (one as { cssText?: string }).cssText ?? '')
      .join(' ')
      .replace(/\s+/g, ' ');
    const PILL = 201;
    const px = (rule: RegExp): number => Number(rule.exec(css)?.[1]);

    it('keeps a column of two hundred pixels beside the drawing, in the grid', () => {
      const column = px(/grid-template-columns: repeat\(auto-fill, minmax\((\d+)px/);
      const thumb = px(/\.thumb \{[^}]*?flex: 0 0 (\d+)px/);
      const gap = px(/\.card \{[^}]*?gap: (\d+)px/);
      const padding = px(/\.card \{[^}]*?padding: (\d+)px/);
      const border = 2;
      const margins = 2 * padding + 2 * border + gap;
      const drawing = thumb + 2 * 6;

      expect(column - margins - drawing).toBeGreaterThanOrEqual(PILL);
    });

    it('never lets a pill go past its column', () => {
      expect(css).toMatch(/\.suggestions \{[^}]*?max-width: 100%/);
    });
  });
});
