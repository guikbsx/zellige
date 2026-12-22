// Moving a tile without dragging (FR-056; research.md, R17): the tile has the focus, the arrows
// pass from one tile to the next, M (or « Move to… ») starts a move, the arrows choose the
// place, Enter puts the tile there, Escape drops the move. Only the choices are here, as
// functions: the screen applies them and says each step to a screen reader.
import type { Grid } from '@zellige/shared/formats';
import type { PlacedTile, Tile } from '@zellige/shared/layout';

import { spanOf, type Spot } from './place';

export type Direction = 'left' | 'right' | 'up' | 'down';

export type KeyAction =
  | { kind: 'arrow'; direction: Direction }
  | { kind: 'page'; delta: 1 | -1 }
  | { kind: 'drop' }
  | { kind: 'cancel' }
  | { kind: 'start' };

const ARROWS: Record<string, Direction> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

/** What a key means to the tile that has the focus. Nothing: the key is not ours. */
export function keyAction(
  event: Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey'>,
): KeyAction | undefined {
  if (event.altKey || event.ctrlKey || event.metaKey) return undefined;
  const direction = ARROWS[event.key];
  if (direction) return { kind: 'arrow', direction };
  switch (event.key) {
    case 'm':
    case 'M':
      return { kind: 'start' };
    case 'Enter':
      return { kind: 'drop' };
    case 'Escape':
      return { kind: 'cancel' };
    case 'PageDown':
      return { kind: 'page', delta: 1 };
    case 'PageUp':
      return { kind: 'page', delta: -1 };
    default:
      return undefined;
  }
}

const OFFSET: Record<Direction, Spot> = {
  left: { col: -1, row: 0 },
  right: { col: 1, row: 0 },
  up: { col: 0, row: -1 },
  down: { col: 0, row: 1 },
};

/**
 * The place one cell from `from` towards `direction`, kept inside the grid for a tile of
 * `size`. At the edge it stays where it is.
 */
export function stepFrom(grid: Grid, from: Spot, size: Tile['size'], direction: Direction): Spot {
  const { cols, rows } = spanOf(size);
  const way = OFFSET[direction];
  return {
    col: Math.min(Math.max(from.col + way.col, 0), grid.columns - cols),
    row: Math.min(Math.max(from.row + way.row, 0), grid.rows - rows),
  };
}

const centre = (tile: Tile) => {
  const { cols, rows } = spanOf(tile.size);
  const { col, row } = tile as PlacedTile;
  return { x: col + cols / 2, y: row + rows / 2 };
};

/**
 * The tile that the arrow leads to from `from`: the nearest one whose centre lies in that
 * direction, a little more weight on staying in line. Nothing when there is none.
 */
export function neighbour(tiles: Tile[], from: number, direction: Direction): number | undefined {
  const here = centre(tiles[from]!);
  let best: number | undefined;
  let bestScore = Infinity;
  tiles.forEach((tile, at) => {
    if (at === from) return;
    const there = centre(tile);
    const dx = there.x - here.x;
    const dy = there.y - here.y;
    const along =
      direction === 'left' ? -dx : direction === 'right' ? dx : direction === 'up' ? -dy : dy;
    if (along <= 0) return;
    const across = Math.abs(direction === 'left' || direction === 'right' ? dy : dx);
    // Straight ahead first, then the nearest.
    const score = along + across * 2;
    if (score < bestScore) {
      bestScore = score;
      best = at;
    }
  });
  return best;
}
