// @vitest-environment happy-dom
// The page « Maison » of each format (specs/004-screen-formats, T024; FR-007): a screen shows
// the one of its format, which follows the square one until it is written; writing it leaves the
// square one alone, and the weather alone writes no format.
import './setup';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Format, HomePage, Screen, SharedHome, Tile } from '@zellige/shared/layout';

import { homeViewOf, sharedBy } from '../src/screen/home/home';
import { home, houseOf, list, openHome, rowNames, settings } from './home-fixtures';
import { screenOf } from './fake-zellige';
import {
  cleanScreenTests,
  click,
  inside,
  resetScreenTests,
  server,
  settle,
  tile,
  words,
} from './screen-fixtures';

const room = (id: string, col: number, row: number): Tile => ({
  col,
  row,
  size: 'medium',
  kind: 'screen',
  screen_id: id,
});

const SQUARE = home([room('cuisine', 0, 0)]);

/** The server answers `zellige/home/save` as the integration does, format by format. */
function acceptFormatSaves() {
  const before = server.callWS.getMockImplementation()!;
  server.callWS.mockImplementation(async (message: Record<string, unknown>) => {
    if (message.type !== 'zellige/home/save') return before(message);
    server.writes.push(message);
    const stored = server.layout.home;
    if (stored.rev !== message.base_rev) throw { code: 'conflict' };
    const sent = message.home as HomePage;
    const format = (message.format ?? 'square') as Format;
    const rev = stored.rev! + 1;
    const next: SharedHome = { ...stored, weather: sent.weather, rev };
    if (format === 'square') next.tiles = sent.tiles;
    else next.formats = { ...stored.formats, [format]: { tiles: sent.tiles } };
    server.setLayout({ ...server.layout, home: next });
    return { rev };
  });
  return () => server.callWS.mockImplementation(before);
}

let restore = () => {};

beforeEach(() => {
  resetScreenTests();
  restore = acceptFormatSaves();
});

afterEach(() => {
  restore();
  cleanScreenTests();
});

const writes = () => server.writes.filter((write) => write.type === 'zellige/home/save');

const portraitHouse = (extra: Partial<SharedHome> = {}, others: Partial<Screen>[] = []) => {
  const layout = houseOf(SQUARE, { format: 'portrait' }, ...others);
  return { ...layout, home: { ...layout.home, ...extra } };
};

const add = async (panel: Awaited<ReturnType<typeof openHome>>, name: string) => {
  const row = Array.from(list(panel).querySelectorAll('li')).find(
    (one) => one.querySelector('.name')!.textContent!.trim() === name,
  )!;
  await click(panel, inside(row, '.plus'));
};

describe('the page Maison of a portrait screen', () => {
  it('shows the square page until its own is written, and says so', async () => {
    const panel = await openHome(portraitHouse());

    expect(rowNames(panel, 'On this page')).toEqual(['Cuisine']);
    expect(words(inside(settings(panel), '.per-format'))).toContain('follows the square Home page');
  });

  it('writes its own page, and leaves the square one as it was', async () => {
    const panel = await openHome(portraitHouse());

    await add(panel, 'Chambre');

    expect(writes()).toHaveLength(1);
    expect(writes()[0]).toMatchObject({ format: 'portrait' });
    expect(server.layout.home.tiles).toEqual(SQUARE.tiles);
    expect(server.layout.home.formats!.portrait!.tiles).toHaveLength(2);
    expect(rowNames(panel, 'On this page')).toEqual(['Cuisine', 'Chambre']);
    expect(words(inside(settings(panel), '.per-format'))).toContain('apart');
  });

  it('places a room below the third row of its grid', async () => {
    const full = Array.from({ length: 6 }, (_, at) =>
      tile(`scene.s${at}`, (at % 2) * 2, Math.floor(at / 2), 'medium'),
    );
    const panel = await openHome(portraitHouse({ formats: { portrait: { tiles: full } } }));

    await add(panel, 'Cuisine');

    expect(server.layout.home.formats!.portrait!.tiles.at(-1)).toMatchObject({ col: 0, row: 3 });
  });

  it('keeps following the square page when only the weather is chosen', async () => {
    const panel = await openHome(portraitHouse());
    const select = settings(panel).querySelector('select')!;

    select.value = 'weather.cabin';
    select.dispatchEvent(new Event('change'));
    await settle(panel);

    expect(writes()).toHaveLength(1);
    expect(writes()[0]).not.toHaveProperty('format');
    expect(server.layout.home.weather).toBe('weather.cabin');
    expect(server.layout.home.formats).toBeUndefined();
  });

  it('copies its own format when the screen takes a page of its own', async () => {
    const own = [tile('scene.s0', 0, 4, 'small')];
    const panel = await openHome(portraitHouse({ formats: { portrait: { tiles: own } } }));

    await click(panel, inside(settings(panel), '.mode button:nth-child(2)'));

    const saved = server.writes.find((write) => write.type === 'zellige/screens/save');
    expect((saved!.screen as Screen).home!.tiles).toEqual(own);
  });
});

describe('who shows the shared page that is changed', () => {
  const screens = [
    screenOf('a', 'A'),
    screenOf('b', 'B', { format: 'portrait' }),
    screenOf('c', 'C', { format: 'landscape' }),
    screenOf('d', 'D', { format: 'portrait' }),
  ];
  const names = (own: number, shared?: SharedHome) =>
    sharedBy(screens, screens[own]!, shared).map((one) => one.name);

  it('is those of the format, and from the square page those that still follow it', () => {
    expect(names(1)).toEqual(['B', 'D']);
    expect(names(0)).toEqual(['A', 'B', 'C', 'D']);
    expect(names(0, { weather: null, tiles: [], formats: { portrait: { tiles: [] } } })).toEqual([
      'A',
      'C',
    ]);
  });

  it('gives the same page for the same shared page, so that nothing is drawn again', () => {
    const shared: SharedHome = { weather: null, tiles: [] };

    expect(homeViewOf(shared, 'portrait')).toBe(homeViewOf(shared, 'portrait'));
    expect(homeViewOf(shared, 'square')).toBe(shared);
  });
});
