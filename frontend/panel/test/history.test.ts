// @vitest-environment happy-dom
// Where the editor came from (specs/007, story 4; FR-042, SC-006; data-model.md `History`):
// every view reached says it on its way back, and goes there.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { go, visit, type Route } from '../src/route';
import { noFilters } from '../src/search/filters';
import { FILTERS_KEPT } from '../src/search/search';
import type { ZelligePanel } from '../src/zellige-panel';
import { FakeSettings } from './fake-settings';
import {
  clean,
  openSettings,
  page,
  prepare,
  press,
  settle,
  view,
  words,
} from './settings-fixtures';

beforeEach(prepare);
afterEach(clean);

const LIST: Route = { view: 'list' };
const SALON_PAGE: Route = { view: 'screen', id: 'salon' };
const SALON_SETTINGS: Route = { view: 'screen-settings', id: 'salon' };
const SUGGESTIONS: Route = { view: 'suggestions', id: 'salon' };
const PANELS: Route = { view: 'panels' };

const trailOf = (...routes: Route[]) => routes.reduce(visit, [LIST]);

describe('the views gone through', () => {
  it('grows with each view opened', () => {
    expect(trailOf(SALON_PAGE, SALON_SETTINGS, PANELS)).toEqual([
      LIST,
      SALON_PAGE,
      SALON_SETTINGS,
      PANELS,
    ]);
  });

  it('shrinks when the view below is asked for, whoever asks', () => {
    expect(trailOf(SALON_PAGE, SALON_SETTINGS, SALON_PAGE)).toEqual([LIST, SALON_PAGE]);
  });

  it('does not grow with the view that is already shown', () => {
    expect(trailOf(SALON_PAGE, SALON_PAGE)).toEqual([LIST, SALON_PAGE]);
  });

  it('is emptied by the list', () => {
    expect(trailOf(SALON_PAGE, SALON_SETTINGS, LIST)).toEqual([LIST]);
  });

  it('does not come back to the suggestions, nor to the creation', () => {
    expect(trailOf(SALON_PAGE, SUGGESTIONS, SALON_SETTINGS)).toEqual([
      LIST,
      SALON_PAGE,
      SALON_SETTINGS,
    ]);
    expect(trailOf({ view: 'create' }, SALON_PAGE)).toEqual([LIST, SALON_PAGE]);
  });
});

async function open(panel: ZelligePanel, route: Route) {
  go(view(panel), route);
  await settle(panel);
}

/** The panel on the list of the screens. */
async function opened(server = new FakeSettings()) {
  const panel = await openSettings(server);
  await open(panel, LIST);
  return panel;
}

const backOf = (panel: ZelligePanel) => page(panel).querySelector<HTMLButtonElement>('.back')!;
const named = (panel: ZelligePanel) => words(backOf(panel).querySelector('.back-name'));

async function back(panel: ZelligePanel) {
  backOf(panel).click();
  await settle(panel);
}

const shown = (panel: ZelligePanel) => view(panel).localName;

describe('the way back of a view', () => {
  it.each<[string, Route, string]>([
    ['a screen', SALON_PAGE, 'Screens'],
    ['the whole home', { view: 'home' }, 'Screens'],
    ['the settings of the installation', { view: 'settings' }, 'Screens'],
    ['the panels', PANELS, 'Screens'],
  ])('from %s opened on the list says the list', async (_, route, name) => {
    const panel = await opened();
    await open(panel, route);

    expect(named(panel)).toBe(name);
    expect(words(backOf(panel))).toBe(`Back ${name}`);
    await back(panel);

    expect(shown(panel)).toBe('zellige-ed-list');
  });

  it('from the settings of a screen says the screen', async () => {
    const panel = await opened();
    await open(panel, SALON_PAGE);
    await open(panel, SALON_SETTINGS);

    expect(named(panel)).toBe('Salon');
    await back(panel);

    expect(shown(panel)).toBe('zellige-ed-screen');
    expect(named(panel)).toBe('Screens');
  });

  it('from the panels goes back to the settings that opened them', async () => {
    const panel = await opened();
    await open(panel, SALON_PAGE);
    await open(panel, SALON_SETTINGS);
    await open(panel, PANELS);

    expect(named(panel)).toBe('Salon');
    await back(panel);

    expect(shown(panel)).toBe('zellige-ed-screen-settings');
    expect(named(panel)).toBe('Salon');
  });

  it.each<[Route, string, string]>([
    [{ view: 'home' }, 'Home', 'zellige-ed-home'],
    [{ view: 'settings' }, 'Settings', 'zellige-ed-installation'],
  ])('from the panels opened on %o says it', async (route, name, element) => {
    const panel = await opened();
    await open(panel, route);
    await open(panel, PANELS);

    expect(named(panel)).toBe(name);
    await back(panel);

    expect(shown(panel)).toBe(element);
  });

  it('is what « Later » does on the panels', async () => {
    const panel = await opened();
    await open(panel, SALON_PAGE);
    await open(panel, SALON_SETTINGS);
    await open(panel, PANELS);

    await press(panel, page(panel), 'Later');

    expect(shown(panel)).toBe('zellige-ed-screen-settings');
  });

  it('from the suggestions goes back to the screen, not to the list', async () => {
    const panel = await opened();
    await open(panel, SALON_PAGE);
    await open(panel, SUGGESTIONS);

    expect(named(panel)).toBe('Salon');
    await back(panel);

    expect(shown(panel)).toBe('zellige-ed-screen');
    expect(named(panel)).toBe('Screens');
  });

  it('skips a screen that was deleted since', async () => {
    const server = new FakeSettings();
    const panel = await opened(server);
    await open(panel, { view: 'screen', id: 'cuisine' });
    await open(panel, SALON_PAGE);
    expect(named(panel)).toBe('Cuisine');

    server.setLayout({
      ...server.layout,
      screens: server.layout.screens.filter((screen) => screen.id !== 'cuisine'),
    });
    await settle(panel);

    expect(named(panel)).toBe('Screens');
    await back(panel);
    expect(shown(panel)).toBe('zellige-ed-list');
  });

  it('keeps the filters of a screen while it is somewhere on the way (FR-014)', async () => {
    const panel = await opened();
    await open(panel, SALON_PAGE);
    const filters = { ...noFilters(), query: 'lamp' };
    view(panel).dispatchEvent(
      new CustomEvent(FILTERS_KEPT, {
        detail: { screenId: 'salon', filters },
        bubbles: true,
        composed: true,
      }),
    );
    const given = () => (view(panel) as unknown as { filters?: unknown }).filters;

    await open(panel, SALON_SETTINGS);
    await open(panel, PANELS);
    await back(panel);
    await back(panel);

    expect(given()).toBe(filters);

    await back(panel);
    await open(panel, SALON_PAGE);

    expect(given()).toBeUndefined();
  });

  it('reads the dashboards again where an arrival does', async () => {
    const panel = await opened();
    await open(panel, SALON_PAGE);
    await open(panel, SALON_SETTINGS);
    await open(panel, PANELS);
    const store = (panel as unknown as { store: { readDashboards(): void } }).store;
    const read = vi.spyOn(store, 'readDashboards');

    await back(panel);

    expect(read).toHaveBeenCalled();
  });
});
