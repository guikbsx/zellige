// What a page of each format holds, how an adaptive list flows, and what a change of format
// keeps (specs/004-screen-formats).
import { describe, expect, it } from 'vitest';

import { convertTiles, flow, formatOf, homeTilesOf, placesOf, unplaced } from '../src/formats';
import type { SharedHome, Size, Tile } from '../src/layout';

/** A tile of a grid, named by its letter. */
const at = (name: string, col: number, row: number, size: Size = 'small'): Tile => ({
  col,
  row,
  size,
  kind: 'entity',
  entity_id: `light.${name}`,
});

/** A tile of an adaptive page. */
const next = (name: string, size: Size = 'small'): Tile => ({
  size,
  kind: 'entity',
  entity_id: `light.${name}`,
});

const places = (tiles: Tile[]) =>
  tiles.map((tile) => [tile.entity_id!.slice(6), tile.col, tile.row]);

describe('the format of a screen', () => {
  it('is square when the screen says none', () => {
    expect(formatOf(undefined)).toBe('square');
    expect(formatOf({})).toBe('square');
    expect(formatOf({ format: 'adaptive' })).toBe('adaptive');
  });

  it('counts the places the tiles cover', () => {
    expect(placesOf([next('a', 'large'), next('b', 'medium'), next('c')])).toBe(7);
  });
});

describe('the flow of an adaptive page', () => {
  it('places the tiles row by row, in their order', () => {
    const list = [next('a', 'large'), next('b'), next('c'), next('d', 'medium'), next('e')];

    const pages = flow(list, { columns: 4, rows: 3 });

    expect(pages.map(places)).toEqual([
      [
        ['a', 0, 0],
        ['b', 2, 0],
        ['c', 3, 0],
        ['d', 2, 1],
        ['e', 0, 2],
      ],
    ]);
  });

  it('never lets a later tile jump into a gap left before it', () => {
    // The medium tile does not fit at the end of the first row: its place stays empty.
    const list = [next('a'), next('b'), next('c'), next('d', 'medium'), next('e')];

    const [page] = flow(list, { columns: 4, rows: 3 });

    expect(places(page!)).toEqual([
      ['a', 0, 0],
      ['b', 1, 0],
      ['c', 2, 0],
      ['d', 0, 1],
      ['e', 2, 1],
    ]);
  });

  it('opens a page for what has no place left, and goes on in order', () => {
    const list = [next('a', 'large'), next('b', 'large'), next('c')];

    const pages = flow(list, { columns: 2, rows: 2 });

    expect(pages.map(places)).toEqual([[['a', 0, 0]], [['b', 0, 0]], [['c', 0, 0]]]);
  });

  it('gives one empty page to an empty list', () => {
    expect(flow([], { columns: 4, rows: 3 })).toEqual([[]]);
  });

  it('keeps one object for a tile that stays where it was, and tells its rank', () => {
    const list = [next('a'), next('b')];

    const [first] = flow(list, { columns: 4, rows: 3 });
    const [again] = flow(list, { columns: 4, rows: 3 });
    const [narrow] = flow(list, { columns: 2, rows: 2 });
    const [wide] = flow(list, { columns: 6, rows: 3 });

    expect(again![0]).toBe(first![0]);
    expect(first!.map((tile) => tile.rank)).toEqual([0, 1]);
    expect(narrow![1]).toMatchObject({ col: 1, row: 0 });
    expect(wide![1]).toMatchObject({ col: 1, row: 0, rank: 1 });
  });
});

describe('a tile of an adaptive page', () => {
  it('has no place, and stays the same object', () => {
    const placed = { ...at('a', 2, 1), rank: 3 };

    expect(unplaced(placed)).toEqual(next('a'));
    expect(unplaced(placed)).toBe(unplaced(placed));
  });
});

describe('a change of format', () => {
  it('changes nothing for the same format', () => {
    const tiles = [at('a', 0, 0)];

    expect(convertTiles(tiles, 'portrait', 'portrait')).toEqual({ kept: tiles, left: [] });
  });

  it('keeps every place from a grid to a larger one', () => {
    const tiles = [at('a', 0, 0, 'large'), at('b', 3, 2)];

    expect(convertTiles(tiles, 'square', 'portrait')).toEqual({ kept: tiles, left: [] });
    expect(convertTiles(tiles, 'square', 'landscape')).toEqual({ kept: tiles, left: [] });
  });

  it('keeps the tiles that stand in a smaller grid, and leaves the others out', () => {
    const tiles = [at('a', 0, 0), at('b', 0, 2, 'large'), at('c', 2, 5)];

    const { kept, left } = convertTiles(tiles, 'portrait', 'square');

    expect(places(kept)).toEqual([['a', 0, 0]]);
    expect(places(left)).toEqual([
      ['b', 0, 2],
      ['c', 2, 5],
    ]);
  });

  it('orders a grid as it is read, row by row, when it becomes adaptive', () => {
    const tiles = [at('c', 0, 1), at('b', 2, 0, 'medium'), at('a', 0, 0)];

    const { kept, left } = convertTiles(tiles, 'square', 'adaptive');

    expect(kept).toEqual([next('a'), next('b', 'medium'), next('c')]);
    expect(left).toEqual([]);
  });

  it('places an adaptive list in order, at the first free place, and leaves out the rest', () => {
    const list = [next('a', 'large'), next('b', 'large'), next('c', 'large'), next('d')];

    const { kept, left } = convertTiles(list, 'adaptive', 'square');

    expect(places(kept)).toEqual([
      ['a', 0, 0],
      ['b', 2, 0],
      ['d', 0, 2],
    ]);
    expect(left).toEqual([next('c', 'large')]);
  });
});

describe('the shared « Maison » in a format', () => {
  const home: SharedHome = {
    weather: null,
    tiles: [at('b', 0, 1), at('a', 0, 0)],
    formats: { portrait: { tiles: [at('p', 0, 5)] }, landscape: { tiles: [] } },
  };

  it('is the page of the format when it has one, even empty', () => {
    expect(homeTilesOf(home, 'portrait')).toEqual([at('p', 0, 5)]);
    expect(homeTilesOf(home, 'landscape')).toEqual([]);
  });

  it('is the square one otherwise, in the order it is read for an adaptive screen', () => {
    expect(homeTilesOf(home, 'square')).toBe(home.tiles);
    expect(homeTilesOf({ ...home, formats: {} }, 'portrait')).toBe(home.tiles);
    expect(homeTilesOf(home, 'adaptive')).toEqual([next('a'), next('b')]);
  });
});
