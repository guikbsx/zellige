import { describe, expect, it } from 'vitest';

import { GRIDS, placesOf } from '../src/formats';
import { pagesFor, screenOfRoom } from '../src/home';
import { roomsOf, type Screen } from '../src/layout';
import { scopeOfRooms } from '../src/draw/rooms';

const screen = (id: string, ...area_ids: string[]) => ({ id, area_ids }) as Screen;

const room = (name: string, count: number, size: 'small' | 'medium' = 'small') => ({
  devices: Array.from({ length: count }, (_, at) => ({ entity_id: `light.${name}_${at}`, size })),
});

const ids = (pages: Array<{ tiles: Array<{ entity_id?: string }> }>) =>
  pages.map((page) => page.tiles.map((tile) => tile.entity_id));

describe('the rooms of a screen', () => {
  it('are none, one or several', () => {
    expect(roomsOf(screen('a'))).toEqual([]);
    expect(roomsOf(screen('a', 'salon', 'cuisine'))).toEqual(['salon', 'cuisine']);
    expect(roomsOf({})).toEqual([]);
  });

  it('give the scope of « Tout éteindre »', () => {
    expect(scopeOfRooms([])).toEqual({ kind: 'house' });
    expect(scopeOfRooms(['salon'])).toEqual({ kind: 'room', area: 'salon' });
    expect(scopeOfRooms(['a', 'b'])).toEqual({ kind: 'rooms', areas: ['a', 'b'] });
  });

  it('lead to the screen of that room alone, else to one that has it', () => {
    const screens = [screen('both', 'salon', 'cuisine'), screen('salon', 'salon')];
    expect(screenOfRoom(screens, 'salon')?.id).toBe('salon');
    expect(screenOfRoom(screens, 'cuisine')?.id).toBe('both');
    expect(screenOfRoom(screens, 'cave')).toBeUndefined();
  });
});

describe('the pages of the devices of rooms', () => {
  it('starts each room on a page, placed on the grid of the format', () => {
    const { pages, left } = pagesFor([room('a', 2, 'medium'), room('b', 1)], 'square');
    expect(left).toEqual([]);
    expect(pages[0]!.tiles).toEqual([
      { col: 0, row: 0, size: 'medium', kind: 'entity', entity_id: 'light.a_0' },
      { col: 2, row: 0, size: 'medium', kind: 'entity', entity_id: 'light.a_1' },
    ]);
    expect(ids(pages)[1]).toEqual(['light.b_0']);
  });

  it('gives an adaptive screen a list per room, without places', () => {
    const { pages } = pagesFor([room('a', 2), { devices: [] }, room('b', 1)], 'adaptive');
    expect(pages.map((page) => page.tiles.length)).toEqual([2, 1]);
    expect(pages[0]!.tiles[0]).toEqual({ size: 'small', kind: 'entity', entity_id: 'light.a_0' });
    const full = pagesFor([room('a', 70)], 'adaptive');
    expect(full.pages.map((page) => placesOf(page.tiles))).toEqual([60, 10]);
  });

  it('keeps five pages, one at least per room, and says what does not fit', () => {
    const { pages, left } = pagesFor([room('a', 60), room('b', 1), room('c', 1)], 'square');
    // Three pages of its own, then the places the two other rooms left free.
    expect(pages.map((page) => page.tiles.length)).toEqual([12, 12, 12, 12, 12]);
    expect(pages[3]!.tiles[1]).toMatchObject({ col: 1, row: 0, entity_id: 'light.a_36' });
    expect(left).toEqual(['light.a_58', 'light.a_59']);
  });

  it('gives the rooms past five the places left on any page', () => {
    const many = pagesFor(
      Array.from({ length: 7 }, (_, at) => room(`r${at}`, 1)),
      'square',
    );
    expect(ids(many.pages)).toEqual([
      ['light.r0_0', 'light.r5_0', 'light.r6_0'],
      ['light.r1_0'],
      ['light.r2_0'],
      ['light.r3_0'],
      ['light.r4_0'],
    ]);
    expect(many.left).toEqual([]);
  });

  // The fifth page is full, and a first room is longer than its page: nothing is left out
  // while there is a place somewhere.
  it.each(['square', 'portrait', 'landscape', 'adaptive'] as const)(
    'leaves no device out of a %s screen while a page has a place',
    (format) => {
      const rooms = [30, 1, 1, 1, 12, 5, 5].map((count, at) => room(`r${at}`, count));
      for (const some of [5, 7]) {
        const { pages, left } = pagesFor(rooms.slice(0, some), format);
        const laid = pages.flatMap((page) => page.tiles.map((tile) => tile.entity_id));

        expect(pages.length).toBeLessThanOrEqual(5);
        expect(left).toEqual([]);
        expect(new Set(laid).size).toBe(some === 5 ? 45 : 55);
      }
    },
  );

  it('never lays a tile over another one', () => {
    const rooms = [7, 1, 1, 1, 12, 9, 9].map((count, at) =>
      room(`r${at}`, count, at % 2 ? 'medium' : 'small'),
    );
    for (const format of ['square', 'portrait', 'landscape'] as const) {
      for (const { tiles } of pagesFor(rooms, format).pages) {
        const cells = tiles.flatMap(({ col, row, size }) =>
          size === 'medium' ? [`${col}/${row}`, `${col! + 1}/${row}`] : [`${col}/${row}`],
        );
        expect(new Set(cells).size).toBe(cells.length);
        for (const { col, row, size } of tiles) {
          expect(col! + (size === 'medium' ? 2 : 1)).toBeLessThanOrEqual(GRIDS[format].columns);
          expect(row!).toBeLessThan(GRIDS[format].rows);
        }
      }
    }
  });

  it('is one empty page when there is nothing', () => {
    expect(pagesFor([], 'square')).toEqual({ pages: [{ tiles: [] }], left: [] });
  });
});
