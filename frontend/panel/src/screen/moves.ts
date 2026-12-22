// What a move does to a screen, whether it is dragged or chosen with the keys (FR-027): the
// four cases of `place.ts` on the page of the tile, or the first free place of another page.
// The outcome says what would happen and in words, and gives the screen that follows; applying
// it is the saver's business.
import type { Screen, Size, Tile } from '@zellige/shared/layout';
import type { Say, TextKey } from '@zellige/shared/strings';

import { gridOf } from '../format';
import { moveTile, moveToPage, type Spot } from '../place';
import { setTiles, tilesOf } from './edits';

/** A move in progress: where the tile is, and where it aims. */
export interface Moving {
  page: number;
  index: number;
  /** Where the top-left corner aims, on the page `to`. */
  anchor: Spot;
  /** The page it would land on: its own, unless a tab or the keys said another. */
  to: number;
  via: 'pointer' | 'keyboard';
}

export type Outcome =
  | { kind: 'same' }
  | { kind: 'place'; spot: Spot; screen: Screen }
  | { kind: 'swap'; spot: Spot; other: number; screen: Screen }
  | { kind: 'page'; spot: Spot; screen: Screen }
  | { kind: 'refused'; reason: 'outside' | 'straddle' }
  | { kind: 'refused'; reason: 'other_size'; other: number }
  | { kind: 'refused'; reason: 'full' };

export function outcomeOf(screen: Screen, moving: Moving): Outcome {
  const { page, index, anchor, to } = moving;
  const tiles = tilesOf(screen, page);
  if (to !== page) {
    const move = moveToPage(gridOf(screen), tiles, index, tilesOf(screen, to));
    if (move.kind === 'refused') return { kind: 'refused', reason: 'full' };
    return {
      kind: 'page',
      spot: move.spot,
      screen: setTiles(setTiles(screen, page, move.from), to, move.to),
    };
  }
  const move = moveTile(gridOf(screen), tiles, index, anchor);
  switch (move.kind) {
    case 'same':
      return { kind: 'same' };
    case 'place':
      return { kind: 'place', spot: anchor, screen: setTiles(screen, page, move.tiles) };
    case 'swap':
      return {
        kind: 'swap',
        spot: anchor,
        other: move.with,
        screen: setTiles(screen, page, move.tiles),
      };
    case 'refused':
      return move.reason === 'other_size'
        ? { kind: 'refused', reason: 'other_size', other: move.with }
        : { kind: 'refused', reason: move.reason };
  }
}

/** Where the tile ends up after a move that is carried out: its page and its place there. */
export function landing(moving: Moving, outcome: Outcome): { page: number; index: number } {
  if (outcome.kind === 'page') {
    return { page: moving.to, index: tilesOf(outcome.screen, moving.to).length - 1 };
  }
  return { page: moving.page, index: moving.index };
}

/** What the target looks like on the page that is shown: its place, its size, whether it is allowed. */
export interface Target {
  page: number;
  spot: Spot;
  size: Size;
  ok: boolean;
  /** A place that a suggestion offers, not one a tile is being moved to. */
  dashed?: boolean;
}

export function targetOf(moving: Moving, tile: Tile, outcome: Outcome): Target | undefined {
  if (outcome.kind === 'page') {
    return { page: moving.to, spot: outcome.spot, size: tile.size, ok: true };
  }
  if (outcome.kind === 'refused' && outcome.reason === 'full') return undefined;
  if (moving.to !== moving.page) return undefined;
  return {
    page: moving.page,
    spot: moving.anchor,
    size: tile.size,
    ok: outcome.kind !== 'refused',
  };
}

/** Which of the four reminders the outcome is: the one to highlight. */
export type Rule = 'free' | 'swap' | 'other' | 'page';

export function ruleOf(outcome: Outcome): Rule | undefined {
  switch (outcome.kind) {
    case 'place':
      return 'free';
    case 'swap':
      return 'swap';
    case 'page':
      return 'page';
    case 'refused':
      return outcome.reason === 'full' ? 'page' : 'other';
    case 'same':
      return undefined;
  }
}

/** `say` for a key that is only known to exist: the words of a move are chosen at run time. */
export type SayAny = (key: TextKey, values?: Record<string, string | number>) => string;

export const sayAny = (say: Say): SayAny => say as unknown as SayAny;

export interface Words {
  /** What would happen, now. */
  now: string;
  /** What has happened, once it is carried out. */
  done: string;
}

export interface Names {
  tile: string;
  other: (index: number) => string;
  page: (index: number) => string;
}

/** The sentences of a move, with the names of the tile, of the other tile and of the page. */
export function wordsOf(outcome: Outcome, names: Names, moving: Moving, say: SayAny): Words {
  const name = names.tile;
  switch (outcome.kind) {
    case 'same':
      return {
        now: say('editor_drag_now_same', { name }),
        done: say('editor_drag_done_refused'),
      };
    case 'place':
      return {
        now: say('editor_drag_now_place', {
          name,
          col: outcome.spot.col + 1,
          row: outcome.spot.row + 1,
        }),
        done: say('editor_drag_done_place', { name }),
      };
    case 'swap': {
      const other = names.other(outcome.other);
      return {
        now: say('editor_drag_now_swap', { name, other }),
        done: say('editor_drag_done_swap', { name, other }),
      };
    }
    case 'page': {
      const page = names.page(moving.to);
      return {
        now: say('editor_drag_now_page', { name, page }),
        done: say('editor_drag_done_page', { name, page }),
      };
    }
    case 'refused':
      return { now: refusal(outcome, names, moving, say), done: say('editor_drag_done_refused') };
  }
}

function refusal(
  outcome: Extract<Outcome, { kind: 'refused' }>,
  names: Names,
  moving: Moving,
  say: SayAny,
): string {
  const name = names.tile;
  switch (outcome.reason) {
    case 'other_size':
      return say('editor_drag_now_other_size', { name, other: names.other(outcome.other) });
    case 'straddle':
      return say('editor_drag_now_straddle', { name });
    case 'outside':
      return say('editor_drag_now_outside', { name });
    case 'full':
      return say('editor_drag_now_full', { name, page: names.page(moving.to) });
  }
}
