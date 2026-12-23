// @vitest-environment happy-dom
// A screen as a dashboard of Home Assistant (specs/007, story 3; FR-030 to FR-032, FR-037,
// FR-038): the group of the settings, the window that creates it, the entry of the menu « … »,
// the badge of the list and the question when the screen is deleted.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HOME_SCREEN_ID } from '@zellige/shared/layout';

import { go } from '../src/route';
import type { ZelligePanel } from '../src/zellige-panel';
import { FakeSettings } from './fake-settings';
import {
  clean,
  input,
  openSettings,
  page,
  prepare,
  press,
  settle,
  typeIn,
  view,
  words,
} from './settings-fixtures';

beforeEach(prepare);
afterEach(clean);

const card = (screen: string) => ({ type: 'custom:zellige-card', screen });
const onlyCard = (screen: string) => ({ views: [{ type: 'panel', cards: [card(screen)] }] });

function withDashboard(server: FakeSettings, screen = 'salon', title = 'Salon') {
  server.lovelace.add(`zellige-${screen.replace('_', '')}`, onlyCard(screen), { title });
}

const group = (panel: ZelligePanel) => page(panel).querySelector('.dashboard-group')!;
const windowOf = (root: ShadowRoot) =>
  root.querySelector('zellige-ed-dashboard-window')?.shadowRoot ?? undefined;
const asked = (panel: ZelligePanel) =>
  page(panel).querySelector('zellige-ed-ask')?.shadowRoot ?? undefined;

async function goTo(panel: ZelligePanel, route: Parameters<typeof go>[1]) {
  go(view(panel), route);
  await settle(panel);
}

const pills = (panel: ZelligePanel) =>
  Array.from(page(panel).querySelectorAll('.card, .home-card'))
    .filter((one) => one.querySelector('.pill'))
    .map((one) => words(one.querySelector('h2')));

describe('the group of the settings (FR-030)', () => {
  it('offers to create one, and opens the window with what FR-031 asks', async () => {
    const panel = await openSettings(new FakeSettings());

    expect(words(group(panel))).toContain('Home Assistant dashboard');
    await press(panel, group(panel), 'Create');

    const dialog = windowOf(page(panel))!;
    expect(input(dialog, 'input[name="title"]').value).toBe('Salon');
    expect(input(dialog, 'input[name="icon"]').value).toBe('mdi:view-grid');
    expect(input(dialog, 'input[name="sidebar"]').checked).toBe(true);
    expect(input(dialog, 'input[name="admin"]').checked).toBe(false);
    expect(words(dialog)).toContain('managed there like the others');
  });

  it('creates it as asked, then offers to open and to manage it', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);
    await press(panel, group(panel), 'Create');
    const dialog = windowOf(page(panel))!;
    await typeIn(panel, input(dialog, 'input[name="title"]'), 'Evening');
    await typeIn(panel, input(dialog, 'input[name="icon"]'), 'mdi:sofa');
    input(dialog, 'input[name="admin"]').click();

    await press(panel, dialog, 'Create the dashboard');

    expect(server.lovelace.writes[0]).toMatchObject({
      url_path: 'zellige-salon',
      title: 'Evening',
      icon: 'mdi:sofa',
      show_in_sidebar: true,
      require_admin: true,
    });
    expect(server.lovelace.configs.get('zellige-salon')).toEqual(onlyCard('salon'));
    expect(words(windowOf(page(panel)))).toContain('Dashboard created');

    await press(panel, windowOf(page(panel))!, 'Close');

    expect(windowOf(page(panel))).toBeUndefined();
    expect(words(group(panel))).toContain('Open');
    expect(words(group(panel))).toContain('Manage it in Home Assistant');
    expect(group(panel).querySelector('.create')).toBeNull();
    // Creating a dashboard writes nothing of Zellige.
    expect(server.writes).toEqual([]);
    expect(server.callService).not.toHaveBeenCalled();
  });

  it('opens and manages it in the page of Home Assistant', async () => {
    const server = new FakeSettings();
    withDashboard(server);
    const panel = await openSettings(server);
    const assign = vi.fn();
    vi.spyOn(window, 'parent', 'get').mockReturnValue({ location: { assign } } as never);

    await press(panel, group(panel), 'Open');
    await press(panel, group(panel), 'Manage it in Home Assistant');

    expect(assign.mock.calls).toEqual([['/zellige-salon'], ['/config/lovelace/dashboards']]);
  });

  it('asks for a title and an icon that Home Assistant takes, and writes nothing meanwhile', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);
    await press(panel, group(panel), 'Create');
    const dialog = windowOf(page(panel))!;

    await typeIn(panel, input(dialog, 'input[name="title"]'), '  ');
    await press(panel, dialog, 'Create the dashboard');
    expect(words(dialog.querySelector('[role="alert"]'))).toBe('Give it a title.');

    await typeIn(panel, input(dialog, 'input[name="title"]'), 'Salon');
    await typeIn(panel, input(dialog, 'input[name="icon"]'), 'sofa');
    await press(panel, dialog, 'Create the dashboard');
    expect(words(dialog.querySelector('[role="alert"]'))).toContain('mdi:sofa');
    expect(server.lovelace.writes).toEqual([]);
  });

  it('says how to add one by hand when Home Assistant refuses, and nothing technical (FR-038)', async () => {
    const server = new FakeSettings();
    server.lovelace.refuse.add('lovelace/dashboards/create');
    const panel = await openSettings(server);
    await press(panel, group(panel), 'Create');

    await press(panel, windowOf(page(panel))!, 'Create the dashboard');

    const said = words(windowOf(page(panel))!.querySelector('[role="alert"]'));
    expect(said).toContain('“Add dashboard”');
    expect(said).not.toContain('unknown_error');
    await press(panel, windowOf(page(panel))!, 'Cancel');
    expect(windowOf(page(panel))).toBeUndefined();
    expect(words(group(panel))).toContain('Create');
  });

  it('is on the page of « Maison » too', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);
    await goTo(panel, { view: 'home' });

    await press(panel, group(panel), 'Create');
    expect(input(windowOf(page(panel))!, 'input[name="title"]').value).toBe('Home');
    await press(panel, windowOf(page(panel))!, 'Create the dashboard');

    expect(server.lovelace.configs.get('zellige-home')).toEqual(onlyCard(HOME_SCREEN_ID));
  });
});

describe('the entry of the menu « … »', () => {
  it.each([
    ['a square screen', 'salon'],
    ['an adaptive screen', 'adaptive'],
  ])('opens the window on %s', async (_what, id) => {
    const server = new FakeSettings();
    server.layout = {
      ...server.layout,
      screens: server.layout.screens.map((screen) =>
        screen.id === 'salon' && id === 'adaptive' ? { ...screen, format: 'adaptive' } : screen,
      ),
    };
    const panel = await openSettings(server);
    await goTo(panel, { view: 'screen', id: 'salon' });
    // An adaptive screen is arranged by another element, which has the menu in its own bar.
    const menu = () => {
      const order = page(panel).querySelector('zellige-ed-order')?.shadowRoot ?? page(panel);
      return order.querySelector('zellige-ed-page-menu')!.shadowRoot!;
    };

    (menu().querySelector('.opener') as HTMLElement).click();
    await settle(panel);
    await press(panel, menu(), 'Make it a dashboard');

    expect(input(windowOf(menu())!, 'input[name="title"]').value).toBe('Salon');
    await press(panel, windowOf(menu())!, 'Cancel');
    expect(windowOf(menu())).toBeUndefined();
  });
});

describe('the badge of the list (FR-032)', () => {
  it('marks the screens that have a dashboard, « Maison » too', async () => {
    const server = new FakeSettings();
    server.home = {
      rooms: [{ area_id: 'salon', name: 'Salon', temperature: null, hidden: false, devices: [] }],
    };
    withDashboard(server, 'cuisine');
    withDashboard(server, HOME_SCREEN_ID);
    const panel = await openSettings(server);

    await goTo(panel, { view: 'list' });

    expect(pills(panel)).toEqual(['Home', 'Cuisine']);
    expect(words(page(panel).querySelector('.pill'))).toBe('Dashboard');
  });

  it('follows what exists in Home Assistant', async () => {
    const server = new FakeSettings();
    withDashboard(server);
    const panel = await openSettings(server);
    await goTo(panel, { view: 'list' });
    expect(pills(panel)).toEqual(['Salon']);

    // Deleted in the pages of Home Assistant, then back to Zellige.
    server.lovelace.dashboards = [];
    document.dispatchEvent(new Event('visibilitychange'));
    await settle(panel);

    expect(pills(panel)).toEqual([]);
  });

  it('shows none when the dashboards cannot be read', async () => {
    const server = new FakeSettings();
    withDashboard(server);
    server.lovelace.refuse.add('lovelace/dashboards/list');
    const panel = await openSettings(server);

    await goTo(panel, { view: 'list' });

    expect(pills(panel)).toEqual([]);
    expect(page(panel).querySelector('[role="alert"]')).toBeNull();
  });
});

describe('deleting a screen that has a dashboard (FR-037)', () => {
  async function ask(server: FakeSettings) {
    const panel = await openSettings(server);
    await press(panel, page(panel), 'Delete the screen');
    return panel;
  }

  it('offers to delete it too, unchecked, and keeps it unless checked', async () => {
    const server = new FakeSettings();
    withDashboard(server);
    const panel = await ask(server);
    const box = input(asked(panel)!, 'input[type="checkbox"]');
    expect(box.checked).toBe(false);
    expect(words(box.closest('label'))).toBe('Also delete its dashboard “Salon”');

    await press(panel, asked(panel)!, 'Delete the screen');

    expect(view(panel).localName).toBe('zellige-ed-list');
    expect(server.lovelace.dashboards).toHaveLength(1);
  });

  it('deletes it once checked, after the screen', async () => {
    const server = new FakeSettings();
    withDashboard(server);
    const panel = await ask(server);

    input(asked(panel)!, 'input[type="checkbox"]').click();
    await press(panel, asked(panel)!, 'Delete the screen');

    expect(server.layout.screens.map((screen) => screen.id)).not.toContain('salon');
    expect(server.lovelace.dashboards).toEqual([]);
  });

  it('keeps it when the screen is not deleted', async () => {
    const server = new FakeSettings();
    withDashboard(server);
    server.refuseDelete = 'conflict';
    const panel = await ask(server);

    input(asked(panel)!, 'input[type="checkbox"]').click();
    await press(panel, asked(panel)!, 'Delete the screen');

    expect(server.lovelace.dashboards).toHaveLength(1);
  });

  it('names a dashboard that holds more, and never deletes it', async () => {
    const server = new FakeSettings();
    server.lovelace.add(
      'mine',
      { views: [{ cards: [card('salon'), { type: 'markdown' }] }] },
      { title: 'Evening' },
    );
    const panel = await ask(server);

    expect(words(asked(panel))).toContain('The dashboard “Evening” is kept.');
    expect(asked(panel)!.querySelector('input[type="checkbox"]')).toBeNull();
    await press(panel, asked(panel)!, 'Delete the screen');

    expect(server.lovelace.dashboards).toHaveLength(1);
  });
});
