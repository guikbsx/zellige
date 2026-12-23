// @vitest-environment happy-dom
// The screens of `script/example_screens.json` in the editor (tasks.md, T101; FR-059): opening
// one and leaving it writes nothing, a gesture sends only the screen that was touched, and that
// screen keeps every field the editor does not show.
import './setup';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Screen, Tile } from '@zellige/shared/layout';

import { go } from '../src/route';
import type { ZelligePanel } from '../src/zellige-panel';
import { layoutOf } from './fake-zellige';
import {
  cleanScreenTests,
  click,
  hass,
  hit,
  inside,
  lastWrite,
  parts,
  resetScreenTests,
  server,
  settle,
  type,
  view,
} from './screen-fixtures';

// The file is of an earlier version: one room by screen, and « Tout éteindre » tiles.
interface ExampleFile {
  screens: Array<
    Omit<Screen, 'rev' | 'sleep_after' | 'remind_lights' | 'area_ids' | 'pages'> & {
      area_id?: string | null;
      pages: Array<{ tiles: Array<Omit<Tile, 'kind'> & { kind: Tile['kind'] | 'lights_off' }> }>;
    }
  >;
}

// The tests run from the `frontend` folder; the file is next to it, in `script`.
const file = JSON.parse(
  readFileSync(resolve(process.cwd(), '..', 'script', 'example_screens.json'), 'utf8'),
) as ExampleFile;

// What the server gives the editor: the example as the integration reads it, with the fields it
// adds, and two the editor never shows: one on the screen, one on a tile (a later version may
// write them).
const screens: Screen[] = file.screens.map(({ area_id, ...screen }) => ({
  rev: 1,
  sleep_after: 120,
  remind_lights: false,
  later_field: { kept: true },
  ...screen,
  area_ids: area_id ? [area_id] : [],
  pages: screen.pages.map((page) => ({
    ...page,
    tiles: page.tiles
      .filter((one) => one.kind !== 'lights_off')
      .map((one) => ({ ...one, later_field: 'kept' })),
  })),
})) as Screen[];

beforeEach(resetScreenTests);
afterEach(cleanScreenTests);

async function openExample(id: string) {
  server.layout = layoutOf(...structuredClone(screens));
  const panel = document.createElement('zellige-panel') as ZelligePanel;
  panel.hass = hass();
  document.body.append(panel);
  await settle(panel);
  go(view(panel), { view: 'screen', id });
  await settle(panel);
  return panel;
}

describe.each(screens.map((screen) => [screen.id, screen] as const))(
  'the example screen « %s »',
  (id, screen) => {
    it('opens in the editor, with a button on each tile of its first page', async () => {
      const panel = await openExample(id);

      expect(view(panel).localName).toBe('zellige-ed-screen');
      expect(parts(panel).stage.shadowRoot!.querySelectorAll('.layer button.hit')).toHaveLength(
        screen.pages[0]!.tiles.length,
      );
    });

    it('is left without a word written, however many pages are looked at', async () => {
      const panel = await openExample(id);
      const tabs = inside(parts(panel).root, 'zellige-ed-tabs').shadowRoot!;

      for (const tab of Array.from(tabs.querySelectorAll('[data-page]'))) await click(panel, tab);
      await click(panel, hit(panel, 0));
      await click(panel, inside(parts(panel).root, '.back'));

      expect(view(panel).localName).toBe('zellige-ed-list');
      expect(server.writes).toEqual([]);
      expect(server.callService).not.toHaveBeenCalled();
    });

    it('is written whole by a gesture, with what the editor does not show, and no other screen', async () => {
      const panel = await openExample(id);
      await click(panel, hit(panel, 0));

      await type(panel, inside(parts(panel).tile, 'input[type="text"]'), 'Renamed', 'change');

      expect(server.writes).toHaveLength(1);
      expect(server.writes[0]).toMatchObject({ type: 'zellige/screens/save', base_rev: 1 });
      const sent = lastWrite();
      expect(sent.id).toBe(id);
      const expected = structuredClone(screen);
      expected.pages[0]!.tiles[0]!.name = 'Renamed';
      expect(sent).toEqual(expected);
      // The other screen is the server's, as it was.
      const other = server.layout.screens.find((one) => one.id !== id)!;
      expect(other).toEqual(screens.find((one) => one.id === other.id));
    });
  },
);
