// Where the cells stand on the page (tasks.md, T083, T084): the selection layer must lie on
// the tiles of the wall's page, so these numbers are read back from the wall's own styles.
import { describe, expect, it } from 'vitest';

import { pageStyles } from '@zellige/shared/draw/styles';

import { boxOf, CELL, cellAt, GAP, LEFT, PAGE, TOP } from '../src/screen/grid';

const css = pageStyles.cssText.replace(/\s+/g, ' ');

describe('the geometry of the grid', () => {
  it('is the geometry of the page the wall draws', () => {
    expect(css).toContain(`left: ${LEFT}px`);
    expect(css).toContain(`top: ${TOP}px`);
    expect(css).toContain(`grid-template-columns: repeat(4, ${CELL}px)`);
    expect(css).toContain(`grid-template-rows: repeat(3, ${CELL}px)`);
    expect(css).toContain(`grid-gap: ${GAP}px`);
    expect(PAGE).toBe(480);
  });

  it('places a tile in percent of the page, for every size', () => {
    const small = boxOf({ col: 0, row: 0 }, 'small');
    expect(small.left).toBeCloseTo((17 / 480) * 100, 6);
    expect(small.top).toBeCloseTo((97 / 480) * 100, 6);
    expect(small.width).toBeCloseTo((104 / 480) * 100, 6);
    expect(small.height).toBeCloseTo((104 / 480) * 100, 6);

    const large = boxOf({ col: 2, row: 1 }, 'large');
    expect(large.left).toBeCloseTo(((17 + 2 * 114) / 480) * 100, 6);
    expect(large.top).toBeCloseTo(((97 + 114) / 480) * 100, 6);
    expect(large.width).toBeCloseTo((218 / 480) * 100, 6);
    expect(large.height).toBeCloseTo((218 / 480) * 100, 6);

    expect(boxOf({ col: 0, row: 0 }, 'medium').width).toBeCloseTo((218 / 480) * 100, 6);
    expect(boxOf({ col: 0, row: 0 }, 'medium').height).toBeCloseTo((104 / 480) * 100, 6);
  });

  it('keeps the last cell inside the page', () => {
    const last = boxOf({ col: 3, row: 2 }, 'small');

    expect(last.left + last.width).toBeLessThan(100);
    expect(last.top + last.height).toBeLessThan(100);
  });

  it('finds the cell under a point, and the nearest one outside the grid', () => {
    expect(cellAt(17 + 50, 97 + 50)).toEqual({ col: 0, row: 0 });
    expect(cellAt(17 + 114 * 3 + 5, 97 + 114 * 2 + 5)).toEqual({ col: 3, row: 2 });
    expect(cellAt(0, 0)).toEqual({ col: 0, row: 0 });
    expect(cellAt(479, 479)).toEqual({ col: 3, row: 2 });
    // The point of the top-left corner of a tile of two by two cannot start on the last cells.
    expect(cellAt(479, 479, 'large')).toEqual({ col: 2, row: 1 });
    expect(cellAt(479, 0, 'medium')).toEqual({ col: 2, row: 0 });
  });
});
