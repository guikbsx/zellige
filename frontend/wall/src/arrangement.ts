// How many pages the room holds at once, and how big they are drawn (FR-019,
// research.md, R26). A page is 480 × 480; the smaller side of the panel sets the
// size of a single one.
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
