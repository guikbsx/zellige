// @vitest-environment happy-dom
// The format and the colour of a screen, in its settings (specs/004-screen-formats, T023,
// T025, T026; FR-008, FR-011): a change that loses nothing is written at once, one that would is
// asked first, with the names of what leaves; the colour is the screen's own, or that of the
// installation; the editor keeps the colour of the installation around the preview.
import './setup';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Layout, Screen, Tile } from '@zellige/shared/layout';

import { leadingTiles } from '../src/settings/delete';
import { convertScreen } from '../src/settings/convert';
import type { ZelligeEdPreview } from '../src/preview';
import { go } from '../src/route';
import type { ZelligePanel } from '../src/zellige-panel';
import { layoutOf, screenOf } from './fake-zellige';
import { FakeSettings, GARAGE, KITCHEN, layoutOfHouse, SALON } from './fake-settings';
import {
  button,
  clean,
  input,
  lastSaved,
  openSettings,
  page,
  prepare,
  press,
  saves,
  settle,
  typeIn,
  view,
  words,
} from './settings-fixtures';

beforeEach(prepare);
afterEach(clean);

const tile = (id: string, col: number, row: number, size: Tile['size'] = 'small'): Tile => ({
  col,
  row,
  size,
  kind: 'entity',
  entity_id: id,
});

/** A portrait screen with something in every part a change of format could cut. */
const TALL: Screen = {
  ...SALON,
  format: 'portrait',
  pages: [
    {
      tiles: [tile('light.ceiling', 0, 0), tile('switch.plug', 1, 3), tile('cover.shutter', 2, 4)],
    },
  ],
  home: { weather: null, tiles: [tile('scene.evening', 0, 5)] },
};

async function settingsOf(screen: Screen, ...others: Screen[]) {
  const server = new FakeSettings(layoutOf(screen, ...others));
  const panel = await openSettings(server, screen.id);
  return { server, panel };
}

const formats = (panel: ZelligePanel) =>
  Array.from(page(panel).querySelectorAll<HTMLInputElement>('input[name="format"]'));
const chosen = (panel: ZelligePanel) => formats(panel).find((one) => one.checked)?.value;
const pick = async (panel: ZelligePanel, value: string) => {
  input(page(panel), `input[name="format"][value="${value}"]`).click();
  await settle(panel);
};
const ask = (panel: ZelligePanel) => page(panel).querySelector('zellige-ed-ask')?.shadowRoot;
const colors = (panel: ZelligePanel) =>
  Array.from(page(panel).querySelectorAll<HTMLInputElement>('.color-card input[name="color"]'));
const frameIn = (root: ParentNode) =>
  root
    .querySelector<ZelligeEdPreview>('zellige-ed-preview')!
    .shadowRoot!.querySelector<HTMLElement>('.frame')!;

/** The preview of the open screen, behind its settings. */
const stageOf = (panel: ZelligePanel) => page(panel).querySelector('zellige-ed-stage')!.shadowRoot!;

describe('the format in the settings of a screen', () => {
  it('offers the four formats, the one of the screen chosen', async () => {
    const { panel } = await settingsOf(SALON);

    expect(formats(panel).map((one) => one.value)).toEqual([
      'square',
      'portrait',
      'landscape',
      'adaptive',
    ]);
    expect(chosen(panel)).toBe('square');
  });

  it('writes a larger format at once, every tile in its place', async () => {
    const { server, panel } = await settingsOf(SALON);

    await pick(panel, 'portrait');

    expect(ask(panel)).toBeUndefined();
    expect(saves(server)).toHaveLength(1);
    expect(lastSaved(server).format).toBe('portrait');
    expect(lastSaved(server).pages).toEqual(SALON.pages);
  });

  it('takes the places off for an adaptive screen, in the reading order', async () => {
    const { server, panel } = await settingsOf(SALON);

    await pick(panel, 'adaptive');

    const written = lastSaved(server);
    expect(written.format).toBe('adaptive');
    expect(written.pages[0]!.tiles.map((one) => [one.entity_id, one.col, one.row])).toEqual([
      ['light.ceiling', undefined, undefined],
      ['switch.plug', undefined, undefined],
      ['cover.shutter', undefined, undefined],
    ]);
  });

  it('names what has no room in the new format, and writes nothing without a yes', async () => {
    const { server, panel } = await settingsOf(TALL);

    await pick(panel, 'landscape');

    const said = words(ask(panel)!.querySelector('#lines'));
    expect(said).toContain('plug');
    expect(said).toContain('cover.shutter');
    expect(said).toContain('Evening (Home)');
    expect(said).not.toContain('Ceiling');
    expect(said).toContain('“Not placed yet”');
    expect(saves(server)).toHaveLength(0);

    await press(panel, ask(panel)!, 'Cancel');

    expect(saves(server)).toHaveLength(0);
    expect(chosen(panel)).toBe('portrait');
  });

  it('writes once, without what leaves, after a yes', async () => {
    const { server, panel } = await settingsOf(TALL);
    await pick(panel, 'landscape');

    await press(panel, ask(panel)!, 'Change the format');

    expect(saves(server)).toHaveLength(1);
    const written = lastSaved(server);
    expect(written.format).toBe('landscape');
    expect(written.pages[0]!.tiles).toEqual([tile('light.ceiling', 0, 0)]);
    expect(written.home!.tiles).toEqual([]);
    expect(chosen(panel)).toBe('landscape');
  });

  it('says the square format out loud when the screen goes back to it', async () => {
    const { server, panel } = await settingsOf({ ...SALON, format: 'portrait' });

    await pick(panel, 'square');

    expect(lastSaved(server).format).toBe('square');
  });

  it('shows the screen in its new shape when the person goes back to it', async () => {
    const { panel } = await settingsOf(SALON);
    await pick(panel, 'portrait');

    await press(panel, page(panel), 'Back');

    expect(frameIn(stageOf(panel)).style.aspectRatio).toBe('480 / 822');
  });

  it('converts each page and keeps the pages, leaving the screen it was given', () => {
    const before = structuredClone(TALL);

    const { screen, left, leftHome } = convertScreen(TALL, 'square');

    expect(screen.pages).toHaveLength(1);
    expect(left.map((one) => one.entity_id)).toEqual(['switch.plug', 'cover.shutter']);
    expect(leftHome.map((one) => one.entity_id)).toEqual(['scene.evening']);
    expect(TALL).toEqual(before);
  });
});

describe('the colour in the settings of a screen', () => {
  it('follows the installation until one is chosen, and goes back to it with null', async () => {
    const { server, panel } = await settingsOf(SALON);
    expect(colors(panel)[0]!.value).toBe('inherit');
    expect(colors(panel)[0]!.checked).toBe(true);

    colors(panel)[3]!.click();
    await settle(panel);

    expect(lastSaved(server).color).toBe(colors(panel)[3]!.value);

    colors(panel)[0]!.click();
    await settle(panel);

    expect(lastSaved(server).color).toBeNull();
  });

  it('takes any colour, written as a code', async () => {
    const { server, panel } = await settingsOf(SALON);
    colors(panel).at(-1)!.click();
    await settle(panel);
    expect(saves(server)).toHaveLength(0);

    await typeIn(panel, input(page(panel), '.code'), '1b2a6b');

    expect(lastSaved(server).color).toBe('#1B2A6B');
  });

  it('shows the screen in its colour, and keeps that of the installation around it', async () => {
    const { panel } = await settingsOf({ ...SALON, color: '#1B2A6B' });
    await press(panel, page(panel), 'Back');

    expect(frameIn(stageOf(panel)).style.getPropertyValue('--accent')).toBe('#1B2A6B');
    const root = panel.shadowRoot!.querySelector<HTMLElement>('.root')!;
    expect(root.style.getPropertyValue('--ed-accent')).toBe('#FFE14D');
  });

  it('draws each thumbnail of the list in the colour and the shape of its screen', async () => {
    const tinted = { ...SALON, color: '#1B2A6B', format: 'portrait' as const };
    const { panel } = await settingsOf(tinted, KITCHEN);
    go(view(panel), { view: 'list' });
    await settle(panel);

    const thumbs = Array.from(page(panel).querySelectorAll('.shot'));
    expect(frameIn(thumbs[0]!).style.getPropertyValue('--accent')).toBe('#1B2A6B');
    expect(frameIn(thumbs[0]!).style.aspectRatio).toBe('480 / 822');
    expect(frameIn(thumbs[1]!).style.getPropertyValue('--accent')).toBe('#FFE14D');
  });
});

describe('a screen of another format elsewhere in the editor', () => {
  it('counts the tiles that lead to it on the Home page of every format', () => {
    const lead: Tile = { col: 0, row: 0, size: 'small', kind: 'screen', screen_id: 'salon' };
    const layout: Layout = {
      ...layoutOfHouse(),
      home: {
        weather: null,
        tiles: [lead],
        formats: { portrait: { tiles: [lead] }, adaptive: { tiles: [{ ...lead }] } },
      },
    };

    // The shared pages, then the kitchen and the own page of the garage.
    expect(leadingTiles(layout, 'salon')).toBe(3 + 2);
  });

  it('asks the room for a proposal of the format when the screen is regenerated', async () => {
    const { server, panel } = await settingsOf({ ...SALON, format: 'landscape' });

    await press(panel, page(panel), 'Regenerate from the room');
    await press(panel, ask(panel)!, 'See the proposal');

    const asked = server.writes.find((write) => write.type === 'zellige/proposal/get');
    expect(asked).toMatchObject({ format: 'landscape' });
    expect(
      button(
        view(panel)
          .shadowRoot!.querySelector('zellige-ed-regenerate')!
          .shadowRoot!.querySelector('zellige-ed-proposal')!.shadowRoot!,
        'Validate',
      ),
    ).toBeDefined();
  });

  it('keeps the format and the colour of a screen that is copied', async () => {
    const { server, panel } = await settingsOf(
      { ...SALON, format: 'portrait', color: '#1B2A6B' },
      GARAGE,
      screenOf('a', 'A'),
    );

    await press(panel, page(panel), 'Duplicate the screen');

    const created = server.writes.find((write) => write.type === 'zellige/screens/create');
    expect(created!.screen).toMatchObject({ format: 'portrait', color: '#1B2A6B' });
  });
});
