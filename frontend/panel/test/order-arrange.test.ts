// The rules of an adaptive page (specs/004-screen-formats, histoire 3; tasks.md, T030, T033): it is
// a list of 60 places at most, that a gesture reorders, adds to and takes from. Nothing has a place.
import { describe, expect, it } from 'vitest';

import type { Screen, Tile } from '@zellige/shared/layout';

import {
  addTile,
  moveTile,
  pageWithRoom,
  planAdaptive,
  restoreTile,
  roomFor,
  sizeFits,
} from '../src/screen/order/arrange';

const device = (id: string, size: Tile['size'] = 'small'): Tile => ({
  size,
  kind: 'entity',
  entity_id: id,
});

const screenWith = (...pages: Tile[][]): Screen => ({
  id: 'salon',
  name: 'Salon',
  area_id: null,
  format: 'adaptive',
  mode: 'light',
  sleep_after: null,
  header: { temperature: null, humidity: null, third: null },
  pages: pages.map((tiles) => ({ tiles })),
});

const ids = (screen: Screen, page = 0) => screen.pages[page]!.tiles.map((tile) => tile.entity_id);

// Fifteen large tiles cover the 60 places of a page.
const full = Array.from({ length: 15 }, (_, at) => device(`light.big${at}`, 'large'));

describe('the places of an adaptive page', () => {
  it('counts 1, 2 and 4 places, and 60 at most', () => {
    const tiles = [...full.slice(0, 14), device('light.a', 'medium'), device('light.b')];

    expect(roomFor(tiles, 'small')).toBe(true);
    expect(roomFor(tiles, 'medium')).toBe(false);
    expect(roomFor(full, 'small')).toBe(false);
  });

  it('lets a tile grow only while the page holds it', () => {
    const tiles = [...full.slice(0, 14), device('light.a'), device('light.b')];

    expect(sizeFits(tiles, 14, 'medium')).toBe(true);
    expect(sizeFits(tiles, 14, 'large')).toBe(false);
    expect(sizeFits(tiles, 0, 'small')).toBe(true);
  });

  it('finds the first page with room for a size', () => {
    expect(pageWithRoom(screenWith(full, []), 'large')).toBe(1);
    expect(pageWithRoom(screenWith(full), 'small')).toBeUndefined();
  });
});

describe('the order', () => {
  const screen = screenWith([device('light.a'), device('light.b'), device('light.c')], []);

  it('moves a tile within its page, the others closing up', () => {
    expect(ids(moveTile(screen, { page: 0, index: 2 }, { page: 0, index: 0 }))).toEqual([
      'light.c',
      'light.a',
      'light.b',
    ]);
    expect(ids(moveTile(screen, { page: 0, index: 0 }, { page: 0, index: 1 }))).toEqual([
      'light.b',
      'light.a',
      'light.c',
    ]);
    expect(ids(screen)).toEqual(['light.a', 'light.b', 'light.c']);
  });

  it('moves a tile to another page, at the place given', () => {
    const moved = moveTile(screen, { page: 0, index: 1 }, { page: 1, index: 0 });

    expect(ids(moved, 0)).toEqual(['light.a', 'light.c']);
    expect(ids(moved, 1)).toEqual(['light.b']);
  });

  it('refuses a page that has no room, and a page or a tile that is not there', () => {
    const crowded = screenWith([device('light.a')], full);

    expect(moveTile(crowded, { page: 0, index: 0 }, { page: 1, index: 0 })).toBe(crowded);
    expect(moveTile(crowded, { page: 0, index: 4 }, { page: 0, index: 0 })).toBe(crowded);
    expect(moveTile(crowded, { page: 0, index: 0 }, { page: 3, index: 0 })).toBe(crowded);
  });
});

describe('adding', () => {
  it('goes at the end of the page, without a place', () => {
    const screen = screenWith([device('light.a')]);
    // A light proposes the medium size, as on a grid.
    const plan = planAdaptive(screen, 0, 'light.b');

    expect(plan).toEqual({ kind: 'direct', page: 0, size: 'medium', spot: { col: 0, row: 0 } });
    const next = addTile(screen, 'light.b', plan as never);
    expect(next.pages[0]!.tiles[1]).toEqual({
      size: 'medium',
      kind: 'entity',
      entity_id: 'light.b',
    });
  });

  it('says where a device already is, and offers another page or a new one when full', () => {
    const screen = screenWith(full, [device('light.a')]);

    expect(planAdaptive(screen, 0, 'light.a')).toEqual({ kind: 'placed', page: 1 });
    expect(planAdaptive(screen, 0, 'light.b')).toMatchObject({
      kind: 'ask',
      free: 1,
      options: [{ kind: 'page', page: 1, size: 'medium', free: 59 }, { kind: 'new_page' }],
    });
    expect(planAdaptive(screenWith(full, full, full, full, full), 0, 'light.b')).toMatchObject({
      options: [],
    });
  });

  it('adds the page asked for, and nothing twice', () => {
    const screen = screenWith(full);
    const next = addTile(screen, 'light.b', { kind: 'new_page', size: 'small' });

    expect(ids(next, 1)).toEqual(['light.b']);
    expect(addTile(next, 'light.b', { kind: 'new_page', size: 'small' })).toBe(next);
  });
});

describe('undoing a removal', () => {
  it('puts the tile back at its rank, or at the end of a page with room', () => {
    const screen = screenWith([device('light.a'), device('light.c')], []);

    expect(ids(restoreTile(screen, 0, 1, device('light.b'))!)).toEqual([
      'light.a',
      'light.b',
      'light.c',
    ]);
    const crowded = screenWith(full, []);
    expect(ids(restoreTile(crowded, 0, 1, device('light.b'))!, 1)).toEqual(['light.b']);
    expect(restoreTile(screenWith(full), 0, 1, device('light.b'))).toBeUndefined();
    expect(restoreTile(screen, 0, 0, device('light.a'))).toBe(screen);
  });
});
