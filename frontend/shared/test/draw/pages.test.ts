// The pages a panel turns through: those of the screen it shows, then the page « Maison » that
// is the screen's own, or the shared one (contracts/wall.md, 1).
import { describe, expect, it } from 'vitest';

import { keyOf, pagesOf } from '../../src/draw/pages';
import type { HomePage, Layout, Screen, Tile } from '../../src/layout';

const place = (col: number, row: number, kind: Tile['kind'], extra: Partial<Tile> = {}): Tile => ({
  col,
  row,
  size: kind === 'screen' ? 'medium' : 'small',
  kind,
  ...extra,
});

const room = (id: string, col: number, row = 0) => place(col, row, 'screen', { screen_id: id });

const screen = (id: string, extra: Partial<Screen> = {}): Screen => ({
  id,
  name: id,
  area_id: id,
  mode: 'auto',
  sleep_after: 60,
  header: { temperature: null, humidity: null, third: null },
  pages: [{ tiles: [place(0, 0, 'lights_off')] }, { tiles: [place(1, 0, 'lights_off')] }],
  ...extra,
});

const LIVING = screen('living');
const KITCHEN = screen('kitchen');

const SHARED: HomePage = {
  weather: 'weather.house',
  tiles: [room('living', 0), room('kitchen', 2), place(0, 1, 'lights_off')],
};

const layout = (home: HomePage = SHARED, screens: Screen[] = [LIVING, KITCHEN]): Layout => ({
  screens,
  home,
  settings: { color: '#FFE14D', icons: 'zellige' },
});

const homeOf = (pages: ReturnType<typeof pagesOf>) => pages.find((page) => page.kind === 'home');

describe('the pages of a panel', () => {
  it('are the pages of its screen, then the page « Maison »', () => {
    const pages = pagesOf(layout(), LIVING, LIVING);

    expect(pages.map((page) => [page.key, page.kind])).toEqual([
      ['living:0', 'screen'],
      ['living:1', 'screen'],
      ['home', 'home'],
    ]);
  });

  it('keep each tile at its place, under a key that tells the page and the place', () => {
    const [first] = pagesOf(layout(), LIVING, LIVING);

    expect(keyOf(first!, first!.tiles[0]!)).toBe('living:0 0 0 small lights_off');
  });

  it('end with the shared page when the screen has no page of its own', () => {
    const shared = homeOf(pagesOf(layout(), LIVING, LIVING))!;

    expect(shared.tiles.map((tile) => tile.screen_id ?? tile.kind)).toEqual([
      'kitchen',
      'lights_off',
    ]);
  });

  it('end with the shared page too when `home` is null, as a document of 1.2 says it', () => {
    const own = { ...LIVING, home: null };

    expect(homeOf(pagesOf(layout(), own, own))!.tiles).toHaveLength(2);
  });
});

describe('the page « Maison » of a screen that has one of its own', () => {
  const OWN: HomePage = {
    weather: 'weather.garden',
    tiles: [
      room('kitchen', 0),
      place(2, 0, 'lights_off'),
      place(3, 0, 'lights_off', { name: 'x' }),
    ],
  };
  const living = () => screen('living', { home: OWN });

  it('is shown in place of the shared one, with its tiles', () => {
    const own = living();

    const page = homeOf(pagesOf(layout(), own, own))!;

    expect(page.tiles).toEqual(OWN.tiles);
    expect(page.key).toBe('home');
  });

  it('brings its own weather for the header', () => {
    const own = living();

    expect(homeOf(pagesOf(layout(), own, own))!.weather).toBe('weather.garden');
  });

  it('may have no weather, and the header then looks for the first the house has', () => {
    const own = screen('living', { home: { ...OWN, weather: null } });

    expect(homeOf(pagesOf(layout(), own, own))!.weather).toBeNull();
  });

  it('brings the weather of the shared page when it falls back on it', () => {
    expect(homeOf(pagesOf(layout(), LIVING, LIVING))!.weather).toBe('weather.house');
  });

  it('has no weather on the pages of the screen', () => {
    const own = living();

    expect(
      pagesOf(layout(), own, own)
        .filter((page) => page.kind === 'screen')
        .every((page) => page.weather === undefined),
    ).toBe(true);
  });

  it('hides the room of the screen, as the shared page does', () => {
    const own = screen('living', {
      home: { weather: null, tiles: [room('living', 0), room('kitchen', 2)] },
    });

    const page = homeOf(pagesOf(layout(), own, own))!;

    expect(page.tiles.map((tile) => tile.screen_id)).toEqual(['kitchen']);
  });

  it('hides the room of the screen on the shared page whichever screen has the page', () => {
    const shared = homeOf(pagesOf(layout(), KITCHEN, KITCHEN))!;

    expect(shared.tiles.map((tile) => tile.screen_id ?? tile.kind)).toEqual([
      'living',
      'lights_off',
    ]);
  });

  it('is not there when nothing is on it but the room of the screen', () => {
    const own = screen('living', {
      home: { weather: 'weather.garden', tiles: [room('living', 0)] },
    });

    expect(homeOf(pagesOf(layout(), own, own))).toBeUndefined();
  });

  it('is not there when it is empty, even if the shared page has tiles', () => {
    const own = screen('living', { home: { weather: null, tiles: [] } });

    expect(pagesOf(layout(), own, own).map((page) => page.kind)).toEqual(['screen', 'screen']);
  });

  it('leaves the shared page to the other screens', () => {
    expect(homeOf(pagesOf(layout(), KITCHEN, KITCHEN))!.weather).toBe('weather.house');
  });
});

describe('a room that is visited', () => {
  it('has its pages and no page « Maison », whichever the panel has', () => {
    const own = screen('living', { home: { weather: null, tiles: [room('kitchen', 0)] } });

    expect(pagesOf(layout(), own, KITCHEN).map((page) => page.key)).toEqual([
      'kitchen:0',
      'kitchen:1',
    ]);
  });
});

describe('the tile of a screen that is not in the document', () => {
  it('stays on the page, and the wall says that the room is not found', () => {
    const lost = layout({ weather: null, tiles: [room('attic', 0), room('kitchen', 2)] });

    const page = homeOf(pagesOf(lost, LIVING, LIVING))!;

    // The server takes such a tile away when it deletes a screen; a document written by
    // hand may keep one, and the wall has always drawn it as « Room not found ».
    expect(page.tiles.map((tile) => tile.screen_id)).toEqual(['attic', 'kitchen']);
  });
});
