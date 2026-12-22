// @vitest-environment happy-dom
// Duplicating a screen (tasks.md, T120; FR-021; mockup ED-5): « Salon (copy) », a name nobody
// has, the same pages, tiles, measures, mode and sleep, and no panel.
import './setup';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { NewScreen, Screen } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';

import { asNew, copyName } from '../src/settings/duplicate';
import { FakeSettings, SALON, layoutOfHouse } from './fake-settings';
import { panelOf } from './fake-zellige';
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

const say = sayer(() => undefined);

const created = (server: FakeSettings) =>
  server.writes.filter((write) => write.type === 'zellige/screens/create');

describe('the name of a copy', () => {
  it('is the name and « (copy) »', () => {
    expect(copyName(say, 'Salon', ['Salon', 'Cuisine'])).toBe('Salon (copy)');
  });

  it('goes on with a number while the name is taken, whatever the capitals and accents', () => {
    expect(copyName(say, 'Salon', ['Salon', 'SALON (copy)'])).toBe('Salon (copy 2)');
    expect(copyName(say, 'Café', ['Café', 'cafe (COPY)', ' Café (copy 2) '])).toBe('Café (copy 3)');
  });

  it('gives up the end of a long name rather than go over a hundred characters', () => {
    const long = 'x'.repeat(100);
    const name = copyName(say, long, [long]);

    expect(name.length).toBeLessThanOrEqual(100);
    expect(name.endsWith(' (copy)')).toBe(true);
    expect(name.startsWith('xxxxxxxxxx')).toBe(true);
    // And the next one is another name, still short enough.
    const next = copyName(say, long, [long, name]);
    expect(next).not.toBe(name);
    expect(next.length).toBeLessThanOrEqual(100);
  });
});

describe('the screen to create', () => {
  it('is the screen without its identifier and its revision, and does not share its tiles', () => {
    const screen: Screen = structuredClone(SALON);
    const copy: NewScreen & { id?: string; rev?: number } = asNew(screen);

    expect('id' in copy).toBe(false);
    expect('rev' in copy).toBe(false);
    expect(copy.pages).toEqual(SALON.pages);
    copy.pages[0]!.tiles.length = 0;
    expect(screen.pages[0]!.tiles).toHaveLength(3);
  });
});

describe('« Duplicate the screen »', () => {
  it('creates « Salon (copy) » with the same content, and opens it', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    await press(panel, page(panel), 'Duplicate the screen');

    const [write] = created(server);
    const { screen } = write as { screen: NewScreen & { id?: string; rev?: number } };
    expect(screen).toEqual({ ...asNew(SALON), name: 'Salon (copy)' });
    expect(screen).not.toHaveProperty('id');
    expect(view(panel).localName).toBe('zellige-ed-screen');
    expect(words(view(panel).shadowRoot!.querySelector('h1'))).toBe('Salon (copy)');
    expect(server.layout.screens.map((one) => one.name)).toEqual([
      'Salon',
      'Cuisine',
      'Garage',
      'Salon (copy)',
    ]);
  });

  it('changes nothing in the screen it copies, and writes no other screen', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    await press(panel, page(panel), 'Duplicate the screen');

    expect(server.writes.map((write) => write.type)).toEqual(['zellige/screens/create']);
    expect(server.layout.screens[0]).toEqual(layoutOfHouse().screens[0]);
  });

  it('takes the number when the copy exists already', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    await press(panel, page(panel), 'Duplicate the screen');
    // Back to the first one, and again.
    view(panel).dispatchEvent(
      new CustomEvent('zellige-ed-go', {
        detail: { view: 'screen-settings', id: 'salon' },
        bubbles: true,
        composed: true,
      }),
    );
    await settle(panel);
    await press(panel, page(panel), 'Duplicate the screen');

    expect(server.layout.screens.map((one) => one.name)).toContain('Salon (copy 2)');
  });

  it('has no panel: the panels that show the original stay with it', async () => {
    const server = new FakeSettings();
    server.panels = {
      now: '2026-12-22T09:40:12+00:00',
      panels: [panelOf('k3m9x2q7v1b8n4c6', 1, { name: 'Kitchen wall', screen_id: 'salon' })],
    };
    const panel = await openSettings(server);

    await press(panel, page(panel), 'Duplicate the screen');
    view(panel).dispatchEvent(
      new CustomEvent('zellige-ed-go', {
        detail: { view: 'screen-settings', id: 'salon_copy' },
        bubbles: true,
        composed: true,
      }),
    );
    await settle(panel);

    expect(words(page(panel).querySelector('zellige-ed-presence')!.shadowRoot)).toBe('No panel');
    expect(server.panels.panels.map((one) => one.screen_id)).toEqual(['salon']);
  });

  it('says why when the server refuses, and stays where it is', async () => {
    const server = new FakeSettings();
    server.refuseCreate = 'invalid_screen';
    const panel = await openSettings(server);

    await press(panel, page(panel), 'Duplicate the screen');

    expect(words(page(panel))).toContain('This change cannot be saved as it is.');
    expect(view(panel).localName).toBe('zellige-ed-screen-settings');
    expect(server.layout.screens).toHaveLength(3);
  });

  it('never asks a device for anything', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    await press(panel, page(panel), 'Duplicate the screen');

    expect(server.callService).not.toHaveBeenCalled();
  });
});
