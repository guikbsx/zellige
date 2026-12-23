import { describe, expect, it } from 'vitest';

import { placesOf } from '../src/formats';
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
  it('are none, one or several, and 0.3.0 had one', () => {
    expect(roomsOf(screen('a'))).toEqual([]);
    expect(roomsOf(screen('a', 'salon', 'cuisine'))).toEqual(['salon', 'cuisine']);
    expect(roomsOf({ area_id: 'salon' })).toEqual(['salon']);
    expect(roomsOf({ area_id: null })).toEqual([]);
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
    expect(pages.map((page) => page.tiles.length)).toEqual([12, 12, 12, 1, 1]);
    expect(left).toHaveLength(24);
    const many = pagesFor(
      Array.from({ length: 7 }, (_, at) => room(`r${at}`, 1)),
      'square',
    );
    expect(ids(many.pages)).toHaveLength(5);
    expect(ids(many.pages)[4]).toEqual(['light.r4_0', 'light.r5_0', 'light.r6_0']);
    expect(many.left).toEqual([]);
  });

  it('is one empty page when there is nothing', () => {
    expect(pagesFor([], 'square')).toEqual({ pages: [{ tiles: [] }], left: [] });
  });
});
