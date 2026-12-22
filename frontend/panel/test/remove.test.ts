// @vitest-environment happy-dom
// Taking a tile off the page (tasks.md, T091, T092; FR-029): the device goes back among those
// not placed yet, and the removal can be undone for ten seconds, then the offer goes away.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Screen, Tile } from '@zellige/shared/layout';

import { placedEntities } from '../src/screen/edits';
import { removeAt, restore, UNDO_MS, ZelligeEdUndo } from '../src/screen/remove';
import { screenOf } from './fake-zellige';

const tile = (id: string, col: number, row: number, size: Tile['size'], extra = {}): Tile => ({
  col,
  row,
  size,
  kind: 'entity',
  entity_id: id,
  ...extra,
});

const screenWith = (...pages: Tile[][]): Screen =>
  screenOf('salon', 'Salon', { pages: pages.map((tiles) => ({ tiles })) });

describe('removing a tile', () => {
  it('takes it off the page and nothing else, and gives it back for the undo', () => {
    const named = tile('light.a', 0, 0, 'medium', { name: 'Reading lamp', icon: 'light-desk' });
    const screen = screenWith([named, tile('switch.b', 2, 0, 'small')]);
    const before = JSON.stringify(screen);

    const { screen: next, removed } = removeAt(screen, 0, 0);

    expect(next.pages[0]!.tiles).toEqual([tile('switch.b', 2, 0, 'small')]);
    expect(removed).toEqual(named);
    expect(JSON.stringify(screen)).toBe(before);
  });

  it('leaves the device free to be placed again: it is no longer on the screen', () => {
    const screen = screenWith([tile('light.a', 0, 0, 'small')]);

    expect(placedEntities(screen).has('light.a')).toBe(true);
    expect(placedEntities(removeAt(screen, 0, 0).screen).has('light.a')).toBe(false);
  });

  it('is undone where the tile was, with its name and its icon', () => {
    const named = tile('light.a', 1, 1, 'medium', { name: 'Reading lamp', icon: 'light-desk' });
    const { screen, removed } = removeAt(
      screenWith([named, tile('switch.b', 0, 0, 'small')]),
      0,
      0,
    );

    const back = restore(screen, 0, removed);

    expect(back!.pages[0]!.tiles.at(-1)).toEqual(named);
    expect(back!.pages[0]!.tiles).toHaveLength(2);
  });

  it('is undone on the first free place of its size when its own was taken meanwhile', () => {
    const { screen, removed } = removeAt(screenWith([tile('light.a', 0, 0, 'small')]), 0, 0);
    const taken = { ...screen, pages: [{ tiles: [tile('switch.b', 0, 0, 'medium')] }] };

    const back = restore(taken, 0, removed);

    expect(back!.pages[0]!.tiles.at(-1)).toMatchObject({ entity_id: 'light.a', col: 2, row: 0 });
  });

  it('is undone on another page when its own page has no room left', () => {
    const full = Array.from({ length: 12 }, (_, at) =>
      tile(`switch.s${at}`, at % 4, Math.floor(at / 4), 'small'),
    );
    const { screen, removed } = removeAt(screenWith([tile('light.a', 0, 0, 'small')], []), 0, 0);
    const crowded = { ...screen, pages: [{ tiles: full }, { tiles: [] }] };

    const back = restore(crowded, 0, removed);

    expect(back!.pages[1]!.tiles).toEqual([{ ...removed, col: 0, row: 0 }]);
  });

  it('cannot be undone when the screen has no room at all, and says so by giving nothing', () => {
    const full = Array.from({ length: 12 }, (_, at) =>
      tile(`switch.s${at}`, at % 4, Math.floor(at / 4), 'small'),
    );
    const { removed } = removeAt(screenWith([tile('light.a', 0, 0, 'small')]), 0, 0);

    expect(restore({ ...screenWith(full) }, 0, removed)).toBeUndefined();
  });

  it('does not put back a device that was placed again meanwhile', () => {
    const { screen, removed } = removeAt(screenWith([tile('light.a', 0, 0, 'small')]), 0, 0);
    const placedAgain = { ...screen, pages: [{ tiles: [tile('light.a', 3, 2, 'small')] }] };

    expect(restore(placedAgain, 0, removed)).toBe(placedAgain);
  });
});

describe('the offer to undo', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    document.body.replaceChildren();
    vi.useRealTimers();
  });

  async function mount() {
    const toast = document.createElement('zellige-ed-undo') as ZelligeEdUndo;
    toast.name = 'Reading lamp';
    document.body.append(toast);
    await toast.updateComplete;
    return toast;
  }

  const heard = (toast: ZelligeEdUndo, type: string) => {
    const calls: number[] = [];
    toast.addEventListener(type, () => calls.push(1));
    return calls;
  };

  it('says what was removed, and offers to undo it', async () => {
    const toast = await mount();

    expect(toast.shadowRoot!.textContent).toContain('Reading lamp removed from the page.');
    expect(toast.shadowRoot!.querySelector('button')!.textContent!.trim()).toBe('Undo');
    expect(toast.getAttribute('role')).toBe('status');
  });

  it('holds for ten seconds, then goes away', async () => {
    const toast = await mount();
    const expired = heard(toast, 'zellige-ed-undo-expire');

    vi.advanceTimersByTime(UNDO_MS - 1);
    expect(expired).toHaveLength(0);
    vi.advanceTimersByTime(1);

    expect(UNDO_MS).toBe(10_000);
    expect(expired).toHaveLength(1);
  });

  it('asks to undo, once, and then waits for nothing', async () => {
    const toast = await mount();
    const undone = heard(toast, 'zellige-ed-undo');
    const expired = heard(toast, 'zellige-ed-undo-expire');

    toast.shadowRoot!.querySelector('button')!.click();
    vi.advanceTimersByTime(UNDO_MS * 2);

    expect(undone).toHaveLength(1);
    expect(expired).toHaveLength(0);
  });

  it('stops counting when it leaves the page', async () => {
    const toast = await mount();
    const expired = heard(toast, 'zellige-ed-undo-expire');

    toast.remove();
    vi.advanceTimersByTime(UNDO_MS * 2);

    expect(expired).toHaveLength(0);
  });
});
