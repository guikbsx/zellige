// How many pages the room holds at once, and how big they are drawn (FR-019,
// research.md, R26). A square page is 480 × 480; the smaller side of the panel sets the
// size of a single one. The other formats fill the room, one page at a time
// (specs/004-screen-formats): their size comes from `geometryOf`.
import { CELL, type Geometry } from '@zellige/shared/draw/geometry';
import { SPANS } from '@zellige/shared/formats';
import type { PlacedTile } from '@zellige/shared/layout';

/** The side of the square page, and of the full screen of a tile. */
export const PAGE = 480;

/** Two pages share the room only if each stays at three quarters of the size it would have alone. */
const SHARE = 0.75;

export interface Arrangement {
  /** Pages side by side. */
  across: 1 | 2;
  /** Pages one under the other. */
  down: 1 | 2;
  /** The size of a page against its 480 pixels. */
  scale: number;
}

export function arrange(width: number, height: number, pages: number): Arrangement {
  const alone = Math.min(width, height) / PAGE;
  if (pages >= 2) {
    const side = Math.min(width / (2 * PAGE), height / PAGE);
    // A finger that goes up or down is a gauge's: only two pages, both in sight,
    // stand one under the other, so that nothing has to slide that way.
    const stacked = pages === 2 ? Math.min(width / PAGE, height / (2 * PAGE)) : 0;
    const best = Math.max(side, stacked);
    if (best > 0 && best >= alone * SHARE) {
      return side >= stacked
        ? { across: 2, down: 1, scale: side }
        : { across: 1, down: 2, scale: stacked };
    }
  }
  return { across: 1, down: 1, scale: alone };
}

/** The first page in front, at most: the last pages are seen together. */
export function lastPosition(pages: number, arrangement: Arrangement): number {
  return Math.max(0, pages - arrangement.across * arrangement.down);
}

/** Where a tile stands on its page: the grid the styles draw, from the geometry of the page. */
export function tilePlace(box: Geometry, { col, row, size }: PlacedTile) {
  const { cols, rows } = SPANS[size];
  return {
    x: box.left + col * (CELL + box.gapX),
    y: box.top + row * (CELL + box.gapY),
    width: cols * CELL + (cols - 1) * box.gapX,
    height: rows * CELL + (rows - 1) * box.gapY,
  };
}

/** The full screen: a square of 480 in the middle of the stage, smaller where it does not hold. */
export function sheetPlace(width: number, height: number) {
  const scale = Math.min(1, width / PAGE, height / PAGE);
  return { x: (width - PAGE * scale) / 2, y: (height - PAGE * scale) / 2, scale };
}
