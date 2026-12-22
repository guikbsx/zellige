// @vitest-environment happy-dom
// The open screen, simpler (specs/005-simplified-screens, FR-021 and FR-022): one bar, the pages
// as a selector above the preview, and one thing at a time in the right column.
import './setup';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Suggestion } from '@zellige/shared/websocket/suggestions-subscribe';

import type { ZelligePanel } from '../src/zellige-panel';
import {
  cleanScreenTests,
  click,
  DAY,
  hit,
  inside,
  lastWrite,
  open,
  parts,
  resetScreenTests,
  rows,
  salon,
  server,
  state,
  STATES_NAMED,
  hass,
  settle,
  type,
  names,
  words,
} from './screen-fixtures';

const NEW: Suggestion = {
  screen_id: 'salon',
  kind: 'new_device',
  entity_id: 'light.corner',
  since: new Date(Date.now() - 2 * DAY).toISOString(),
  size: 'small',
  sizes: ['small', 'medium'],
  place: { page: 0, col: 3, row: 0 },
};

beforeEach(resetScreenTests);
afterEach(() => {
  cleanScreenTests();
  server.suggestions = { suggestions: [], ignored: [] };
});

const header = (panel: ZelligePanel) => inside<HTMLElement>(parts(panel).root, 'header.top');
const tabs = (panel: ZelligePanel) => inside(parts(panel).root, 'zellige-ed-tabs').shadowRoot!;
const menu = (panel: ZelligePanel) => inside(parts(panel).root, 'zellige-ed-page-menu').shadowRoot!;
const menuItems = (panel: ZelligePanel) =>
  Array.from(menu(panel).querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
const devices = (panel: ZelligePanel) =>
  inside<HTMLElement>(parts(panel).root, 'zellige-ed-devices');

describe('the bar of an open screen (FR-021)', () => {
  it('has the way back, the name, what is saved, the wall, the settings and the page menu', async () => {
    const panel = await open();
    const bar = header(panel);

    expect(words(bar.querySelector('h1')!)).toBe('Salon');
    expect(words(bar.querySelector('.back')!)).toBe('Back');
    expect(bar.querySelector('slot[name="status"]')).not.toBeNull();
    expect(panel.shadowRoot!.querySelector('zellige-ed-status')!.getAttribute('slot')).toBe(
      'status',
    );
    expect(words(bar.querySelector('.wall')!)).toBe('See on the panel');
    expect(words(bar.querySelector('.settings')!)).toBe('Settings');
    expect(bar.querySelector('zellige-ed-page-menu')).not.toBeNull();
  });

  it('has no switch between light and dark: the preview follows the mode of the screen', async () => {
    const panel = await open({ ...salon(), mode: 'auto' });
    panel.hass = hass({
      states: { ...STATES_NAMED, 'sun.sun': state('sun.sun', 'Sun', 'below_horizon') },
    });
    await settle(panel);

    expect(parts(panel).root.querySelector('.look')).toBeNull();
    const preview = inside<HTMLElement>(parts(panel).stage.shadowRoot!, 'zellige-ed-preview');
    expect(
      preview.shadowRoot!.querySelector<HTMLElement>('.frame')!.style.getPropertyValue('--paper'),
    ).toBe('#111210');
  });

  it('keeps the pages as a selector above the preview, numbered, with « + »', async () => {
    const panel = await open();
    const middle = inside<HTMLElement>(parts(panel).root, '.middle');

    const children = Array.from(middle.children, (child) => child.localName);
    expect(children.indexOf('zellige-ed-tabs')).toBeGreaterThanOrEqual(0);
    expect(children.indexOf('zellige-ed-tabs')).toBeLessThan(children.indexOf('zellige-ed-stage'));

    const found = Array.from(tabs(panel).querySelectorAll<HTMLElement>('[role="tab"]'));
    expect(found.map(words)).toEqual(['1', '2', 'Home']);
    expect(found.map((one) => one.getAttribute('aria-label'))).toEqual([
      'Salon 1',
      'Salon 2',
      null,
    ]);
    expect(words(tabs(panel).querySelector('.add')!)).toBe('Add a page');
    expect(tabs(panel).querySelector('.delete')).toBeNull();
  });

  it('deletes the page from the menu « … », which asks first', async () => {
    const panel = await open();
    const opener = inside<HTMLButtonElement>(menu(panel), '.opener');
    expect(words(opener)).toBe('Other actions on this page');
    expect(opener.getAttribute('aria-expanded')).toBe('false');
    expect(menuItems(panel)).toEqual([]);

    await click(panel, opener);

    expect(opener.getAttribute('aria-expanded')).toBe('true');
    expect(menuItems(panel).map(words)).toEqual([
      'Move page left',
      'Move page right',
      'Delete this page',
    ]);
    await click(panel, menu(panel).querySelector('.delete'));

    expect(menuItems(panel)).toEqual([]);
    expect(menu(panel).querySelector('zellige-ed-confirm')).not.toBeNull();
    expect(server.writes).toEqual([]);
  });

  it('closes the menu with Escape, and gives the focus back to its button', async () => {
    const panel = await open();
    const opener = inside<HTMLButtonElement>(menu(panel), '.opener');
    await click(panel, opener);

    menuItems(panel)[1]!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }),
    );
    await settle(panel);

    expect(menuItems(panel)).toEqual([]);
    expect(menu(panel).activeElement).toBe(opener);
  });

  it('has no page menu on the tab « Maison », which has nothing to take off', async () => {
    const panel = await open();

    await click(panel, tabs(panel).querySelector('[data-home]'));

    expect(header(panel).querySelector('zellige-ed-page-menu')).toBeNull();
  });
});

describe('the right column (FR-022)', () => {
  it('shows the suggestions then the devices to add, when no tile is picked', async () => {
    server.suggestions = { suggestions: [NEW], ignored: [] };
    const panel = await open();
    const side = inside<HTMLElement>(parts(panel).root, '.side');

    const shown = Array.from(side.children)
      .filter((child) => !child.hasAttribute('hidden'))
      .map((child) => child.localName);
    expect(shown).toEqual(['zellige-ed-suggest', 'zellige-ed-devices']);
    expect(words(devices(panel).shadowRoot!.querySelector('h2')!)).toBe('Add a device');
    const headings = Array.from(devices(panel).shadowRoot!.querySelectorAll('h3'), words);
    expect(headings).toEqual(['On another page 1']);
    expect(rows(panel, 'On another page')).toEqual([]);
    expect(names(rows(panel, 'Not placed yet'))).toEqual(['Éclairage d’angle']);
  });

  it('finds the devices of the page in front only when they are searched for', async () => {
    const panel = await open();
    const found = () =>
      devices(panel).shadowRoot!.querySelector('section[aria-label="On this page"]');
    expect(found()).toBeNull();

    await type(panel, inside(devices(panel).shadowRoot!, 'input[type="search"]'), 'lamp');

    expect(names(rows(panel, 'On this page'))).toEqual(['Desk lamp']);
  });

  it('shows one tile at a time: icon and name, name, three shapes, a line, the icon, remove', async () => {
    server.suggestions = { suggestions: [NEW], ignored: [] };
    const panel = await open();

    await click(panel, hit(panel, 1));

    const side = inside<HTMLElement>(parts(panel).root, '.side');
    expect(
      Array.from(side.children)
        .filter((child) => !child.hasAttribute('hidden'))
        .map((child) => child.localName),
    ).toEqual(['zellige-ed-tile']);
    const settings = parts(panel).tile;
    expect(words(settings.querySelector('h2')!)).toBe('Plug');
    expect(words(settings)).not.toContain('switch.plug');
    expect(words(settings.querySelector('.field span')!)).toBe('Name');
    const shapes = parts(panel).picker()!.querySelectorAll('.shape');
    expect(Array.from(shapes, words)).toEqual(['Small', 'Medium']);
    expect(parts(panel).picker()!.querySelectorAll('.sentence')).toHaveLength(1);
    expect(words(settings.querySelector('.change')!)).toContain('Icon');
    const last = settings.querySelector('.remove')!;
    expect(words(last)).toBe('Remove from screen');
    expect(last.compareDocumentPosition(settings.querySelector('.change')!)).toBe(
      Node.DOCUMENT_POSITION_PRECEDING,
    );
  });

  it('goes back to adding devices when the tile is closed', async () => {
    const panel = await open();
    await click(panel, hit(panel, 0));

    await click(panel, parts(panel).tile.querySelector('.close'));

    expect(devices(panel).hidden).toBe(false);
    expect(parts(panel).root.querySelector('zellige-ed-tile')).toBeNull();
    expect(hit(panel, 0).getAttribute('aria-pressed')).toBe('false');
  });

  it('asks to add the device in one touch, from the list', async () => {
    const panel = await open();

    await click(panel, devices(panel).shadowRoot!.querySelector('.plus'));

    expect(lastWrite().pages[0]!.tiles.map((one) => one.entity_id)).toContain('light.corner');
  });
});
