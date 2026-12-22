// @vitest-environment happy-dom
// The editor of a screen that is not square (specs/004-screen-formats, T021, T022): the grid
// of its format for the keys, the drag, the adding and the sizes, the preview in its shape, and
// the place held for the view of an adaptive screen.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GRIDS } from '@zellige/shared/formats';
import type { Format, PlacedTile, Screen, Tile } from '@zellige/shared/layout';

import { gridOf } from '../src/format';
import { stepFrom } from '../src/keys';
import { firstFree, moveTile, planAdd, sizeOptions } from '../src/place';
import { placeFor } from '../src/suggestions/suggest';
import { screenOf } from './fake-zellige';
import {
  cleanScreenTests,
  click,
  hit,
  inside,
  lastWrite,
  open,
  parts,
  resetScreenTests,
  rows,
  salon,
  server,
  settle,
  tile,
  view,
  words,
} from './screen-fixtures';

beforeEach(resetScreenTests);
afterEach(cleanScreenTests);

/** `count` small tiles of scenes, row by row on a grid of `columns`. */
const smalls = (count: number, columns: number): Tile[] =>
  Array.from({ length: count }, (_, at) =>
    tile(`scene.s${at}`, at % columns, Math.floor(at / columns), 'small'),
  );

const formatted = (format: Format, tiles: Tile[] = []): Screen => ({
  ...salon([tiles]),
  format,
});

describe('the rules of a grid that is not square', () => {
  const portrait = GRIDS.portrait;
  const landscape = GRIDS.landscape;

  it('place, move and resize in the six rows of a portrait page', () => {
    const tiles = smalls(12, 4);

    expect(firstFree(portrait, tiles, 'small')).toEqual({ col: 0, row: 3 });
    expect(moveTile(portrait, tiles, 0, { col: 3, row: 5 }).kind).toBe('place');
    expect(moveTile(GRIDS.square, tiles, 0, { col: 3, row: 5 }).kind).toBe('refused');
    expect(planAdd(portrait, [tiles], 0, ['large'], 'large')).toMatchObject({
      kind: 'direct',
      spot: { col: 0, row: 3 },
    });
  });

  it('reach the six columns of a landscape page', () => {
    expect(stepFrom(landscape, { col: 4, row: 0 }, 'small', 'right')).toEqual({ col: 5, row: 0 });
    expect(stepFrom(landscape, { col: 4, row: 2 }, 'large', 'right')).toEqual({ col: 4, row: 1 });
    const at4 = [tile('light.a', 4, 0, 'small')];
    expect(sizeOptions(landscape, at4, 0, ['medium'])).toEqual([{ size: 'medium', fits: true }]);
  });

  it('are those of the square grid on a screen that says no format', () => {
    expect(gridOf(screenOf('a', 'A'))).toEqual({ columns: 4, rows: 3 });
  });

  it('put a suggestion of an adaptive screen at the end of a page with room, without a place', () => {
    const full = Array.from({ length: 30 }, (_, at): Tile => ({
      size: 'medium',
      kind: 'entity',
      entity_id: `switch.s${at}`,
    }));
    const screen = screenOf('a', 'A', { format: 'adaptive', pages: [{ tiles: full }] });

    expect(placeFor(screen, 'small')).toBeUndefined();
    expect(placeFor({ ...screen, pages: [{ tiles: full }, { tiles: [] }] }, 'small')).toEqual({
      page: 1,
    });
  });
});

describe('an open screen of another format', () => {
  const stage = (panel: Parameters<typeof parts>[0]) => parts(panel).stage;
  const preview = (panel: Parameters<typeof parts>[0]) =>
    stage(panel).shadowRoot!.querySelector('zellige-ed-preview')!.shadowRoot!;
  const frame = (panel: Parameters<typeof parts>[0]) =>
    preview(panel).querySelector<HTMLElement>('.frame')!;

  it.each([
    ['portrait', '480 / 822', 'Preview in portrait.'],
    ['landscape', '708 / 480', 'Preview in landscape.'],
    ['square', '480 / 480', 'Preview at actual size'],
  ] as const)('draws a %s page in its shape', async (format, ratio, caption) => {
    const panel = await open(formatted(format, [tile('light.desk', 0, 0, 'small')]));

    expect(frame(panel).style.aspectRatio).toBe(ratio);
    expect(words(parts(panel).root.querySelector('.caption')!)).toContain(caption);
  });

  it('is held no taller than the window when the page is tall, and widens for a wide one', async () => {
    const tall = await open(formatted('portrait'));
    expect(stage(tall).style.maxWidth).toContain('min(480px');
    cleanScreenTests();

    const wide = await open(formatted('landscape'));
    expect(stage(wide).style.maxWidth).toBe('708px');
    cleanScreenTests();

    const plain = await open(formatted('square'));
    expect(stage(plain).style.maxWidth).toBe('');
  });

  it('opens the wall in a window of the shape of the screen', async () => {
    const windowOpen = vi.spyOn(window, 'open').mockReturnValue(null);
    const panel = await open(formatted('landscape'));

    await click(panel, inside(parts(panel).root, '.wall'));

    expect(windowOpen).toHaveBeenCalledWith(
      '/zellige_wall/salon',
      'zellige-wall-landscape',
      'popup,width=708,height=480',
    );
  });

  it('lays the buttons on the cells of the page, whatever its shape', async () => {
    const panel = await open(formatted('portrait', [tile('light.desk', 3, 5, 'small')]));

    const button = hit(panel, 0);

    // The last cell of the page: 17 + 3 × 114 across, 97 + 5 × 114 down, of 480 × 822.
    expect(button.style.left).toBe(`${((17 + 3 * 114) / 480) * 100}%`);
    expect(button.style.top).toBe(`${((97 + 5 * 114) / 822) * 100}%`);
  });

  it('takes a tile to the rows of a portrait page with the keys', async () => {
    const panel = await open(formatted('portrait', [tile('light.desk', 0, 2, 'small')]));
    const key = async (name: string) => {
      hit(panel, 0).dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
      await settle(panel);
    };

    await key('m');
    await key('ArrowDown');
    await key('ArrowDown');
    await key('ArrowDown');
    await key('Enter');

    expect((lastWrite().pages[0]!.tiles[0] as PlacedTile).row).toBe(5);
    expect(lastWrite().format).toBe('portrait');
  });

  it('adds a device on a place below the third row without asking', async () => {
    const panel = await open(formatted('portrait', smalls(12, 4)));

    await click(panel, rows(panel, 'Not placed yet')[0]!.querySelector('.plus'));

    expect(parts(panel).root.querySelector('zellige-ed-page-full')).toBeNull();
    expect(lastWrite().pages[0]!.tiles.at(-1)).toMatchObject({ col: 0, row: 3 });
  });

  it('says how many places a full page of its format holds', async () => {
    const panel = await open(formatted('landscape', smalls(18, 6)));

    await click(panel, rows(panel, 'Not placed yet')[0]!.querySelector('.plus'));

    const dialog = parts(panel).root.querySelector('zellige-ed-page-full')!.shadowRoot!;
    expect(words(dialog.querySelector('p')!)).toContain('All 18 places');
  });

  it('offers the sizes its grid has room for', async () => {
    // Three rows down a square page has no room for two more; a portrait one has.
    const panel = await open(formatted('portrait', [tile('light.desk', 0, 2, 'small')]));
    await click(panel, hit(panel, 0));

    const radios = Array.from(parts(panel).picker()!.querySelectorAll<HTMLInputElement>('input'));

    expect(radios.map((radio) => radio.disabled)).toEqual([false, false, false]);
  });

  it('puts an undone removal back where it was, below the third row', async () => {
    const panel = await open(formatted('portrait', [tile('light.desk', 2, 5, 'small')]));
    await click(panel, hit(panel, 0));
    await click(panel, inside(parts(panel).tile as never, '.remove'));

    await click(
      panel,
      inside<HTMLElement>(parts(panel).root, 'zellige-ed-undo').shadowRoot!.querySelector('button'),
    );

    expect(lastWrite().pages[0]!.tiles[0]).toMatchObject({ col: 2, row: 5 });
  });
});

describe('an open adaptive screen', () => {
  const adaptive: Screen = {
    ...salon(),
    format: 'adaptive',
    pages: [{ tiles: [{ size: 'small', kind: 'entity', entity_id: 'light.desk' }] }],
  };

  it('hands the whole view to the view of the order, without the grid', async () => {
    const panel = await open(adaptive);

    const order = parts(panel).root.querySelector('zellige-ed-order')!;
    expect(order).not.toBeNull();
    expect((order as unknown as { screenId: string }).screenId).toBe('salon');
    expect(parts(panel).root.querySelector('zellige-ed-stage')).toBeNull();
    expect(server.writes).toEqual([]);
    expect(view(panel).localName).toBe('zellige-ed-screen');
  });
});
