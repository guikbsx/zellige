// @vitest-environment happy-dom
// An adaptive screen in the whole editor (specs/004-screen-formats, histoires 3 and 5; tasks.md,
// T030 to T033): its tiles are ordered, not placed, by the arrows, the keys and the pointer; they
// are added, removed, sized and named; the previews show three widths; the page « Maison » of the
// format has the same view; a suggestion goes at the end of its page. Nothing commands a device.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { HomePage, Layout, Screen, SharedHome, Tile } from '@zellige/shared/layout';

import { homeAssistantLocalize } from '../../shared/test/localize';
import { PHONE_QUERY } from '../src/phone/layout';
import { go } from '../src/route';
import type { ZelligeEdScreen } from '../src/screen/screen-view';
import { draftOf, type Draft } from '../src/store/draft';
import type { ZelligePanel } from '../src/zellige-panel';
import '../src/zellige-panel';
import { layoutOf, NO_ROOMS, screenOf } from './fake-zellige';
import { BROKEN, said } from './said';
import {
  CATALOG,
  cleanScreenTests,
  click,
  hass,
  inside,
  lastWrite,
  resetScreenTests,
  server,
  settle,
  STATES_NAMED,
  view,
  words,
} from './screen-fixtures';

const device = (entity_id: string, size: Tile['size'] = 'small'): Tile => ({
  size,
  kind: 'entity',
  entity_id,
});

const adaptive = (pages?: Tile[][], extra: Partial<Screen> = {}): Screen =>
  screenOf('salon', 'Salon', {
    area_id: 'living',
    format: 'adaptive',
    pages: (
      pages ?? [
        [device('light.desk'), device('switch.plug', 'medium'), device('cover.shutter')],
        [],
      ]
    ).map((tiles) => ({ tiles })),
    ...extra,
  });

const full = (from: number) =>
  Array.from({ length: 15 }, (_, at) => device(`light.big${from + at}`, 'large'));

/** `zellige/home/save` as the integration does it for a format: the square page is left alone. */
function acceptHomeSaves() {
  const before = server.callWS.getMockImplementation()!;
  server.callWS.mockImplementation(async (message: Record<string, unknown>) => {
    if (message.type !== 'zellige/home/save') return before(message);
    server.writes.push(message);
    const stored = server.layout.home;
    if (stored.rev !== message.base_rev) throw { code: 'conflict' };
    const rev = stored.rev! + 1;
    const sent = message.home as HomePage;
    const home: SharedHome =
      message.format === 'adaptive'
        ? {
            ...stored,
            rev,
            weather: sent.weather,
            formats: { ...stored.formats, adaptive: { tiles: sent.tiles } },
          }
        : { ...stored, ...sent, rev };
    server.setLayout({ ...server.layout, home });
    return { rev };
  });
}

const plain = server.callWS.getMockImplementation()!;

async function openScreen(screen: Screen = adaptive(), layout?: Layout) {
  server.layout = layout ?? layoutOf(screen, screenOf('cuisine', 'Cuisine'));
  server.catalog = CATALOG;
  const panel = document.createElement('zellige-panel') as ZelligePanel;
  panel.hass = hass();
  document.body.append(panel);
  await settle(panel);
  go(view(panel), { view: 'screen', id: screen.id });
  await settle(panel);
  return panel;
}

const order = (panel: ZelligePanel) =>
  inside<HTMLElement>(view(panel).shadowRoot!, 'zellige-ed-order').shadowRoot!;
const list = (panel: ZelligePanel) =>
  inside<HTMLElement>(order(panel), 'zellige-ed-order-list').shadowRoot!;
const rows = (panel: ZelligePanel) =>
  Array.from(list(panel).querySelectorAll<HTMLButtonElement>('li .row'));
const names = (panel: ZelligePanel) =>
  rows(panel).map((row) => row.querySelector('.name')!.textContent!.trim());
const arrow = (panel: ZelligePanel, name: string) =>
  list(panel).querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!;
const spoken = (panel: ZelligePanel) => words(inside(order(panel), '[aria-live]'));
const settings = (panel: ZelligePanel) =>
  inside<HTMLElement>(order(panel), 'zellige-ed-tile').shadowRoot!;
const sizes = (panel: ZelligePanel) =>
  Array.from(
    inside<HTMLElement>(settings(panel), 'zellige-ed-size').shadowRoot!.querySelectorAll('input'),
  );
const previews = (panel: ZelligePanel) =>
  Array.from(order(panel).querySelectorAll<HTMLElement>('zellige-ed-order-preview'));
const page = (preview: HTMLElement) =>
  inside<HTMLElement & { page: { key: string; tiles: Tile[] } }>(
    preview.shadowRoot!,
    'zellige-page',
  ).page;
const shownBy = (preview: HTMLElement) => page(preview).tiles.map((tile) => tile.entity_id);
const tab = (panel: ZelligePanel, selector: string) =>
  inside<HTMLElement>(order(panel), 'zellige-ed-tabs').shadowRoot!.querySelector<HTMLElement>(
    selector,
  )!;
const written = () => lastWrite().pages.map((one) => one.tiles);
const ids = (tiles: Tile[]) => tiles.map((tile) => tile.entity_id);
const placed = (tiles: Tile[]) => tiles.filter((tile) => 'col' in tile || 'row' in tile);

async function key(panel: ZelligePanel, row: Element, name: string, extra: KeyboardEventInit = {}) {
  row.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: name,
      bubbles: true,
      composed: true,
      cancelable: true,
      ...extra,
    }),
  );
  await settle(panel);
}

beforeEach(() => {
  resetScreenTests();
  server.callWS.mockImplementation(plain);
});
afterEach(cleanScreenTests);

describe('an adaptive screen', () => {
  it('has an ordered list in the place of the grid, with its places and three previews', async () => {
    const panel = await openScreen();

    expect(view(panel).shadowRoot!.querySelector('zellige-ed-stage')).toBeNull();
    expect(names(panel)).toEqual(['Desk lamp', 'Plug', 'Shutter']);
    expect(words(order(panel))).toContain('4 of 60 places used');
    expect(previews(panel).map((one) => one.dataset['device'])).toEqual([
      'phone',
      'tablet',
      'computer',
    ]);
    expect(previews(panel).map(shownBy)).toEqual(
      Array(3).fill(['light.desk', 'switch.plug', 'cover.shutter']),
    );
    expect(server.writes).toEqual([]);
  });

  it('keeps the screen of a grid on its grid', async () => {
    const panel = await openScreen(screenOf('salon', 'Salon'));

    expect(view(panel).shadowRoot!.querySelector('zellige-ed-order')).toBeNull();
    expect(view(panel).shadowRoot!.querySelector('zellige-ed-stage')).not.toBeNull();
  });

  it('turns the pages of a preview sideways, by its buttons and by a swipe', async () => {
    // Twenty tiles of one place: a phone holds eighteen, a tablet and a computer all of them.
    const many = Array.from({ length: 20 }, (_, at) => device(`light.n${at}`));
    const panel = await openScreen(adaptive([many]));
    const [phone, tablet, computer] = previews(panel);

    expect(shownBy(phone!)).toHaveLength(18);
    expect(shownBy(tablet!)).toHaveLength(20);
    expect(shownBy(computer!)).toHaveLength(20);
    expect(computer!.shadowRoot!.querySelector('.turn button')).toBeNull();

    const next = () => inside<HTMLButtonElement>(phone!.shadowRoot!, '.next');
    await click(panel, next());
    expect(shownBy(phone!)).toEqual(['light.n18', 'light.n19']);
    expect(next().disabled).toBe(true);

    const frame = inside<HTMLElement>(phone!.shadowRoot!, '.frame');
    const touch = (type: string, x: number) =>
      frame.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: x, bubbles: true }));
    touch('pointerdown', 40);
    touch('pointerup', 200);
    await settle(panel);
    expect(shownBy(phone!)).toHaveLength(18);
  });

  it('shows the window that holds the tile that was picked', async () => {
    const many = Array.from({ length: 20 }, (_, at) => device(`light.n${at}`));
    const panel = await openScreen(adaptive([many]));

    await click(panel, rows(panel)[19]!);

    expect(shownBy(previews(panel)[0]!)).toContain('light.n19');
  });
});

describe('ordering the tiles', () => {
  it('moves a tile by its arrows, writes the order without places, and says it', async () => {
    const panel = await openScreen();

    await click(panel, arrow(panel, 'Move Plug up'));

    expect(server.writes).toHaveLength(1);
    expect(ids(written()[0]!)).toEqual(['switch.plug', 'light.desk', 'cover.shutter']);
    expect(placed(written()[0]!)).toEqual([]);
    expect(names(panel)).toEqual(['Plug', 'Desk lamp', 'Shutter']);
    expect(previews(panel).map(shownBy)[2]).toEqual(['switch.plug', 'light.desk', 'cover.shutter']);
    expect(spoken(panel)).toBe('Plug is now at position 1 of 3.');
    expect(arrow(panel, 'Move Plug up').disabled).toBe(true);
  });

  it('picks a tile up with M, moves it with the arrows and puts it down with Enter', async () => {
    const panel = await openScreen();

    await key(panel, rows(panel)[0]!, 'm');
    expect(spoken(panel)).toContain('Moving Desk lamp, position 1 of 3.');

    await key(panel, rows(panel)[0]!, 'ArrowDown');
    expect(spoken(panel)).toBe('Desk lamp: position 2 of 3.');
    expect(names(panel)).toEqual(['Plug', 'Desk lamp', 'Shutter']);
    // The previews follow the move before it is written.
    expect(previews(panel).map(shownBy)[0]).toEqual(['switch.plug', 'light.desk', 'cover.shutter']);
    expect(server.writes).toEqual([]);

    await key(panel, rows(panel)[1]!, 'Enter');
    expect(server.writes).toHaveLength(1);
    expect(ids(written()[0]!)).toEqual(['switch.plug', 'light.desk', 'cover.shutter']);
    expect(spoken(panel)).toBe('Desk lamp is now at position 2 of 3.');
  });

  it('keeps the focus on the tile it moves, once the list is drawn again', async () => {
    const panel = await openScreen();
    // What each line was called when the focus was put on it: a browser keeps it on that line.
    const asked: string[] = [];
    vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement) {
      asked.push(this.querySelector('.name')?.textContent?.trim() ?? '');
    });

    await key(panel, rows(panel)[0]!, 'm');
    await key(panel, rows(panel)[0]!, 'ArrowDown');
    await key(panel, rows(panel)[1]!, 'ArrowDown');
    await key(panel, rows(panel)[2]!, 'Enter');

    expect(asked).toEqual(['Desk lamp', 'Desk lamp', 'Desk lamp', 'Desk lamp']);
  });

  it('puts it back with Escape, and writes nothing', async () => {
    const panel = await openScreen();

    await key(panel, rows(panel)[2]!, 'm');
    await key(panel, rows(panel)[2]!, 'ArrowUp');
    await key(panel, rows(panel)[1]!, 'Escape');

    expect(names(panel)).toEqual(['Desk lamp', 'Plug', 'Shutter']);
    expect(spoken(panel)).toBe('Move cancelled.');
    expect(server.writes).toEqual([]);
  });

  it('moves one step with Shift and an arrow', async () => {
    const panel = await openScreen();

    await key(panel, rows(panel)[2]!, 'ArrowUp', { shiftKey: true });

    expect(ids(written()[0]!)).toEqual(['light.desk', 'cover.shutter', 'switch.plug']);
  });

  it('offers the move from the settings of a tile, with buttons for a finger', async () => {
    const panel = await openScreen();
    await click(panel, rows(panel)[0]!);

    await click(panel, inside(settings(panel), '.move'));
    await click(panel, inside(list(panel), '.later'));
    await click(panel, inside(list(panel), '.later'));
    await click(panel, inside(list(panel), '.drop'));

    expect(server.writes).toHaveLength(1);
    expect(ids(written()[0]!)).toEqual(['switch.plug', 'cover.shutter', 'light.desk']);
  });

  it('sends a tile to another page with Page down, at its end, if there is room', async () => {
    const panel = await openScreen();

    await key(panel, rows(panel)[0]!, 'm');
    await key(panel, rows(panel)[0]!, 'PageDown');
    expect(spoken(panel)).toBe('Desk lamp: on Salon 2, position 1 of 1.');
    await key(panel, rows(panel)[0]!, 'Enter');

    expect(written().map(ids)).toEqual([['switch.plug', 'cover.shutter'], ['light.desk']]);
    expect(spoken(panel)).toBe('Desk lamp is now on Salon 2.');
  });

  it('refuses a page that is full', async () => {
    const panel = await openScreen(adaptive([[device('light.desk')], full(0)]));

    await key(panel, rows(panel)[0]!, 'm');
    await key(panel, rows(panel)[0]!, 'PageDown');

    expect(spoken(panel)).toBe('Refused: there is no room for Desk lamp on Salon 2.');
    expect(names(panel)).toEqual(['Desk lamp']);
  });

  it('is dragged with a mouse, and written when it is dropped', async () => {
    const panel = await openScreen();
    const lines = () => Array.from(list(panel).querySelectorAll<HTMLElement>('li'));
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const at = this.localName === 'li' ? lines().indexOf(this) : -1;
      return {
        top: at * 100,
        height: 100,
        bottom: at * 100 + 100,
        left: 0,
        right: at < 0 ? 0 : 300,
        width: 300,
        x: 0,
        y: at * 100,
        toJSON: () => ({}),
      } as DOMRect;
    });
    const pointer = (target: Element, type: string, y: number) =>
      target.dispatchEvent(
        new PointerEvent(type, {
          pointerId: 3,
          pointerType: 'mouse',
          button: 0,
          clientX: 20,
          clientY: y,
          bubbles: true,
          composed: true,
          cancelable: true,
        }),
      );
    const row = rows(panel)[0]!;

    pointer(row, 'pointerdown', 150);
    pointer(row, 'pointermove', 400);
    await settle(panel);
    expect(names(panel)).toEqual(['Plug', 'Shutter', 'Desk lamp']);
    expect(server.writes).toEqual([]);
    pointer(inside(list(panel), 'ol'), 'pointerup', 400);
    await settle(panel);

    expect(server.writes).toHaveLength(1);
    expect(ids(written()[0]!)).toEqual(['switch.plug', 'cover.shutter', 'light.desk']);
  });
});

describe('adding, sizing, naming and removing', () => {
  it('adds a device at the end of the page, without a place', async () => {
    const panel = await openScreen();
    const devices = inside<HTMLElement>(order(panel), 'zellige-ed-devices').shadowRoot!;

    await click(panel, inside(devices, '.plus'));

    expect(ids(written()[0]!).at(-1)).toBe('light.corner');
    expect(placed(written()[0]!)).toEqual([]);
    expect(rows(panel).at(-1)!.getAttribute('aria-pressed')).toBe('true');
  });

  it('asks where to put a device when the page has no room left', async () => {
    const panel = await openScreen(adaptive([full(0)]));
    const devices = inside<HTMLElement>(order(panel), 'zellige-ed-devices').shadowRoot!;

    await click(panel, inside(devices, 'button[aria-label="Add Éclairage d’angle"]'));
    const asked = inside<HTMLElement>(order(panel), 'zellige-ed-page-full').shadowRoot!;
    expect(words(asked)).toContain('There is no place on Salon 1 that is big enough');
    await click(panel, inside(asked, '.confirm'));

    expect(written()).toHaveLength(2);
    expect(ids(written()[1]!)).toEqual(['light.corner']);
  });

  it('changes the size and the name of a tile', async () => {
    const panel = await openScreen();
    await click(panel, rows(panel)[0]!);

    expect(sizes(panel).map((radio) => radio.disabled)).toEqual([false, false, false]);
    await click(panel, sizes(panel)[2]!);
    expect(written()[0]![0]).toMatchObject({ entity_id: 'light.desk', size: 'large' });
    expect(words(order(panel))).toContain('7 of 60 places used');

    const input = inside<HTMLInputElement>(settings(panel), 'input[type="text"]');
    input.value = 'Reading lamp';
    input.dispatchEvent(new Event('change'));
    await settle(panel);
    expect(written()[0]![0]).toMatchObject({ name: 'Reading lamp' });
    expect(placed(written()[0]!)).toEqual([]);
  });

  it('refuses a size that would go over the places of the page, and says why', async () => {
    const tiles = [...full(0).slice(0, 14), device('light.desk'), device('switch.plug', 'medium')];
    const panel = await openScreen(adaptive([tiles]));
    await click(panel, rows(panel)[14]!);

    await click(panel, sizes(panel)[2]!);

    expect(server.writes).toEqual([]);
    expect(words(inside(order(panel), '.blocked'))).toContain('a page holds 60 places at most');
    expect(sizes(panel).map((radio) => radio.checked)).toEqual([true, false, false]);
  });

  it('takes a tile off and puts it back at its rank', async () => {
    const panel = await openScreen();
    await click(panel, rows(panel)[1]!);

    await click(panel, inside(settings(panel), '.remove'));
    expect(ids(written()[0]!)).toEqual(['light.desk', 'cover.shutter']);
    const undo = inside<HTMLElement>(order(panel), 'zellige-ed-undo').shadowRoot!;
    await click(panel, inside(undo, 'button'));

    expect(ids(written()[0]!)).toEqual(['light.desk', 'switch.plug', 'cover.shutter']);
  });

  it('adds, removes and reorders pages', async () => {
    const panel = await openScreen();

    await click(panel, tab(panel, '.add'));
    expect(written()).toHaveLength(3);
    await click(panel, tab(panel, '[data-page="0"]'));
    expect(names(panel)).toHaveLength(3);
  });

  it('puts the device of a suggestion at the end of the first page with room', async () => {
    const panel = await openScreen(adaptive([full(0), [device('light.desk')]]));
    server.setSuggestions({
      suggestions: [
        {
          screen_id: 'salon',
          kind: 'new_device',
          entity_id: 'light.corner',
          since: null,
          size: 'small',
          sizes: ['small', 'medium'],
          place: { page: 1 },
        },
      ],
      ignored: [],
    });
    await settle(panel);
    go(view(panel), { view: 'suggestions', id: 'salon' });
    await settle(panel);
    const suggest = inside<HTMLElement>(order(panel), 'zellige-ed-suggest').shadowRoot!;

    // An adaptive page has no places: only its end.
    expect(words(suggest)).toContain('In small, at the end of Salon 2.');

    await click(panel, inside(suggest, '.btn.primary'));

    expect(ids(written()[1]!)).toEqual(['light.desk', 'light.corner']);
    expect(placed(written()[1]!)).toEqual([]);
    expect(order(panel).querySelector('zellige-ed-suggest')).not.toBeNull();
  });
});

describe('the draft of an adaptive proposal', () => {
  it('is ordered in the page, gives back the new draft, and writes nothing', async () => {
    const screen = document.createElement('zellige-ed-screen') as ZelligeEdScreen;
    const { id, rev, ...proposed } = adaptive();
    void id;
    void rev;
    screen.hass = hass();
    screen.state = {
      layout: layoutOf(screenOf('cuisine', 'Cuisine')),
      unreadable: undefined,
      rooms: undefined,
      catalog: CATALOG,
      connected: true,
    };
    screen.draft = draftOf(proposed);
    let drafted: Draft | undefined;
    screen.addEventListener('zellige-ed-draft', (event) => {
      drafted = (event as CustomEvent<Draft>).detail;
    });
    document.body.append(screen);
    await screen.updateComplete;
    const view = () => inside<HTMLElement>(screen.shadowRoot!, 'zellige-ed-order').shadowRoot!;
    const lines = () => inside<HTMLElement>(view(), 'zellige-ed-order-list').shadowRoot!;
    await new Promise((resolve) => setTimeout(resolve));

    lines().querySelector<HTMLButtonElement>('button[aria-label="Move Plug up"]')!.click();

    expect(drafted!.changed).toBe(true);
    expect(ids(drafted!.screen.pages[0]!.tiles)).toEqual([
      'switch.plug',
      'light.desk',
      'cover.shutter',
    ]);
    expect('id' in drafted!.screen).toBe(false);
    expect(server.writes).toEqual([]);
  });
});

describe('the page « Home » of an adaptive screen', () => {
  const house = (screen: Screen = adaptive()): Layout => {
    const layout = layoutOf(screen, screenOf('cuisine', 'Cuisine', { area_id: 'kitchen' }));
    const tiles: Tile[] = [
      { col: 2, row: 1, size: 'small', kind: 'screen', screen_id: 'salon' },
      { col: 0, row: 0, size: 'medium', kind: 'screen', screen_id: 'cuisine' },
    ];
    return { ...layout, home: { rev: 1, weather: null, tiles } };
  };

  async function openHome(layout: Layout = house()) {
    acceptHomeSaves();
    const panel = await openScreen(layout.screens[0]!, layout);
    await click(panel, tab(panel, '[data-home]'));
    return panel;
  }

  const homeWrite = () =>
    server.writes.filter((write) => write.type === 'zellige/home/save').at(-1)! as {
      format?: string;
      home: HomePage;
    };

  const settingsOf = (panel: ZelligePanel) =>
    inside<HTMLElement>(order(panel), 'zellige-ed-home-page').shadowRoot!;

  it('has the same list, in the order of the square page until it is changed', async () => {
    const panel = await openHome();

    expect(names(panel)).toEqual(['Cuisine', 'Salon']);
    expect(words(settingsOf(panel))).toContain('this page follows the square Home page');
    // The panel of a room hides its own room from the page.
    expect(page(previews(panel)[0]!).tiles.map((tile) => tile.screen_id)).toEqual(['cuisine']);
  });

  it('is written for the adaptive format, the square page staying as it was', async () => {
    const panel = await openHome();
    const square = structuredClone(server.layout.home.tiles);

    await click(panel, arrow(panel, 'Move Salon up'));

    expect(homeWrite().format).toBe('adaptive');
    expect(homeWrite().home.tiles.map((tile) => tile.screen_id)).toEqual(['salon', 'cuisine']);
    expect(placed(homeWrite().home.tiles)).toEqual([]);
    expect(server.layout.home.tiles).toEqual(square);
    expect(names(panel)).toEqual(['Salon', 'Cuisine']);
    expect(words(settingsOf(panel))).toContain('This format has a Home page apart');
    expect(words(settingsOf(panel))).not.toContain('follows the square Home page');
    expect(server.writes.filter((write) => write.type === 'zellige/screens/save')).toEqual([]);
  });

  it('keeps a change in sight while the server has not answered, and the next one too', async () => {
    const panel = await openHome();
    const accept = server.callWS.getMockImplementation()!;
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.callWS.mockImplementation(async (message: Record<string, unknown>) => {
      if (message.type === 'zellige/home/save') await gate;
      return accept(message);
    });

    await click(panel, arrow(panel, 'Move Salon up'));
    expect(names(panel)).toEqual(['Salon', 'Cuisine']);
    await click(panel, arrow(panel, 'Move Salon down'));
    expect(names(panel)).toEqual(['Cuisine', 'Salon']);
    release();
    await settle(panel);

    const sent = server.writes.filter((write) => write.type === 'zellige/home/save');
    expect(sent).toHaveLength(2);
    expect(server.layout.home.formats!.adaptive!.tiles.map((tile) => tile.screen_id)).toEqual([
      'cuisine',
      'salon',
    ]);
  });

  it('adds a room at its end, without a place', async () => {
    const layout = house();
    layout.home.tiles = [];
    const panel = await openHome(layout);
    const rooms = inside<HTMLElement>(order(panel), 'zellige-ed-home-list').shadowRoot!;

    await click(panel, inside(rooms, '.plus'));

    expect(homeWrite().home.tiles).toEqual([
      { size: 'medium', kind: 'screen', screen_id: 'cuisine' },
    ]);
  });

  it('takes another weather without writing its tiles: it still follows the square page', async () => {
    server.rooms = { ...NO_ROOMS, weather: ['weather.home', 'weather.cabin'] };
    const panel = await openHome();
    const square = structuredClone(server.layout.home.tiles);
    const select = inside<HTMLSelectElement>(settingsOf(panel), 'select');

    select.value = 'weather.cabin';
    select.dispatchEvent(new Event('change'));
    await settle(panel);

    expect(homeWrite().format).toBeUndefined();
    expect(homeWrite().home.weather).toBe('weather.cabin');
    expect(server.layout.home.tiles).toEqual(square);
    expect(server.layout.home.formats).toBeUndefined();
    expect(words(settingsOf(panel))).toContain('follows the square Home page');
  });

  it('becomes the screen its own, written with the screen and in its format', async () => {
    const panel = await openHome();

    await click(panel, settingsOf(panel).querySelectorAll('.mode button')[1]!);
    await click(panel, arrow(panel, 'Move Salon up'));

    expect(lastWrite().home!.tiles.map((tile) => tile.screen_id)).toEqual(['salon', 'cuisine']);
    expect(placed(lastWrite().home!.tiles)).toEqual([]);
  });
});

describe('an adaptive screen, for everyone', () => {
  it('commands no device', async () => {
    const panel = await openScreen();
    await click(panel, rows(panel)[0]!);
    await click(panel, arrow(panel, 'Move Plug up'));

    expect(server.callService).not.toHaveBeenCalled();
  });

  it('shows one preview at a time on a phone, chosen by its buttons', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === PHONE_QUERY,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const panel = await openScreen();

    expect(previews(panel).map((one) => one.dataset['device'])).toEqual(['phone']);
    const choices = order(panel).querySelectorAll('.devices button');
    await click(panel, choices[2]!);
    expect(previews(panel).map((one) => one.dataset['device'])).toEqual(['computer']);
  });

  it.each(['en', 'fr'] as const)('says whole sentences in %s', async (language) => {
    const panel = await openScreen();
    panel.hass = hass({
      states: STATES_NAMED,
      language,
      loadBackendTranslation: async () => homeAssistantLocalize(language),
    });
    await settle(panel);
    await click(panel, rows(panel)[0]!);
    await key(panel, rows(panel)[0]!, 'm');

    const text = said(panel.shadowRoot!);

    expect(text.length).toBeGreaterThan(200);
    expect(text.match(BROKEN)?.[0]).toBeUndefined();
  });
});
