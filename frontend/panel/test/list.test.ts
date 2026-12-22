// @vitest-environment happy-dom
// The list of the screens (tasks.md, T064; FR-009 to FR-012; specs/005-simplified-screens,
// FR-020): a large drawing by screen, its name and its panel, and one button in the colour.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Layout, Screen } from '@zellige/shared/layout';
import { homeAssistantLocalize } from '../../shared/test/localize';

import { GO, type Route } from '../src/route';
import type { EditorState } from '../src/store/store';
import { ZelligeEdList } from '../src/list/list';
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
const words = (node: Node) => node.textContent!.replace(/\s+/g, ' ').trim();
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

  it('shows one card by screen, in the order of the screens, with its name', async () => {
    const list = await mount(layoutOf(SALON, CUISINE, CHAMBRE));

    expect(cards(list).map((card) => card.querySelector('h2')!.textContent!.trim())).toEqual([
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

  it('says neither the mode, nor the number of pages, nor the number of screens', async () => {
    const list = await mount(layoutOf(SALON, CUISINE, CHAMBRE));

    const said = root(list).textContent!;

    for (const word of ['mode', 'page', 'wall screen']) expect(said).not.toContain(word);
  });

  it('opens a screen from anywhere on its card, and says which one to a screen reader', async () => {
    const list = await mount(layoutOf(SALON, CUISINE));
    const routes = wanted(list);

    const buttons = cards(list)[1]!.querySelectorAll('button');
    expect(buttons).toHaveLength(1);
    buttons[0]!.click();

    expect(buttons[0]!.getAttribute('aria-label')).toBe('Edit Cuisine');
    expect(routes).toEqual([{ view: 'screen', id: 'cuisine' }]);
    // The name stretches its touch over the whole card, drawing included.
    const css = ZelligeEdList.styles
      .map((one) => (one as { cssText?: string }).cssText ?? '')
      .join(' ')
      .replace(/\s+/g, ' ');
    expect(css).toMatch(/\.open::after \{ content: ''; position: absolute; inset: 0;/);
    expect(css).toMatch(/\.card \{ position: relative;/);
  });

  it('offers « New screen » alone in the colour, the settings and « Connect a panel »', async () => {
    const list = await mount(layoutOf(SALON));
    const routes = wanted(list);

    expect(Array.from(root(list).querySelectorAll('.primary'), words)).toEqual(['New screen']);
    button(list, 'New screen').click();
    button(list, 'Settings').click();
    button(list, 'Connect a panel').click();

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
      'Online',
      'Offline for 3 h',
      'No panel',
    ]);
  });

  it('says it in French', async () => {
    const list = await mount(
      layoutOf(SALON, CUISINE),
      'fr',
      heard([seen(ONE, 1, 12, { screen_id: 'salon' })]),
    );

    expect(cards(list).map((card) => presence(card))).toEqual(['En ligne', 'Aucun panneau']);
  });

  it('shows an empty state with one action when there is no screen', async () => {
    const list = await mount(layoutOf());
    const routes = wanted(list);

    expect(root(list).querySelector('.empty h2')!.textContent).toBe('No wall screen yet');
    expect(Array.from(root(list).querySelectorAll('.primary'), words)).toEqual([
      'Create my first screen',
    ]);
    expect(button(list, 'New screen')).toBeUndefined();

    button(list, 'Create my first screen').click();

    expect(routes).toEqual([{ view: 'create' }]);
  });

  it('is in French, with the words of the mockups', async () => {
    const list = await mount(layoutOf(SALON, CUISINE, CHAMBRE), 'fr');

    expect(root(list).querySelector('h1')!.textContent).toBe('Écrans');
    expect(button(list, 'Nouvel écran')).toBeDefined();
    expect(cards(list)[0]!.querySelector('button')!.getAttribute('aria-label')).toBe(
      'Modifier Salon',
    );
    expect(button(list, 'Brancher un panneau')).toBeDefined();
  });

  it('is in French when empty', async () => {
    const list = await mount(layoutOf(), 'fr');

    expect(root(list).querySelector('.empty h2')!.textContent).toBe(
      "Aucun écran mural pour l'instant",
    );
    expect(button(list, 'Créer mon premier écran')).toBeDefined();
  });

  it('never commands a device, and writes nothing', async () => {
    const list = await mount(layoutOf(SALON, CUISINE));

    for (const one of Array.from(root(list).querySelectorAll('button'))) one.click();

    expect(server.callService).not.toHaveBeenCalled();
    expect(server.callWS).not.toHaveBeenCalled();
  });

  // The first real Home Assistant (T175) showed the pills of a card on three lines: the name
  // and the state of the panel go to two lines rather than past the card.
  it('lets the state of the panel go to the next line rather than past its card', () => {
    const css = ZelligeEdList.styles
      .map((one) => (one as { cssText?: string }).cssText ?? '')
      .join(' ')
      .replace(/\s+/g, ' ');

    expect(css).toMatch(/\.foot \{ display: flex; flex-wrap: wrap;/);
    expect(css).toMatch(/h2 \{[^}]*overflow-wrap: anywhere;/);
  });
});
