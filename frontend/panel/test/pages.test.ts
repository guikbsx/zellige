// @vitest-environment happy-dom
// The pages of a screen (tasks.md, T107; FR-036; US4; specs/005-simplified-screens, FR-021):
// « + » up to five, then greyed with the reason; a page that has tiles asks before it goes from
// the menu « … », and says how many; the devices come back among those not placed; the last page
// stays; the order changes by dragging a tab or with the keys.
import './setup';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Screen } from '@zellige/shared/layout';

import type { ZelligePanel } from '../src/zellige-panel';
import {
  cleanScreenTests,
  click,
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
  words,
  names,
} from './screen-fixtures';

beforeEach(resetScreenTests);
afterEach(cleanScreenTests);

const tabs = (panel: ZelligePanel) => inside(parts(panel).root, 'zellige-ed-tabs').shadowRoot!;
const tab = (panel: ZelligePanel, page: number) =>
  inside<HTMLElement>(tabs(panel), `[role="tab"][data-page="${page}"]`);
const add = (panel: ZelligePanel) => inside<HTMLButtonElement>(tabs(panel), '.add');
const menu = (panel: ZelligePanel) => inside(parts(panel).root, 'zellige-ed-page-menu').shadowRoot!;
/** Opens the menu « … » and gives its « Delete this page ». */
async function remove(panel: ZelligePanel) {
  await click(panel, inside(menu(panel), '.opener'));
  return inside<HTMLButtonElement>(menu(panel), '.delete');
}
const labels = (panel: ZelligePanel) =>
  Array.from(tabs(panel).querySelectorAll('[role="tab"][data-page]'), (one) =>
    one.getAttribute('aria-label'),
  );
const selected = (panel: ZelligePanel) =>
  tabs(panel).querySelector('[aria-selected="true"]')!.getAttribute('data-page');
const dialog = (panel: ZelligePanel) => menu(panel).querySelector('zellige-ed-confirm');

function pointer(type: string, x: number, y: number) {
  return new PointerEvent(type, {
    pointerId: 3,
    pointerType: 'mouse',
    clientX: x,
    clientY: y,
    button: 0,
    bubbles: true,
    cancelable: true,
    composed: true,
  });
}

const pagesOf = (count: number): Screen =>
  salon(Array.from({ length: count }, (_, at) => [tile(`switch.s${at}`, 0, 0, 'small')]));

describe('adding a page', () => {
  it('puts an empty page after the last one, opens it, and writes it', async () => {
    const panel = await open();
    expect(words(add(panel))).toBe('Add a page');

    await click(panel, add(panel));

    expect(lastWrite().pages.map((page) => page.tiles.length)).toEqual([2, 1, 0]);
    expect(server.writes).toHaveLength(1);
    expect(labels(panel)).toEqual(['Salon 1', 'Salon 2', 'Salon 3']);
    expect(selected(panel)).toBe('2');
  });

  it('goes grey at five pages and says why, and a click then writes nothing', async () => {
    const panel = await open(pagesOf(4));
    expect(add(panel).disabled).toBe(false);

    await click(panel, add(panel));

    expect(lastWrite().pages).toHaveLength(5);
    expect(add(panel).disabled).toBe(true);
    expect(words(tabs(panel))).toContain('5 pages at most.');
    await click(panel, add(panel));
    expect(server.writes).toHaveLength(1);
  });
});

describe('deleting a page', () => {
  it('asks first when the page has tiles, says how many, and writes nothing before the answer', async () => {
    const panel = await open();

    await click(panel, await remove(panel));

    expect(dialog(panel)).not.toBeNull();
    expect(words(dialog(panel)!.shadowRoot!)).toContain('2 tiles');
    expect(server.writes).toEqual([]);
  });

  it('keeps the page when the answer is no', async () => {
    const panel = await open();
    await click(panel, await remove(panel));

    await click(panel, inside(dialog(panel)!.shadowRoot!, '.cancel'));

    expect(dialog(panel)).toBeNull();
    expect(server.writes).toEqual([]);
    expect(labels(panel)).toEqual(['Salon 1', 'Salon 2']);
  });

  it('takes the page off when the answer is yes, and its devices go back among those not placed', async () => {
    const panel = await open();
    await click(panel, await remove(panel));

    await click(panel, inside(dialog(panel)!.shadowRoot!, '.confirm'));

    expect(lastWrite().pages).toHaveLength(1);
    expect(lastWrite().pages[0]!.tiles.map((one) => one.entity_id)).toEqual(['cover.shutter']);
    expect(labels(panel)).toEqual(['Salon 1']);
    expect(names(rows(panel, 'Not placed yet'))).toEqual(
      expect.arrayContaining(['Desk lamp', 'Plug']),
    );
  });

  it('says the same with one tile, and shows the page that follows', async () => {
    const panel = await open();
    await click(panel, tab(panel, 1));

    await click(panel, await remove(panel));

    expect(words(dialog(panel)!.shadowRoot!)).toContain('1 tile');
    await click(panel, inside(dialog(panel)!.shadowRoot!, '.confirm'));
    expect(selected(panel)).toBe('0');
  });

  it('does not ask for a page with nothing on it', async () => {
    const panel = await open(salon([[tile('light.desk', 0, 0, 'small')], []]));
    await click(panel, tab(panel, 1));

    await click(panel, await remove(panel));

    expect(dialog(panel)).toBeNull();
    expect(lastWrite().pages).toHaveLength(1);
  });

  it('keeps the last page: the button is grey, with its reason, and nothing is written', async () => {
    const panel = await open(pagesOf(1));

    const button = await remove(panel);
    expect(button.disabled).toBe(true);
    expect(words(menu(panel))).toContain('A screen keeps at least one page.');
    await click(panel, button);
    expect(dialog(panel)).toBeNull();
    expect(server.writes).toEqual([]);
  });
});

describe('the order of the pages', () => {
  it('changes when a tab is dragged onto another one, and the page goes on being shown', async () => {
    const panel = await open();
    const from = tab(panel, 0);
    const over = tab(panel, 1);
    over.getBoundingClientRect = () => ({ left: 500, top: 10, right: 600, bottom: 50 }) as DOMRect;
    from.dispatchEvent(pointer('pointerdown', 30, 30));
    from.dispatchEvent(pointer('pointermove', 60, 30));
    from.dispatchEvent(pointer('pointermove', 550, 30));
    await settle(panel);
    expect(over.classList.contains('hot')).toBe(true);

    from.dispatchEvent(pointer('pointerup', 550, 30));
    await settle(panel);

    expect(lastWrite().pages.map((page) => page.tiles[0]!.entity_id)).toEqual([
      'cover.shutter',
      'light.desk',
    ]);
    expect(selected(panel)).toBe('1');
  });

  it('is left alone by a simple click: the tab only opens its page', async () => {
    const panel = await open();

    await click(panel, tab(panel, 1));

    expect(server.writes).toEqual([]);
    expect(selected(panel)).toBe('1');
  });

  it('changes with Shift and an arrow, keeps the focus on the page, and says it', async () => {
    const panel = await open(pagesOf(3));
    await click(panel, tab(panel, 1));

    tab(panel, 1).dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowLeft',
        shiftKey: true,
        bubbles: true,
        composed: true,
      }),
    );
    await settle(panel);

    expect(lastWrite().pages.map((page) => page.tiles[0]!.entity_id)).toEqual([
      'switch.s1',
      'switch.s0',
      'switch.s2',
    ]);
    expect(selected(panel)).toBe('0');
    expect(tabs(panel).activeElement).toBe(tab(panel, 0));
    expect(words(parts(panel).root.querySelector('[role="status"]')!)).toBe(
      'The page is now number 1 of 3.',
    );
  });

  it('stops at the ends', async () => {
    const panel = await open();

    tab(panel, 0).dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowLeft',
        shiftKey: true,
        bubbles: true,
        composed: true,
      }),
    );
    await settle(panel);

    expect(server.writes).toEqual([]);
  });
});
