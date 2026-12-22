// @vitest-environment happy-dom
// Every view of the editor, in English and in French (tasks.md, T171; SC-012; FR-057): what a
// person reads is made of whole sentences. No key of a text, no hole of a text that carries a
// value, no message of Home Assistant or of the translations. The 33 domains have their own
// test (`domains-text.test.ts`); this one walks the views, and a few of their small windows.
import './setup';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Layout } from '@zellige/shared/layout';
import type { Suggestion } from '@zellige/shared/websocket/suggestions-subscribe';

import { homeAssistantLocalize } from '../../shared/test/localize';
import { go, type Route } from '../src/route';
import '../src/zellige-panel';
import type { ZelligePanel } from '../src/zellige-panel';
import { panelOf } from './fake-zellige';
import { FakeSettings, layoutOfHouse, STATES_OF_SETTINGS } from './fake-settings';
import { BROKEN, said } from './said';
import { clean, prepare, settle, view } from './settings-fixtures';

const AGO = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

const SUGGESTIONS: Suggestion[] = [
  {
    screen_id: 'salon',
    kind: 'new_device',
    entity_id: 'light.corner',
    since: AGO(48),
    size: 'small',
    sizes: ['small', 'medium'],
    place: { page: 0, col: 3, row: 0 },
  },
  { screen_id: 'salon', kind: 'unreachable', entity_id: 'switch.plug', since: AGO(80) },
  { screen_id: 'salon', kind: 'gone', entity_id: 'cover.shutter', since: null },
];

const ROUTES: Array<[string, Route]> = [
  ['the list', { view: 'list' }],
  ['the new screen', { view: 'create' }],
  ['a screen', { view: 'screen', id: 'salon' }],
  ['its settings', { view: 'screen-settings', id: 'salon' }],
  ['its suggestions', { view: 'suggestions', id: 'salon' }],
  ['the settings of the installation', { view: 'settings' }],
  ['the panels', { view: 'panels' }],
];

async function mount(language: 'en' | 'fr', layout: Layout = layoutOfHouse()) {
  const server = new FakeSettings(layout);
  server.suggestions = { suggestions: SUGGESTIONS, ignored: [] };
  server.setPanels([
    panelOf('a'.repeat(16), 1, { name: 'Hall', screen_id: 'salon', seen_at: AGO(0.001) }),
    panelOf('b'.repeat(16), 2, { screen_id: 'cuisine', seen_at: AGO(5) }),
    panelOf('c'.repeat(16), 3),
  ]);
  server.setLayout(layout, { screens: { salon: 2 }, home: 1 });
  const panel = document.createElement('zellige-panel') as ZelligePanel;
  panel.hass = server.hass({
    states: STATES_OF_SETTINGS,
    language,
    loadBackendTranslation: async () => homeAssistantLocalize(language),
  });
  document.body.append(panel);
  await settle(panel);
  return { panel, server };
}

async function walk(panel: ZelligePanel, route: Route): Promise<string> {
  go(view(panel), route);
  await settle(panel);
  return said(panel.shadowRoot!);
}

beforeEach(prepare);
afterEach(clean);

describe.each(['en', 'fr'] as const)('every view of the editor, in %s', (language) => {
  it.each(ROUTES)('shows no raw key, hole or technical message on %s', async (_name, route) => {
    const { panel } = await mount(language);

    const text = await walk(panel, route);

    expect(text.length).toBeGreaterThan(40);
    expect(text.match(BROKEN)?.[0]).toBeUndefined();
  });

  it('shows none on the list of a house without a screen', async () => {
    const { panel } = await mount(language, { ...layoutOfHouse(), screens: [] });

    const text = await walk(panel, { view: 'list' });

    expect(text.length).toBeGreaterThan(40);
    expect(text.match(BROKEN)?.[0]).toBeUndefined();
  });

  it('shows none on the page « Home », the tab of the screen that says the most', async () => {
    const { panel } = await mount(language);
    await walk(panel, { view: 'screen', id: 'salon' });
    const tabs = view(panel).shadowRoot!.querySelector('zellige-ed-tabs')!.shadowRoot!;
    tabs.querySelector<HTMLElement>('[data-home]')!.click();
    await settle(panel);

    const text = said(panel.shadowRoot!);

    expect(text.length).toBeGreaterThan(40);
    expect(text.match(BROKEN)?.[0]).toBeUndefined();
  });

  it('shows none while the connection is lost', async () => {
    const { panel, server } = await mount(language);
    server.connected = false;
    panel.hass = server.hass({
      states: STATES_OF_SETTINGS,
      language,
      loadBackendTranslation: async () => homeAssistantLocalize(language),
    });

    const text = await walk(panel, { view: 'list' });

    expect(text.match(BROKEN)?.[0]).toBeUndefined();
  });
});
