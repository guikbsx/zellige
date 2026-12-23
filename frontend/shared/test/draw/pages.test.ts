// The pages a panel turns through: those of the screen it shows (contracts/wall.md, 1).
import { describe, expect, it } from 'vitest';

import { keyOf, screenPages } from '../../src/draw/pages';
import type { Screen, Tile } from '../../src/layout';

const light = (col: number): Tile => ({
  col,
  row: 0,
  size: 'small',
  kind: 'entity',
  entity_id: `light.l${col}`,
});

const screen = (id: string, extra: Partial<Screen> = {}): Screen => ({
  id,
  name: id,
  area_ids: [id],
  mode: 'auto',
  sleep_after: 60,
  header: { temperature: null, humidity: null, third: null },
  pages: [{ tiles: [light(0)] }, { tiles: [light(1)] }],
  ...extra,
});

describe('the pages of a screen', () => {
  it('are one for each page of the screen, numbered', () => {
    const pages = screenPages(screen('living'));

    expect(pages.map((page) => [page.key, page.kind, page.number])).toEqual([
      ['living:0', 'screen', 1],
      ['living:1', 'screen', 2],
    ]);
  });

  it('keep each tile at its place, under a key that tells the page and the place', () => {
    const [first] = screenPages(screen('living'));

    expect(keyOf(first!, first!.tiles[0]!)).toBe('living:0 0 0 small light.l0');
  });
});

describe('an adaptive screen', () => {
  const tiles = (count: number, prefix = 'a'): Tile[] =>
    Array.from({ length: count }, (_, at) => ({
      size: 'small' as const,
      kind: 'entity' as const,
      entity_id: `light.${prefix}${at}`,
    }));
  const own = screen('living', {
    format: 'adaptive',
    pages: [{ tiles: tiles(15) }, { tiles: tiles(2, 'b') }],
  });

  it('takes as many pages of the window as its tiles need, each page of the screen apart', () => {
    const pages = screenPages(own, { columns: 2, rows: 3 });

    expect(pages.map((page) => [page.key, page.number, page.tiles.length])).toEqual([
      ['living:0', 1, 6],
      ['living:0/1', 1, 6],
      ['living:0/2', 1, 3],
      ['living:1', 2, 2],
    ]);
  });

  it('has the grid of 480 × 480 when the window says none', () => {
    const pages = screenPages(own);

    expect(pages.map((page) => page.tiles.length)).toEqual([12, 3, 2]);
  });

  it('names a tile the same wherever the window puts it', () => {
    const narrow = screenPages(own, { columns: 2, rows: 3 });
    const wide = screenPages(own, { columns: 8, rows: 6 });
    const last = (pages: ReturnType<typeof screenPages>, id: string) => {
      const page = pages.find((one) => one.tiles.some((tile) => tile.entity_id === id))!;
      return keyOf(
        page,
        page.tiles.find((tile) => tile.entity_id === id)!,
      );
    };

    expect(last(narrow, 'light.a14')).toBe(last(wide, 'light.a14'));
    expect(last(narrow, 'light.a14')).toBe('living:0 #14 small light.a14');
  });
});
