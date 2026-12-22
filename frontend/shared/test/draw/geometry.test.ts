// The page of each format in a room: the square one as the mockups drew it, the others filling
// the room with square cells (specs/004-screen-formats, the fill rule).
import { describe, expect, it } from 'vitest';

import {
  CELL,
  GAP,
  geometryOf,
  gridStyle,
  largeHeight,
  pageOf,
  pageStyle,
  WIDEST_GAP,
} from '../../src/draw/geometry';
import type { Format } from '../../src/layout';

/** Tablets and computers, with and without the sidebar of Home Assistant beside them. */
const ROOMS = [
  [480, 480],
  [800, 1280],
  [1280, 800],
  [1024, 800],
  [600, 1024],
  [1024, 600],
  [390, 844],
  [1664, 1080],
  [2560, 1440],
] as const;

describe('the square page', () => {
  it.each(ROOMS)(
    'stays 480 × 480 in a room of %i × %i, with its plain measures',
    (width, height) => {
      const box = geometryOf('square', { width, height });

      expect(box).toMatchObject({ width: 480, height: 480, left: 17, top: 97, gapX: 10, gapY: 10 });
      expect(box.scale).toBe(Math.min(width, height) / 480);
      expect(pageStyle(box)).toBe('');
      expect(gridStyle(box)).toBeUndefined();
    },
  );
});

describe('the page of a portrait screen', () => {
  it('is drawn as large as its grid goes, its gutters widened then its margins', () => {
    const box = geometryOf('portrait', { width: 800, height: 1280 });

    expect(box.scale).toBeCloseTo(1280 / 822);
    expect(box.width).toBeCloseTo((800 * 822) / 1280);
    expect(box).toMatchObject({ height: 822, gapX: 20, gapY: 10, left: 18, top: 97 });
  });

  it('is its smallest page without a room', () => {
    expect(geometryOf('portrait')).toMatchObject({
      width: 480,
      height: 822,
      columns: 4,
      rows: 6,
      scale: 1,
    });
  });
});

describe('the page of a landscape screen', () => {
  it('fills a tablet held sideways', () => {
    const box = geometryOf('landscape', { width: 1280, height: 800 });

    expect(box).toMatchObject({ width: 768, height: 480, gapX: 20, gapY: 10, left: 22, top: 97 });
  });

  it('keeps filling what the sidebar leaves, the room left going above and below', () => {
    const box = geometryOf('landscape', { width: 1024, height: 800 });

    expect(box).toMatchObject({ width: 708, gapX: 10, gapY: 20, top: 123 });
  });
});

describe.each<Format>(['portrait', 'landscape', 'adaptive'])('a %s page', (format) => {
  it.each(ROOMS)('fills a room of %i × %i with square cells in the middle', (width, height) => {
    const box = geometryOf(format, { width, height });
    const gridWidth = box.columns * CELL + (box.columns - 1) * box.gapX;
    const gridHeight = box.rows * CELL + (box.rows - 1) * box.gapY;

    // To the edges: the page at its scale is the room.
    expect(box.width * box.scale).toBeCloseTo(width);
    expect(box.height * box.scale).toBeCloseTo(height);
    for (const gap of [box.gapX, box.gapY]) {
      expect(gap).toBeGreaterThanOrEqual(GAP);
      expect(gap).toBeLessThanOrEqual(WIDEST_GAP);
    }
    // In the middle, between the sides, and between the header and the dots.
    expect(Math.abs(box.width - gridWidth - 2 * box.left)).toBeLessThan(2);
    expect(Math.abs(box.height - box.top - gridHeight - 51 - (box.top - 97))).toBeLessThan(2);
    expect(box.left).toBeGreaterThanOrEqual(17);
    expect(box.top).toBeGreaterThanOrEqual(97);
  });
});

describe('the page of an adaptive screen', () => {
  it.each([
    ['a phone', 390, 844, 3, 6],
    ['a tablet held upright', 800, 1280, 6, 10],
    ['a tablet held sideways', 1280, 800, 11, 5],
    ['a computer', 1664, 1080, 14, 8],
  ])('keeps the size of its cells on %s', (_name, width, height, columns, rows) => {
    const box = geometryOf('adaptive', { width, height });

    expect(box).toMatchObject({ columns, rows, scale: 1, width, height });
  });

  it('shrinks in a room that cannot hold a large tile', () => {
    const box = geometryOf('adaptive', { width: 200, height: 320 });

    expect(box).toMatchObject({ columns: 2, rows: 2 });
    expect(box.scale).toBeLessThan(1);
  });

  it('is the grid of 4 × 3 without a room', () => {
    expect(geometryOf('adaptive')).toMatchObject({ columns: 4, rows: 3, width: 480, height: 480 });
  });
});

describe('what a page gives its holder and its large tiles', () => {
  it('gives the holder the size of the page', () => {
    expect(pageStyle(geometryOf('portrait'))).toBe('width:480px;height:822px;');
  });

  it('places the grid, its columns, its rows and its gutters', () => {
    expect(gridStyle(geometryOf('landscape', { width: 1280, height: 800 }))).toBe(
      'left:22px;top:97px;grid-template-columns:repeat(6,104px);' +
        'grid-template-rows:repeat(3,104px);grid-column-gap:20px;grid-row-gap:10px',
    );
  });

  it('makes a large tile taller by what its rows stand apart', () => {
    expect(largeHeight(10)).toBe(216);
    expect(largeHeight(20)).toBe(226);
  });

  it('measures the page of a grid with its plain gutters', () => {
    expect(pageOf({ columns: 4, rows: 3 })).toEqual({ width: 480, height: 480 });
    expect(pageOf({ columns: 6, rows: 3 })).toEqual({ width: 708, height: 480 });
  });
});
