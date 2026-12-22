// @vitest-environment happy-dom
// Moving a tile without dragging (tasks.md, T096; FR-056; research.md, R17): Tab to a tile, M or
// « Move to… », the arrows, Enter, Escape, each step said in a live region, every command
// with a name, and touch targets of 44 px.
import './setup';
import { GRIDS } from '@zellige/shared/formats';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { keyAction, neighbour, stepFrom } from '../src/keys';
import { editorStyles } from '../src/styles';
import { ZelligeEdIconPicker } from '../src/pickers/icon';
import { ZelligeEdDevices } from '../src/screen/devices';
import { ZelligeEdMove } from '../src/screen/move-panel';
import { ZelligeEdUndo } from '../src/screen/remove';
import { ZelligeEdScreen } from '../src/screen/screen-view';
import { ZelligeEdTabs } from '../src/screen/tabs';
import { ZelligeEdTile } from '../src/screen/tile-settings';
import type { ZelligePanel } from '../src/zellige-panel';
import {
  cleanScreenTests,
  click,
  hit,
  inside,
  lastWrite,
  open,
  parts,
  resetScreenTests,
  salon,
  server,
  settle,
  tile,
  words,
} from './screen-fixtures';

const SQUARE = GRIDS.square;

describe('the keys that move a tile', () => {
  const press = (key: string, extra: Partial<KeyboardEventInit> = {}) =>
    keyAction({ key, altKey: false, ctrlKey: false, metaKey: false, ...extra });

  it('mean the arrows, M, Enter, Escape and the pages, and nothing else', () => {
    expect(press('ArrowLeft')).toEqual({ kind: 'arrow', direction: 'left' });
    expect(press('ArrowUp')).toEqual({ kind: 'arrow', direction: 'up' });
    expect(press('m')).toEqual({ kind: 'start' });
    expect(press('M')).toEqual({ kind: 'start' });
    expect(press('Enter')).toEqual({ kind: 'drop' });
    expect(press('Escape')).toEqual({ kind: 'cancel' });
    expect(press('PageDown')).toEqual({ kind: 'page', delta: 1 });
    expect(press('PageUp')).toEqual({ kind: 'page', delta: -1 });
    expect(press('a')).toBeUndefined();
    expect(press('Tab')).toBeUndefined();
  });

  it('leave the shortcuts of the browser alone', () => {
    expect(press('m', { ctrlKey: true })).toBeUndefined();
    expect(press('ArrowLeft', { altKey: true })).toBeUndefined();
    expect(press('Enter', { metaKey: true })).toBeUndefined();
  });

  it('take one cell at a time, and stop at the edge of the grid', () => {
    expect(stepFrom(SQUARE, { col: 1, row: 1 }, 'small', 'right')).toEqual({ col: 2, row: 1 });
    expect(stepFrom(SQUARE, { col: 0, row: 0 }, 'small', 'left')).toEqual({ col: 0, row: 0 });
    expect(stepFrom(SQUARE, { col: 3, row: 2 }, 'small', 'down')).toEqual({ col: 3, row: 2 });
    // A medium tile stands on two cells: its corner stops one cell sooner.
    expect(stepFrom(SQUARE, { col: 2, row: 0 }, 'medium', 'right')).toEqual({ col: 2, row: 0 });
    expect(stepFrom(SQUARE, { col: 0, row: 1 }, 'large', 'down')).toEqual({ col: 0, row: 1 });
  });

  it('lead from one tile to the next in that direction, and nowhere past the last', () => {
    const tiles = [
      tile('a', 0, 0, 'small'),
      tile('b', 1, 0, 'small'),
      tile('c', 0, 1, 'small'),
      tile('d', 3, 2, 'small'),
    ];

    expect(neighbour(tiles, 0, 'right')).toBe(1);
    expect(neighbour(tiles, 0, 'down')).toBe(2);
    expect(neighbour(tiles, 1, 'left')).toBe(0);
    expect(neighbour(tiles, 0, 'left')).toBeUndefined();
    expect(neighbour(tiles, 0, 'up')).toBeUndefined();
    expect(neighbour(tiles, 3, 'right')).toBeUndefined();
  });
});

describe('moving a tile with the keys, in the open screen', () => {
  beforeEach(resetScreenTests);
  afterEach(cleanScreenTests);

  const key = (target: Element, name: string) =>
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key: name, bubbles: true, composed: true, cancelable: true }),
    );

  const sides = (panel: ZelligePanel) => inside(parts(panel).root, 'zellige-ed-move').shadowRoot!;
  const said = (panel: ZelligePanel) => words(parts(panel).root.querySelector('[aria-live]')!);
  const focused = (panel: ZelligePanel) => parts(panel).stage.shadowRoot!.activeElement;

  async function press(panel: ZelligePanel, target: Element, name: string) {
    key(target, name);
    await settle(panel);
  }

  it('passes from one tile to the next with the arrows', async () => {
    const panel = await open();
    hit(panel, 0).focus();

    await press(panel, hit(panel, 0), 'ArrowRight');

    expect(focused(panel)).toBe(hit(panel, 1));
    expect(server.writes).toEqual([]);
  });

  it('names every tile for a screen reader, and says that M moves it', async () => {
    const panel = await open();

    expect(hit(panel, 0).getAttribute('aria-label')).toBe('Adjust Desk lamp');
    expect(hit(panel, 0).getAttribute('aria-keyshortcuts')).toBe('M');
  });

  it('starts a move with M, says so, and shows the four cases', async () => {
    const panel = await open();

    await press(panel, hit(panel, 0), 'm');

    expect(said(panel)).toBe('Moving Desk lamp. Use the arrow keys to choose a place.');
    expect(sides(panel).querySelectorAll('li')).toHaveLength(4);
    expect(words(sides(panel).querySelector('.hint')!)).toContain('the arrows choose the place');
    expect(server.writes).toEqual([]);
  });

  it('chooses a free place with the arrows, says it each time, and puts the tile there with Enter', async () => {
    const panel = await open();
    await press(panel, hit(panel, 0), 'm');

    await press(panel, hit(panel, 0), 'ArrowDown');
    expect(words(sides(panel).querySelector('.now')!)).toBe(
      'Desk lamp will go to column 1, row 2.',
    );
    await press(panel, hit(panel, 0), 'ArrowDown');
    expect(words(sides(panel).querySelector('.now')!)).toBe(
      'Desk lamp will go to column 1, row 3.',
    );
    await press(panel, hit(panel, 0), 'Enter');

    expect(lastWrite().pages[0]!.tiles[0]).toMatchObject({
      entity_id: 'light.desk',
      col: 0,
      row: 2,
    });
    expect(server.writes).toHaveLength(1);
    expect(said(panel)).toBe('Desk lamp has been moved.');
    expect(parts(panel).root.querySelector('zellige-ed-move')).toBeNull();
    // The focus stays on the tile, so that the keys go on working.
    expect(focused(panel)).toBe(hit(panel, 0));
  });

  it('refuses a tile of another size with a reason, and writes nothing on Enter', async () => {
    const panel = await open();
    await press(panel, hit(panel, 0), 'm');

    await press(panel, hit(panel, 0), 'ArrowRight');
    expect(words(sides(panel).querySelector('.now')!)).toBe(
      'Refused: Plug is not the same size as Desk lamp.',
    );
    await press(panel, hit(panel, 0), 'Enter');

    expect(server.writes).toEqual([]);
    expect(said(panel)).toBe('Refused: Plug is not the same size as Desk lamp.');
  });

  it('swaps two tiles of the same size', async () => {
    const panel = await open(
      salon([[tile('light.desk', 0, 0, 'small'), tile('switch.plug', 1, 0, 'small')]]),
    );
    await press(panel, hit(panel, 0), 'm');

    await press(panel, hit(panel, 0), 'ArrowRight');
    expect(words(sides(panel).querySelector('.now')!)).toBe('Desk lamp and Plug will swap places.');
    await press(panel, hit(panel, 0), 'Enter');

    expect(lastWrite().pages[0]!.tiles.map((one) => one.col)).toEqual([1, 0]);
    expect(said(panel)).toBe('Desk lamp and Plug swapped places.');
  });

  it('does nothing past the edge of the grid', async () => {
    const panel = await open(salon([[tile('light.desk', 0, 0, 'small')]]));
    await press(panel, hit(panel, 0), 'm');

    await press(panel, hit(panel, 0), 'ArrowLeft');
    await press(panel, hit(panel, 0), 'ArrowUp');

    expect(words(sides(panel).querySelector('.now')!)).toBe('Desk lamp stays in its place.');
    await press(panel, hit(panel, 0), 'Enter');
    expect(server.writes).toEqual([]);
  });

  it('goes to another page with Page down, and shows that page', async () => {
    const panel = await open();
    await press(panel, hit(panel, 0), 'm');

    await press(panel, hit(panel, 0), 'PageDown');
    expect(words(sides(panel).querySelector('.now')!)).toBe('Desk lamp will go to Salon 2.');
    const tabs = inside(parts(panel).root, 'zellige-ed-tabs').shadowRoot!;
    expect(tabs.querySelector('[aria-selected="true"]')!.getAttribute('data-page')).toBe('1');
    await press(panel, hit(panel, 0), 'Enter');

    expect(lastWrite().pages[0]!.tiles.map((one) => one.entity_id)).toEqual(['switch.plug']);
    expect(lastWrite().pages[1]!.tiles.map((one) => one.entity_id)).toEqual([
      'cover.shutter',
      'light.desk',
    ]);
    expect(said(panel)).toBe('Desk lamp is now on Salon 2.');
  });

  it('is dropped by Escape: nothing moves, the page of the tile comes back, it is said', async () => {
    const panel = await open();
    await press(panel, hit(panel, 0), 'm');
    await press(panel, hit(panel, 0), 'PageDown');

    await press(panel, hit(panel, 0), 'Escape');

    expect(server.writes).toEqual([]);
    expect(parts(panel).root.querySelector('zellige-ed-move')).toBeNull();
    expect(said(panel)).toBe('Move cancelled.');
    const tabs = inside(parts(panel).root, 'zellige-ed-tabs').shadowRoot!;
    expect(tabs.querySelector('[aria-selected="true"]')!.getAttribute('data-page')).toBe('0');
  });

  it('starts from « Move to… » in the settings of the tile, and gives the focus to the tile', async () => {
    const panel = await open();
    await click(panel, hit(panel, 0));
    const button = inside(parts(panel).tile, '.move');
    expect(words(button)).toBe('Move to…');

    await click(panel, button);

    expect(said(panel)).toBe('Moving Desk lamp. Use the arrow keys to choose a place.');
    expect(sides(panel).querySelectorAll('li')).toHaveLength(4);
    expect(focused(panel)).toBe(hit(panel, 0));
  });

  it('offers the same moves as buttons, for whoever cannot drag or press the keys', async () => {
    const panel = await open();
    await click(panel, hit(panel, 0));
    await click(panel, inside(parts(panel).tile, '.move'));

    await click(panel, sides(panel).querySelector('button[aria-label="Down"]'));
    await click(panel, sides(panel).querySelector('button[aria-label="Down"]'));
    expect(words(sides(panel).querySelector('.now')!)).toBe(
      'Desk lamp will go to column 1, row 3.',
    );
    await click(panel, sides(panel).querySelector('.drop'));

    expect(lastWrite().pages[0]!.tiles[0]).toMatchObject({ col: 0, row: 2 });
  });

  it('gives each command a name, and « Place it here » is greyed while the target is refused', async () => {
    const panel = await open();
    await press(panel, hit(panel, 0), 'm');
    await press(panel, hit(panel, 0), 'ArrowRight');

    const side = sides(panel);
    for (const button of Array.from(side.querySelectorAll('button'))) {
      expect(button.getAttribute('aria-label') ?? button.textContent!.trim()).not.toBe('');
    }
    expect(side.querySelector('.drop')!.hasAttribute('disabled')).toBe(true);
    expect(side.querySelector('[role="status"]')!.getAttribute('aria-live')).toBe('polite');
  });

  it('never commands a device', async () => {
    const panel = await open();
    await press(panel, hit(panel, 0), 'm');
    await press(panel, hit(panel, 0), 'ArrowDown');
    await press(panel, hit(panel, 0), 'Enter');

    expect(server.callService).not.toHaveBeenCalled();
  });
});

describe('the touch targets of the open screen (FR-056)', () => {
  const cssOf = (element: { styles?: unknown }) =>
    [element.styles ?? []]
      .flat(Infinity)
      // The shared styles take their size from the pointer (`styles.ts`): not counted here.
      .filter((one) => one !== editorStyles)
      .map((one) => (one as { cssText?: string }).cssText ?? '')
      .join('\n');

  it('are 44 px at least in the move, buttons and arrows', () => {
    const css = cssOf(ZelligeEdMove);

    expect(css).toMatch(/min-height:\s*44px/);
    expect(css).toMatch(/min-width:\s*44px/);
    expect(css).toMatch(/grid-template-columns:\s*repeat\(3,\s*44px\)/);
  });

  it('are never smaller than 44 px high in the other parts of the screen', () => {
    const parts = [
      ZelligeEdScreen,
      ZelligeEdTabs,
      ZelligeEdDevices,
      ZelligeEdTile,
      ZelligeEdUndo,
      ZelligeEdIconPicker,
    ];

    for (const part of parts) {
      const heights = [...cssOf(part).matchAll(/min-height:\s*(\d+)px/g)].map((one) =>
        Number(one[1]),
      );
      expect(heights.length).toBeGreaterThan(0);
      expect(Math.min(...heights), part.name).toBeGreaterThanOrEqual(44);
    }
  });
});
