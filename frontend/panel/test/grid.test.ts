// Where the cells stand on the page (tasks.md, T083, T084): the selection layer must lie on
// the tiles of the wall's page, so these numbers are read back from the wall's own styles, and
// those of the other formats from the geometry the wall draws them with.
import { describe, expect, it } from 'vitest';

import { geometryOf } from '@zellige/shared/draw/geometry';
import { pageStyles } from '@zellige/shared/draw/styles';

import { boxOf, CELL, cellAt, cornerOf, extentOf } from '../src/screen/grid';

const css = pageStyles.cssText.replace(/\s+/g, ' ');
const SQUARE = geometryOf('square');

describe('the geometry of the grid', () => {
  it('is the geometry of the page the wall draws', () => {
    expect(css).toContain(`left: ${SQUARE.left}px`);
    expect(css).toContain(`top: ${SQUARE.top}px`);
    expect(css).toContain(`grid-template-columns: repeat(4, ${CELL}px)`);
    expect(css).toContain(`grid-template-rows: repeat(3, ${CELL}px)`);
    expect(css).toContain(`grid-gap: ${SQUARE.gapX}px`);
    expect([SQUARE.width, SQUARE.height, SQUARE.gapY]).toEqual([480, 480, 10]);
  });

  it('places a tile in percent of the page, for every size', () => {
    const small = boxOf(SQUARE, { col: 0, row: 0 }, 'small');
    expect(small.left).toBeCloseTo((17 / 480) * 100, 6);
    expect(small.top).toBeCloseTo((97 / 480) * 100, 6);
    expect(small.width).toBeCloseTo((104 / 480) * 100, 6);
    expect(small.height).toBeCloseTo((104 / 480) * 100, 6);

    const large = boxOf(SQUARE, { col: 2, row: 1 }, 'large');
    expect(large.left).toBeCloseTo(((17 + 2 * 114) / 480) * 100, 6);
    expect(large.top).toBeCloseTo(((97 + 114) / 480) * 100, 6);
    expect(large.width).toBeCloseTo((218 / 480) * 100, 6);
    expect(large.height).toBeCloseTo((218 / 480) * 100, 6);

    expect(boxOf(SQUARE, { col: 0, row: 0 }, 'medium').width).toBeCloseTo((218 / 480) * 100, 6);
    expect(boxOf(SQUARE, { col: 0, row: 0 }, 'medium').height).toBeCloseTo((104 / 480) * 100, 6);
  });

  it('keeps the last cell inside the page, on every grid', () => {
    for (const format of ['square', 'portrait', 'landscape'] as const) {
      const page = geometryOf(format);
      const last = boxOf(page, { col: page.columns - 1, row: page.rows - 1 }, 'small');

      expect(last.left + last.width).toBeLessThan(100);
      expect(last.top + last.height).toBeLessThan(100);
    }
  });

  it('finds the cell under a point, and the nearest one outside the grid', () => {
    expect(cellAt(SQUARE, 17 + 50, 97 + 50)).toEqual({ col: 0, row: 0 });
    expect(cellAt(SQUARE, 17 + 114 * 3 + 5, 97 + 114 * 2 + 5)).toEqual({ col: 3, row: 2 });
    expect(cellAt(SQUARE, 0, 0)).toEqual({ col: 0, row: 0 });
    expect(cellAt(SQUARE, 479, 479)).toEqual({ col: 3, row: 2 });
    // The point of the top-left corner of a tile of two by two cannot start on the last cells.
    expect(cellAt(SQUARE, 479, 479, 'large')).toEqual({ col: 2, row: 1 });
    expect(cellAt(SQUARE, 479, 0, 'medium')).toEqual({ col: 2, row: 0 });
  });

  it('reaches the rows of a portrait page and the columns of a landscape one', () => {
    const portrait = geometryOf('portrait');
    const landscape = geometryOf('landscape');

    expect([portrait.width, portrait.height]).toEqual([480, 822]);
    expect([landscape.width, landscape.height]).toEqual([708, 480]);
    expect(cellAt(portrait, 17 + 5, 97 + 114 * 5 + 5)).toEqual({ col: 0, row: 5 });
    expect(cellAt(landscape, 17 + 114 * 5 + 5, 97 + 5)).toEqual({ col: 5, row: 0 });
    expect(cornerOf(portrait, { col: 1, row: 4 })).toEqual({ x: 131, y: 553 });
    expect(extentOf(landscape, 'large')).toEqual({ width: 218, height: 218 });
  });
});
