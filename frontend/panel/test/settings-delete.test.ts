// @vitest-environment happy-dom
// Deleting a screen (tasks.md, T118; FR-022, ED-12; mockup ED-12): the question says what is
// lost and what is not, nothing is deleted before « Delete the screen », and the tiles that led
// to the screen go with it. What a panel that showed it comes to is the wall's (the test
// « a screen that is deleted while shown » of `wall/test/route.test.ts`).
import './setup';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { FakeSettings } from './fake-settings';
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

const asked = (panel: Parameters<typeof page>[0]) =>
  page(panel).querySelector('zellige-ed-ask')?.shadowRoot ?? undefined;

const deletions = (server: FakeSettings) =>
  server.writes.filter((write) => write.type === 'zellige/screens/delete');

function withPanels(server: FakeSettings) {
  server.panels = {
    now: '2026-12-22T09:40:12+00:00',
    panels: [
      panelOf('k3m9x2q7v1b8n4c6', 1, { name: 'Kitchen wall', screen_id: 'salon' }),
      panelOf('b7d2f9a4c1e8m5q3', 2, { screen_id: 'cuisine' }),
    ],
  };
}

describe('the question before deleting a screen', () => {
  it('says what is lost and what is not, with the numbers of this screen', async () => {
    const server = new FakeSettings();
    withPanels(server);
    const panel = await openSettings(server);

    await press(panel, page(panel), 'Delete the screen');

    const question = words(asked(panel));
    expect(question).toContain('Delete the screen “Salon”?');
    expect(question).toContain('Its 2 pages and your changes to them will be lost.');
    // The kitchen and the garage each have a tile that leads to the living room.
    expect(question).toContain(
      'The 2 tiles that lead to this screen will be removed from the Home page and from the other screens.',
    );
    expect(question).toContain(
      'The panel Kitchen wall will show that no screen is assigned to it.',
    );
    expect(question).toContain('Your devices are not touched.');
  });

  it('says nothing of tiles or panels that there are none of', async () => {
    const panel = await openSettings(new FakeSettings(), 'garage');

    await press(panel, page(panel), 'Delete the screen');

    const question = words(asked(panel));
    expect(question).toContain('Its page and your changes to it will be lost.');
    expect(question).not.toContain('lead to this screen');
    expect(question).not.toContain('panel');
    expect(question).toContain('Your devices are not touched.');
  });

  it('writes nothing, and keeps the screen, until it is confirmed', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    await press(panel, page(panel), 'Delete the screen');
    expect(deletions(server)).toHaveLength(0);

    await press(panel, asked(panel)!, 'Cancel');

    expect(deletions(server)).toHaveLength(0);
    expect(asked(panel)).toBeUndefined();
    expect(view(panel).localName).toBe('zellige-ed-screen-settings');
    expect(server.layout.screens.map((screen) => screen.id)).toContain('salon');
  });
});

describe('deleting', () => {
  it('removes the screen and the tiles that lead to it, and shows the list', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    await press(panel, page(panel), 'Delete the screen');
    await press(panel, asked(panel)!, 'Delete the screen');

    expect(deletions(server)).toEqual([
      { type: 'zellige/screens/delete', screen_id: 'salon', base_rev: 4 },
    ]);
    expect(server.layout.screens.map((screen) => screen.id)).toEqual(['cuisine', 'garage']);
    const leading = JSON.stringify(server.layout).match(/"screen_id":"salon"/g);
    expect(leading).toBeNull();
    expect(view(panel).localName).toBe('zellige-ed-list');
    // The screen that goes is not taken for one that was changed elsewhere.
    expect(panel.shadowRoot!.querySelector('.banner[role="alert"]')).toBeNull();
  });

  it('leaves the screen as it is, and says so, when the server refuses', async () => {
    const server = new FakeSettings();
    server.refuseDelete = 'conflict';
    const panel = await openSettings(server);

    await press(panel, page(panel), 'Delete the screen');
    await press(panel, asked(panel)!, 'Delete the screen');

    expect(words(asked(panel))).toContain('This screen changed elsewhere');
    expect(view(panel).localName).toBe('zellige-ed-screen-settings');
    expect(server.layout.screens.map((screen) => screen.id)).toContain('salon');

    // It can be asked again once the server agrees.
    server.refuseDelete = undefined;
    await press(panel, asked(panel)!, 'Delete the screen');
    expect(view(panel).localName).toBe('zellige-ed-list');
  });

  it('cannot be asked while a change is still on its way', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);
    const answer = server.callWS.getMockImplementation()!;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    server.callWS.mockImplementation(async (message) => {
      await gate;
      return answer(message);
    });
    const button = () =>
      Array.from(page(panel).querySelectorAll('button')).find((one) =>
        words(one).startsWith('Delete the screen'),
      )!;

    page(panel).querySelector<HTMLInputElement>('input[name="remind"]')!.click();
    await settle(panel);
    expect(button().disabled).toBe(true);

    release();
    await settle(panel);
    expect(button().disabled).toBe(false);
  });

  it('never asks a device for anything', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    await press(panel, page(panel), 'Delete the screen');
    await press(panel, asked(panel)!, 'Delete the screen');

    expect(server.callService).not.toHaveBeenCalled();
  });
});
