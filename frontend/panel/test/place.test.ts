// The rules of the grid (tasks.md, T079; FR-026 to FR-030, SC-007; mockup ED-6): where a tile
// can stand, what a move does, which sizes a tile may take, where an added device goes. Pure
// functions: no element, no Home Assistant.
import { describe, expect, it } from 'vitest';

import { DOMAINS } from '@zellige/shared/domains';
import { GRIDS } from '@zellige/shared/formats';
import type { PlacedTile, Size, Tile } from '@zellige/shared/layout';

import {
  allowedSizes,
  firstFree,
  freeCells,
  freeSpots,
  insideGrid,
  isFree,
  largestFit,
  moveTile,
  moveToPage,
  planAdd,
  pullSide,
  resizeTile,
  sizeOptions,
  spanOf,
  tileAt,
  type AddOption,
  type Spot,
  shapesOf,
} from '../src/place';

const SIZES: Size[] = ['small', 'medium', 'large'];
const SQUARE = GRIDS.square;
const { columns: COLUMNS, rows: ROWS } = SQUARE;

const tile = (col: number, row: number, size: Size, id = `light.l${col}${row}`): PlacedTile => ({
  col,
  row,
  size,
  kind: 'entity',
  entity_id: id,
});

// A page of twelve small tiles, or part of it.
const smalls = (count: number): PlacedTile[] =>
  Array.from({ length: count }, (_, at) => tile(at % COLUMNS, Math.floor(at / COLUMNS), 'small'));

/** Every cell of the grid is covered once at most, and every tile is inside. */
function valid(tiles: Tile[]): boolean {
  const seen = new Set<string>();
  for (const one of tiles as PlacedTile[]) {
    if (!insideGrid(SQUARE, one, one.size)) return false;
    const { cols, rows } = spanOf(one.size);
    for (let col = one.col; col < one.col + cols; col += 1) {
      for (let row = one.row; row < one.row + rows; row += 1) {
        const key = `${col},${row}`;
        if (seen.has(key)) return false;
        seen.add(key);
      }
    }
  }
  return true;
}

// The same mix every time: a seeded generator, so that a failure can be replayed.
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** A valid page: sizes tried at random places until the grid refuses them. */
function pageOf(seed: number): Tile[] {
  const next = random(seed);
  const tiles: Tile[] = [];
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const size = SIZES[Math.floor(next() * 3)]!;
    const spot = { col: Math.floor(next() * COLUMNS), row: Math.floor(next() * ROWS) };
    if (isFree(SQUARE, tiles, spot, size))
      tiles.push(tile(spot.col, spot.row, size, `light.s${seed}t${attempt}`));
  }
  return tiles;
}

describe('the footprint of a size', () => {
  it('is 1 × 1, 2 × 1, 1 × 2 and 2 × 2', () => {
    expect(spanOf('small')).toEqual({ cols: 1, rows: 1 });
    expect(spanOf('medium')).toEqual({ cols: 2, rows: 1 });
    expect(spanOf('tall')).toEqual({ cols: 1, rows: 2 });
    expect(spanOf('large')).toEqual({ cols: 2, rows: 2 });
  });

  it('fits the grid of 4 × 3 or does not', () => {
    expect(insideGrid(SQUARE, { col: 3, row: 2 }, 'small')).toBe(true);
    expect(insideGrid(SQUARE, { col: 3, row: 0 }, 'medium')).toBe(false);
    expect(insideGrid(SQUARE, { col: 2, row: 0 }, 'medium')).toBe(true);
    expect(insideGrid(SQUARE, { col: 0, row: 2 }, 'large')).toBe(false);
    expect(insideGrid(SQUARE, { col: 2, row: 1 }, 'large')).toBe(true);
    expect(insideGrid(SQUARE, { col: -1, row: 0 }, 'small')).toBe(false);
    expect(insideGrid(SQUARE, { col: 0.5, row: 0 }, 'small')).toBe(false);
  });
});

describe('the free places', () => {
  it('are all of them on an empty page: 12 small, 9 medium, 6 large', () => {
    expect(freeSpots(SQUARE, [], 'small')).toHaveLength(12);
    expect(freeSpots(SQUARE, [], 'medium')).toHaveLength(9);
    expect(freeSpots(SQUARE, [], 'large')).toHaveLength(6);
    expect(freeCells(SQUARE, [])).toBe(12);
  });

  it('are read from left to right, then top to bottom', () => {
    expect(freeSpots(SQUARE, [], 'medium').slice(0, 4)).toEqual([
      { col: 0, row: 0 },
      { col: 1, row: 0 },
      { col: 2, row: 0 },
      { col: 0, row: 1 },
    ]);
    expect(firstFree(SQUARE, [tile(0, 0, 'small')], 'small')).toEqual({ col: 1, row: 0 });
    expect(firstFree(SQUARE, [tile(0, 0, 'medium')], 'medium')).toEqual({ col: 2, row: 0 });
  });

  it('skip the places a tile covers, whatever its size', () => {
    const tiles = [tile(0, 0, 'large'), tile(2, 0, 'medium')];

    expect(tileAt(tiles, { col: 1, row: 1 })).toBe(tiles[0]);
    expect(tileAt(tiles, { col: 3, row: 0 })).toBe(tiles[1]);
    expect(tileAt(tiles, { col: 2, row: 1 })).toBeUndefined();
    expect(freeCells(SQUARE, tiles)).toBe(12 - 4 - 2);
    expect(firstFree(SQUARE, tiles, 'large')).toEqual({ col: 2, row: 1 });
    expect(firstFree(SQUARE, tiles, 'medium')).toEqual({ col: 2, row: 1 });
  });

  it('are none for a size that has no room left, and then there is no first one', () => {
    const tiles = [
      tile(0, 0, 'medium'),
      tile(2, 0, 'medium'),
      tile(0, 1, 'medium'),
      tile(2, 2, 'medium'),
    ];

    expect(firstFree(SQUARE, tiles, 'large')).toBeUndefined();
    expect(freeSpots(SQUARE, tiles, 'large')).toEqual([]);
    expect(firstFree(SQUARE, tiles, 'small')).toEqual({ col: 2, row: 1 });
  });

  it('leave out the tile being moved: its own place counts as free for it', () => {
    const tiles = [tile(1, 1, 'medium')];

    expect(isFree(SQUARE, tiles, { col: 1, row: 1 }, 'medium')).toBe(false);
    expect(isFree(SQUARE, tiles, { col: 1, row: 1 }, 'medium', 0)).toBe(true);
    expect(isFree(SQUARE, tiles, { col: 2, row: 1 }, 'medium', 0)).toBe(true);
  });
});

describe('moving a tile on its page (FR-027, mockup ED-6)', () => {
  it('puts it on a free place', () => {
    const tiles = [tile(0, 0, 'small', 'light.a'), tile(1, 0, 'small', 'light.b')];

    const move = moveTile(SQUARE, tiles, 0, { col: 3, row: 2 });

    expect(move.kind).toBe('place');
    if (move.kind !== 'place') return;
    expect(move.tiles[0]).toMatchObject({ entity_id: 'light.a', col: 3, row: 2, size: 'small' });
    expect(move.tiles[1]).toBe(tiles[1]);
    expect(tiles[0]).toMatchObject({ col: 0, row: 0 });
  });

  it('puts a medium and a large tile on a free place of their size, keeping everything else', () => {
    const tiles = [
      { ...tile(0, 0, 'large', 'light.a'), name: 'Plafonnier', icon: 'light-pendant' },
      tile(2, 0, 'small', 'light.b'),
    ];

    const move = moveTile(SQUARE, tiles, 0, { col: 2, row: 1 });

    expect(move.kind).toBe('place');
    if (move.kind !== 'place') return;
    expect(move.tiles[0]).toEqual({ ...tiles[0], col: 2, row: 1 });
  });

  it('lets a tile slide over its own old place', () => {
    const tiles = [tile(0, 0, 'medium')];

    const move = moveTile(SQUARE, tiles, 0, { col: 1, row: 0 });

    expect(move.kind).toBe('place');
    if (move.kind !== 'place') return;
    expect(move.tiles[0]).toMatchObject({ col: 1, row: 0 });
  });

  it('does nothing when it is dropped where it is', () => {
    expect(moveTile(SQUARE, [tile(1, 1, 'medium')], 0, { col: 1, row: 1 })).toEqual({
      kind: 'same',
    });
  });

  it.each(SIZES)('exchanges two tiles of the same size, %s', (size) => {
    const one = tile(0, 0, size, 'light.a');
    const two = tile(2, 1, size, 'light.b');
    const third = tile(2, 2, 'small', 'light.c');
    const tiles = size === 'large' ? [one, { ...two, col: 2, row: 0 }] : [one, two, third];

    const move = moveTile(SQUARE, tiles, 0, { col: tiles[1]!.col, row: tiles[1]!.row });

    expect(move.kind).toBe('swap');
    if (move.kind !== 'swap') return;
    expect(move.with).toBe(1);
    expect(move.tiles[0]).toMatchObject({
      entity_id: 'light.a',
      col: tiles[1]!.col,
      row: tiles[1]!.row,
    });
    expect(move.tiles[1]).toMatchObject({ entity_id: 'light.b', col: 0, row: 0 });
    expect(valid(move.tiles)).toBe(true);
  });

  it('exchanges with the one tile of the same size that the dropped tile partly covers', () => {
    const tiles = [tile(0, 0, 'medium', 'light.a'), tile(2, 2, 'medium', 'light.b')];

    const move = moveTile(SQUARE, tiles, 0, { col: 1, row: 2 });

    expect(move.kind).toBe('swap');
    if (move.kind !== 'swap') return;
    expect(move.tiles[0]).toMatchObject({ col: 2, row: 2 });
    expect(move.tiles[1]).toMatchObject({ col: 0, row: 0 });
  });

  it('refuses a tile of another size, and says which', () => {
    const tiles = [tile(0, 0, 'small'), tile(1, 0, 'medium')];

    expect(moveTile(SQUARE, tiles, 0, { col: 1, row: 0 })).toEqual({
      kind: 'refused',
      reason: 'other_size',
      with: 1,
    });
    expect(moveTile(SQUARE, tiles, 1, { col: 0, row: 0 })).toEqual({
      kind: 'refused',
      reason: 'other_size',
      with: 0,
    });
  });

  it('refuses a place that straddles several tiles', () => {
    const tiles = [
      tile(0, 0, 'medium'),
      tile(0, 1, 'small'),
      tile(1, 1, 'small'),
      tile(3, 2, 'small'),
    ];

    expect(moveTile(SQUARE, tiles, 0, { col: 0, row: 1 })).toEqual({
      kind: 'refused',
      reason: 'straddle',
    });
    // A small tile over one small tile is an exchange, not a refusal.
    expect(moveTile(SQUARE, tiles, 3, { col: 0, row: 1 })).toMatchObject({ kind: 'swap', with: 1 });
  });

  it('refuses a place outside the grid', () => {
    const tiles = [tile(0, 0, 'medium')];

    expect(moveTile(SQUARE, tiles, 0, { col: 3, row: 0 })).toEqual({
      kind: 'refused',
      reason: 'outside',
    });
    expect(moveTile(SQUARE, tiles, 0, { col: 0, row: 3 })).toEqual({
      kind: 'refused',
      reason: 'outside',
    });
    expect(moveTile(SQUARE, tiles, 0, { col: -1, row: 0 })).toEqual({
      kind: 'refused',
      reason: 'outside',
    });
  });

  it('never moves a tile that was not asked for, when it refuses', () => {
    const tiles = [tile(0, 0, 'small'), tile(1, 0, 'medium'), tile(0, 1, 'large')];
    const before = JSON.stringify(tiles);

    expect(moveTile(SQUARE, tiles, 0, { col: 1, row: 0 }).kind).toBe('refused');
    expect(JSON.stringify(tiles)).toBe(before);
  });

  it.each(Array.from({ length: 60 }, (_, seed) => seed + 1))(
    'keeps the page whole whatever the drop, on a page mixed at random (%i)',
    (seed) => {
      const tiles = pageOf(seed);
      expect(valid(tiles)).toBe(true);
      for (let index = 0; index < tiles.length; index += 1) {
        for (let col = -1; col <= COLUMNS; col += 1) {
          for (let row = -1; row <= ROWS; row += 1) {
            const move = moveTile(SQUARE, tiles, index, { col, row });
            if (move.kind === 'place' || move.kind === 'swap') {
              expect(move.tiles, `${index} → ${col},${row}`).toHaveLength(tiles.length);
              expect(valid(move.tiles), `${index} → ${col},${row}`).toBe(true);
              // The sizes and the devices stay what they were.
              expect(move.tiles.map((one) => [one.entity_id, one.size])).toEqual(
                tiles.map((one) => [one.entity_id, one.size]),
              );
            }
          }
        }
      }
    },
  );
});

describe('moving a tile to another page (FR-027, fourth case)', () => {
  it('puts it on the first free place of its size, and takes it off the first page', () => {
    const from = [tile(0, 0, 'medium', 'light.a'), tile(2, 0, 'small', 'light.b')];
    const to = [tile(0, 0, 'medium', 'light.c')];

    const move = moveToPage(SQUARE, from, 0, to);

    expect(move.kind).toBe('page');
    if (move.kind !== 'page') return;
    expect(move.spot).toEqual({ col: 2, row: 0 });
    expect(move.from.map((one) => one.entity_id)).toEqual(['light.b']);
    expect(move.to.map((one) => [one.entity_id, one.col, one.row, one.size])).toEqual([
      ['light.c', 0, 0, 'medium'],
      ['light.a', 2, 0, 'medium'],
    ]);
    expect(from).toHaveLength(2);
    expect(to).toHaveLength(1);
  });

  it('is refused when there is no room for its size, and keeps its size otherwise', () => {
    // Two single places are left, apart from each other: room for a small tile only.
    const to = [
      tile(0, 0, 'medium'),
      tile(2, 0, 'medium'),
      tile(0, 1, 'medium'),
      tile(2, 1, 'small'),
      tile(3, 1, 'small'),
      tile(0, 2, 'small'),
      tile(2, 2, 'small'),
    ];

    expect(moveToPage(SQUARE, [tile(0, 0, 'large')], 0, to)).toEqual({
      kind: 'refused',
      reason: 'full',
    });
    expect(moveToPage(SQUARE, [tile(0, 0, 'medium')], 0, to)).toEqual({
      kind: 'refused',
      reason: 'full',
    });
    const small = moveToPage(SQUARE, [tile(0, 0, 'small')], 0, to);
    expect(small).toMatchObject({ kind: 'page', spot: { col: 1, row: 2 } });
  });
});

describe('the sizes of a tile (FR-026)', () => {
  const one: Tile = tile(0, 0, 'small');

  it('offers the sizes the domain has, the current one included', () => {
    expect(sizeOptions(SQUARE, [one], 0, ['small', 'medium'])).toEqual([
      { size: 'small', fits: true },
      { size: 'medium', fits: true },
    ]);
  });

  it('greys a size whose neighbouring places are not free, and says which tile is in the way', () => {
    const tiles = [one, tile(1, 0, 'small', 'light.b')];

    expect(sizeOptions(SQUARE, tiles, 0, SIZES)).toEqual([
      { size: 'small', fits: true },
      { size: 'medium', fits: false, blocked: 'occupied', by: 1 },
      { size: 'large', fits: false, blocked: 'occupied', by: 1 },
    ]);
  });

  it('greys a tall tile that has no place below, on the last row or under another', () => {
    const under = [tile(0, 0, 'small'), tile(0, 1, 'small', 'light.b')];

    expect(sizeOptions(SQUARE, under, 0, ['small', 'tall'])[1]).toEqual({
      size: 'tall',
      fits: false,
      blocked: 'occupied',
      by: 1,
    });
    expect(sizeOptions(SQUARE, [tile(1, 2, 'small')], 0, ['tall'])[0]).toEqual({
      size: 'tall',
      fits: false,
      blocked: 'edge',
    });
  });

  it('greys a size that would leave the grid', () => {
    const tiles = [tile(3, 2, 'small')];

    expect(sizeOptions(SQUARE, tiles, 0, SIZES)).toEqual([
      { size: 'small', fits: true },
      { size: 'medium', fits: false, blocked: 'edge' },
      { size: 'large', fits: false, blocked: 'edge' },
    ]);
  });

  it('keeps the places the tile has now when it grows, and never moves anything', () => {
    const tiles = [tile(0, 0, 'medium'), tile(0, 1, 'small')];

    const bigger = resizeTile(SQUARE, tiles, 0, 'large');

    expect(bigger).toBeUndefined();
    const smaller = resizeTile(SQUARE, tiles, 0, 'small');
    expect(smaller?.[0]).toMatchObject({ col: 0, row: 0, size: 'small' });
    expect(smaller?.[1]).toBe(tiles[1]);
    expect(resizeTile(SQUARE, [tile(0, 0, 'small')], 0, 'large')?.[0]).toMatchObject({
      size: 'large',
    });
  });

  it('may use the place the tile covers itself when it grows', () => {
    expect(resizeTile(SQUARE, [tile(0, 0, 'medium')], 0, 'large')?.[0]).toMatchObject({
      size: 'large',
    });
  });

  it('is the sizes of the table of the domains, for the 33 of them, and no others (SC-007)', () => {
    for (const [domain, entry] of Object.entries(DOMAINS)) {
      const one: Tile = { col: 0, row: 0, size: 'small', kind: 'entity', entity_id: `${domain}.x` };
      // Nothing is known of the device: every shape of its domain.
      expect(allowedSizes(one), domain).toEqual(entry.sizes);
      const options = sizeOptions(SQUARE, [one], 0, allowedSizes(one));
      expect(
        options.map((option) => option.size),
        domain,
      ).toEqual(entry.sizes);
      // Every size of the domain stands at every place that has the room, and nowhere else.
      for (const size of entry.sizes) {
        for (const spot of freeSpots(SQUARE, [], size)) {
          expect(valid([{ ...one, ...spot, size }]), `${domain} ${size}`).toBe(true);
        }
      }
      for (const size of SIZES.filter((other) => !entry.sizes.includes(other))) {
        expect(allowedSizes(one)).not.toContain(size);
      }
    }
  });

  it('leaves out the gauges of a device that has none, and keeps the shape the tile has', () => {
    const hass = {
      states: {
        'light.a': {
          entity_id: 'light.a',
          state: 'on',
          attributes: { supported_color_modes: ['onoff'] },
        },
      },
    };
    const one: Tile = { col: 0, row: 0, size: 'small', kind: 'entity', entity_id: 'light.a' };

    expect(allowedSizes(one, hass)).toEqual(['small', 'medium']);
    expect(shapesOf(one, hass)).toEqual(['small', 'medium']);
    expect(shapesOf({ ...one, size: 'large' }, hass)).toEqual(['small', 'medium', 'large']);
  });

  it('gives « Tout éteindre » its small size and a room its two', () => {
    expect(allowedSizes({ col: 0, row: 0, size: 'small', kind: 'lights_off' })).toEqual(['small']);
    expect(
      allowedSizes({ col: 0, row: 0, size: 'small', kind: 'screen', screen_id: 'salon' }),
    ).toEqual(['small', 'medium']);
  });

  it('keeps the size it has for a domain the table does not know', () => {
    expect(
      allowedSizes({ col: 0, row: 0, size: 'medium', kind: 'entity', entity_id: 'sun.sun' }),
    ).toEqual(['medium']);
  });
});

describe('pulling a side of a tile (specs/006-home-screens, FR-040)', () => {
  const ALL: Size[] = ['small', 'medium', 'tall', 'large'];
  const one = tile(1, 1, 'small', 'light.a');

  it('grows from the side that is pulled, the other one staying where it is', () => {
    expect(pullSide(SQUARE, [one], 0, 'right', 1, ALL)).toMatchObject({
      kind: 'resize',
      size: 'medium',
      spot: { col: 1, row: 1 },
    });
    expect(pullSide(SQUARE, [one], 0, 'left', 1, ALL)).toMatchObject({
      size: 'medium',
      spot: { col: 0, row: 1 },
    });
    expect(pullSide(SQUARE, [one], 0, 'bottom', 1, ALL)).toMatchObject({
      size: 'tall',
      spot: { col: 1, row: 1 },
    });
    expect(pullSide(SQUARE, [one], 0, 'top', 1, ALL)).toMatchObject({
      size: 'tall',
      spot: { col: 1, row: 0 },
    });
  });

  it('shrinks from the side that is pushed in, and never past one or two cells', () => {
    const big = tile(0, 0, 'large', 'light.big');

    expect(pullSide(SQUARE, [big], 0, 'left', -1, ALL)).toMatchObject({
      size: 'tall',
      spot: { col: 1, row: 0 },
    });
    expect(pullSide(SQUARE, [big], 0, 'top', -3, ALL)).toMatchObject({
      size: 'medium',
      spot: { col: 0, row: 1 },
    });
    expect(pullSide(SQUARE, [big], 0, 'right', 3, ALL)).toEqual({ kind: 'same' });
  });

  it('moves nothing when the place is taken, and says by which tile', () => {
    const tiles = [one, tile(2, 1, 'small', 'light.b')];

    expect(pullSide(SQUARE, tiles, 0, 'right', 1, ALL)).toEqual({
      kind: 'refused',
      reason: 'occupied',
      by: 1,
    });
  });

  it('moves nothing past the edge, nor to a shape that does not serve the device', () => {
    expect(pullSide(SQUARE, [tile(3, 0, 'small')], 0, 'right', 1, ALL)).toEqual({
      kind: 'refused',
      reason: 'edge',
    });
    expect(pullSide(SQUARE, [one], 0, 'bottom', 1, ['small', 'medium'])).toEqual({
      kind: 'refused',
      reason: 'shape',
    });
  });

  it('gives the page with the tile in its new shape, the others left as they are', () => {
    const tiles = [one, tile(3, 0, 'small', 'light.b')];

    const pulled = pullSide(SQUARE, tiles, 0, 'left', 1, ALL);

    expect(pulled.kind === 'resize' && pulled.tiles).toEqual([
      { ...one, col: 0, size: 'medium' },
      tiles[1],
    ]);
    expect(tiles[0]).toBe(one);
  });
});

describe('where a device is added (FR-028, FR-030, mockup ED-7)', () => {
  const full = (): Tile[] => smalls(12);

  it('goes to the first free place of the size that was proposed', () => {
    const plan = planAdd(SQUARE, [[tile(0, 0, 'medium')]], 0, SIZES, 'medium');

    expect(plan).toEqual({ kind: 'direct', page: 0, size: 'medium', spot: { col: 2, row: 0 } });
  });

  it('goes to the page that is open, not to the first page', () => {
    const plan = planAdd(SQUARE, [[tile(0, 0, 'medium')], []], 1, SIZES, 'large');

    expect(plan).toEqual({ kind: 'direct', page: 1, size: 'large', spot: { col: 0, row: 0 } });
  });

  it('asks when the page has no place at all, and offers another page, a smaller tile, a new page', () => {
    const first = [
      tile(0, 0, 'large', 'light.big'),
      tile(2, 0, 'small'),
      tile(3, 0, 'small'),
      tile(2, 1, 'small'),
      tile(3, 1, 'small'),
      ...[0, 1, 2, 3].map((col) => tile(col, 2, 'small', `light.r${col}`)),
    ];
    expect(freeCells(SQUARE, first)).toBe(0);
    const second = smalls(11);

    const plan = planAdd(SQUARE, [first, second], 0, SIZES, 'medium');

    expect(plan.kind).toBe('ask');
    if (plan.kind !== 'ask') return;
    expect(plan.free).toBe(0);
    const kinds = plan.options.map((option) => option.kind);
    expect(kinds).toEqual(['page', 'shrink', 'new_page']);
    const [page, shrink, fresh] = plan.options as [
      Extract<AddOption, { kind: 'page' }>,
      Extract<AddOption, { kind: 'shrink' }>,
      Extract<AddOption, { kind: 'new_page' }>,
    ];
    // One place is left on the second page: the device goes in small.
    expect(page).toMatchObject({ page: 1, size: 'small', free: 1 });
    // The large tile gives two places up: a medium device fits where it was.
    expect(shrink).toMatchObject({
      tile: 0,
      from: 'large',
      to: 'medium',
      size: 'medium',
      freed: 2,
    });
    expect(fresh).toEqual({ kind: 'new_page', size: 'medium' });
  });

  it('keeps the size when another page has the room for it', () => {
    const plan = planAdd(SQUARE, [full(), []], 0, SIZES, 'medium');

    expect(plan.kind).toBe('ask');
    if (plan.kind !== 'ask') return;
    expect(plan.options[0]).toMatchObject({ kind: 'page', page: 1, size: 'medium' });
  });

  it('offers no new page when the screen has five', () => {
    const plan = planAdd(SQUARE, [full(), full(), full(), full(), full()], 0, SIZES, 'small');

    expect(plan.kind).toBe('ask');
    if (plan.kind !== 'ask') return;
    expect(plan.options.map((option) => option.kind)).not.toContain('new_page');
    expect(plan.options.map((option) => option.kind)).not.toContain('page');
  });

  it('offers nothing to shrink when every tile is as small as it can be', () => {
    const plan = planAdd(SQUARE, [full()], 0, ['small'], 'small');

    expect(plan.kind).toBe('ask');
    if (plan.kind !== 'ask') return;
    expect(plan.options.map((option) => option.kind)).toEqual(['new_page']);
  });

  it('shrinks the large tile before a medium one, and a tile that can be smaller only', () => {
    const page = [
      tile(0, 0, 'medium', 'light.m'),
      tile(2, 0, 'medium', 'light.n'),
      tile(0, 1, 'medium', 'light.o'),
      tile(2, 1, 'medium', 'light.p'),
      tile(0, 2, 'medium', 'light.q'),
      tile(2, 2, 'medium', 'light.r'),
    ];

    const plan = planAdd(SQUARE, [page], 0, SIZES, 'small');

    expect(plan.kind).toBe('ask');
    if (plan.kind !== 'ask') return;
    expect(plan.options[0]).toMatchObject({ kind: 'shrink', tile: 0, from: 'medium', to: 'small' });
  });

  it('turns a large tile into a wide one before a tall one', () => {
    const beside = [
      [2, 0],
      [3, 0],
      [2, 1],
      [3, 1],
      [0, 2],
      [1, 2],
      [2, 2],
      [3, 2],
    ].map(([col, row]) => tile(col!, row!, 'small'));
    const page = [tile(0, 0, 'large', 'light.big'), ...beside];
    expect(freeCells(SQUARE, page)).toBe(0);

    const plan = planAdd(SQUARE, [page], 0, SIZES, 'small');

    expect(plan.kind).toBe('ask');
    if (plan.kind !== 'ask') return;
    expect(plan.options[0]).toMatchObject({ kind: 'shrink', from: 'large', to: 'medium' });
  });

  it('does not shrink what the domain keeps in one size', () => {
    const page = [
      { col: 0, row: 0, size: 'small' as const, kind: 'lights_off' as const },
      ...smalls(12).slice(1),
    ];

    const plan = planAdd(SQUARE, [page], 0, SIZES, 'small');

    expect(plan.kind).toBe('ask');
    if (plan.kind !== 'ask') return;
    expect(plan.options.map((option) => option.kind)).toEqual(['new_page']);
  });

  it('puts a device in the biggest size of its domain that fits, up to the one proposed', () => {
    const tiles = [tile(0, 0, 'medium'), tile(0, 1, 'medium'), tile(0, 2, 'medium')];

    expect(largestFit(SQUARE, tiles, ['small', 'medium'], 'medium')).toEqual({
      size: 'medium',
      spot: { col: 2, row: 0 },
    });
    expect(largestFit(SQUARE, smalls(11), ['small', 'medium', 'large'], 'large')).toEqual({
      size: 'small',
      spot: { col: 3, row: 2 },
    });
    expect(largestFit(SQUARE, smalls(12), ['small'], 'small')).toBeUndefined();
    // A size above the proposed one is never taken.
    expect(largestFit(SQUARE, [], ['small', 'medium', 'large'], 'small')?.size).toBe('small');
  });
});

describe('the spots, as a type', () => {
  it('are plain objects, so that they compare', () => {
    const spot: Spot = { col: 1, row: 2 };

    expect(spot).toEqual({ col: 1, row: 2 });
  });
});
