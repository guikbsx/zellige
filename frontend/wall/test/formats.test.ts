// @vitest-environment happy-dom
// The wall and the formats of a screen (specs/004-screen-formats): what fills the room, what
// flows on the window, what keeps its place, and what stays square.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { geometryOf } from '@zellige/shared/draw/geometry';
import type { ZelligeTile } from '@zellige/shared/draw/tile';
import type { Hass } from '@zellige/shared/hass';
import type { Layout, Screen, Tile } from '@zellige/shared/layout';

import { entity, pointer } from './fake';
import { layout, mountWall } from './mount';

beforeEach(() => {
  vi.useFakeTimers();
  // Springs stand still: the drawing is where it ends up.
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  localStorage.clear();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** A list of small lamps, as an adaptive page keeps them: no place. */
const lamps = (count: number): Tile[] =>
  Array.from({ length: count }, (_, at) => ({
    size: 'small',
    kind: 'entity',
    entity_id: `light.lamp_${at}`,
  }));

/** The same on a grid of four columns, one row after the other. */
const placed = (count: number): Tile[] =>
  lamps(count).map((tile, at) => ({ ...tile, col: at % 4, row: Math.floor(at / 4) }));

const devices = Array.from({ length: 60 }, (_, at) =>
  entity(`light.lamp_${at}`, 'on', { friendly_name: `Lamp ${at}` }),
);

/** The document of mount.ts, its screen changed by `extra`, plus the screens in `others`. */
function documentOf(extra: Partial<Screen>, tiles: Tile[], ...others: Screen[]): Layout {
  const made = layout(tiles);
  Object.assign(made.screens[0]!, extra);
  made.screens.push(...others);
  return made;
}

const BEDROOM: Screen = {
  id: 'bedroom',
  name: 'Bedroom',
  area_ids: ['bedroom'],
  mode: 'light',
  sleep_after: 60,
  header: { temperature: null, humidity: null, third: null },
  pages: [
    { tiles: [{ col: 0, row: 0, size: 'small', kind: 'entity', entity_id: 'light.lamp_0' }] },
  ],
};

const VISIT: Tile = { col: 0, row: 0, size: 'medium', kind: 'screen', screen_id: 'bedroom' };

async function wallAt(width: number, height: number, document: Layout, extra: Hass = {}) {
  const home = await mountWall(devices, [], extra);
  let size = { width, height };
  home.wall.getBoundingClientRect = () => size as DOMRect;
  window.dispatchEvent(new Event('resize'));
  await home.send(document);
  const root = home.wall.shadowRoot!;
  const settle = async () => {
    await home.settle();
    for (const page of root.querySelectorAll('zellige-page')) {
      await (page as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    }
  };
  await settle();
  const stage = () => root.querySelector<HTMLElement>('.stage')!;
  const pages = () => Array.from(root.querySelectorAll<HTMLElement>('zellige-page'));
  const front = () => pages().filter((page) => page.style.visibility !== 'hidden');
  const ids = (holders: Element[]) =>
    holders.flatMap((holder) =>
      Array.from(
        holder.querySelectorAll<ZelligeTile>('zellige-tile'),
        (tile) => tile.tile!.entity_id,
      ),
    );
  const resize = async (next: number, high: number) => {
    size = { width: next, height: high };
    window.dispatchEvent(new Event('resize'));
    await settle();
  };
  const press = async (key: string) => {
    stage().dispatchEvent(new KeyboardEvent('keydown', { key }));
    await settle();
  };
  const scale = () => Number(/scale\(([\d.]+)\)/.exec(stage().style.transform)![1]);
  return { ...home, root, stage, pages, front, ids, resize, press, scale, settle };
}

const px = (value: string) => Number.parseFloat(value);

/** Where the grid of a page ends, from the style that places it. */
function gridOf(page: Element) {
  const style = page.querySelector('.grid')!.getAttribute('style')!;
  const value = (name: string) => Number(new RegExp(`(?:^|;)${name}:([\\d.]+)px`).exec(style)![1]);
  const count = (name: string) =>
    Number(new RegExp(`${name}:repeat\\((\\d+),104px\\)`).exec(style)![1]);
  const columns = count('grid-template-columns');
  const rows = count('grid-template-rows');
  return {
    columns,
    rows,
    right: value('left') + columns * 104 + (columns - 1) * value('grid-column-gap'),
    bottom: value('top') + rows * 104 + (rows - 1) * value('grid-row-gap'),
  };
}

const ROOMS: Array<[number, number]> = [
  [390, 844],
  [800, 1280],
  [1280, 800],
  [1024, 800],
];

describe.each(['portrait', 'landscape', 'adaptive'] as const)('a %s screen', (format) => {
  const tiles = format === 'adaptive' ? lamps(20) : placed(12);

  it.each(ROOMS)('fills a room of %i × %i, one page at a time', async (width, height) => {
    const wall = await wallAt(width, height, documentOf({ format }, tiles));
    const stage = wall.stage();

    expect(px(stage.style.width) * wall.scale()).toBeCloseTo(width, 3);
    expect(px(stage.style.height) * wall.scale()).toBeCloseTo(height, 3);
    expect(wall.front()).toHaveLength(1);
    wall.pages().forEach((page, at) => {
      expect(page.style.width).toBe(stage.style.width);
      expect(page.style.height).toBe(stage.style.height);
      // Side by side only: nothing is ever reached from above or below.
      expect(page.style.top).toBe('0px');
      expect(px(page.style.left)).toBeCloseTo(at * px(stage.style.width), 3);
      const grid = gridOf(page);
      expect(grid.right).toBeLessThanOrEqual(px(stage.style.width));
      expect(grid.bottom).toBeLessThanOrEqual(px(stage.style.height));
    });
  });
});

describe('a screen with a grid', () => {
  it('keeps each tile at its place from one room to another', async () => {
    const wall = await wallAt(800, 1280, documentOf({ format: 'portrait' }, placed(15)));
    const places = () =>
      Array.from(wall.root.querySelectorAll('zellige-tile'), (tile) => tile.getAttribute('style'));
    const before = places();

    await wall.resize(1280, 800);

    expect(wall.pages()).toHaveLength(1);
    expect(places()).toEqual(before);
    expect(gridOf(wall.pages()[0]!)).toMatchObject({ columns: 4, rows: 6 });
  });

  it('turns its pages under a finger that goes as far as a page of its own width', async () => {
    const made = documentOf({ format: 'landscape' }, placed(4));
    made.screens[0]!.pages.push({ tiles: placed(2) });
    const wall = await wallAt(1280, 800, made);
    const stage = wall.stage();

    // A quarter of 1280 pixels; it would be little more than half a square page.
    pointer(stage, 'pointerdown', 700, 400);
    await vi.advanceTimersByTimeAsync(1000);
    pointer(stage, 'pointermove', 380, 400);
    pointer(stage, 'pointerup', 380, 400);
    await wall.settle();

    expect(wall.front()).toEqual([wall.pages()[1]]);
    expect(wall.root.querySelector<HTMLElement>('.track')!.style.transform).toBe(
      `translateX(${-px(stage.style.width)}px)`,
    );
  });

  it('keeps the square one as before, two pages side by side on a wide room', async () => {
    const made = documentOf({}, placed(4));
    made.screens[0]!.pages.push({ tiles: placed(2) });
    const wall = await wallAt(1280, 800, made);

    expect(wall.stage().style.width).toBe('960px');
    expect(wall.pages()[0]!.getAttribute('style')).toBe('left:0px;top:0px;visibility:visible');
  });
});

describe('an adaptive screen on the wall', () => {
  it('turns through as many pages as its list takes, and says it is on its first page', async () => {
    const asked: Array<Record<string, unknown>> = [];
    const callWS = vi.fn(async (message: Record<string, unknown>) => {
      asked.push(message);
      return null;
    }) as unknown as NonNullable<Hass['callWS']>;
    const home = await mountWall([], [], { callWS });
    await home.send(documentOf({ format: 'adaptive' }, lamps(30)));

    const root = home.wall.shadowRoot!;
    expect(root.querySelectorAll('zellige-page')).toHaveLength(3);
    const stage = root.querySelector('.stage')!;
    for (let turn = 0; turn < 2; turn += 1) {
      stage.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      await home.settle();
    }
    await vi.advanceTimersByTimeAsync(60_000);

    const pings = asked.filter((one) => one.type === 'zellige/panels/ping').map((one) => one.page);
    expect(pings[pings.length - 1]).toBe('1');
  });

  it('shows the same tiles in the same order on a phone and on a computer', async () => {
    const wall = await wallAt(390, 844, documentOf({ format: 'adaptive' }, lamps(20)));
    const phone = wall.ids(wall.pages());

    expect(gridOf(wall.pages()[0]!)).toMatchObject({ columns: 3, rows: 6 });
    expect(wall.pages()).toHaveLength(2);
    expect(wall.root.querySelectorAll('.dot')).toHaveLength(2);

    await wall.resize(1280, 800);

    expect(wall.pages()).toHaveLength(1);
    expect(wall.root.querySelector('.dots')).toBeNull();
    expect(wall.ids(wall.pages())).toEqual(phone);
    expect(phone).toEqual(lamps(20).map((tile) => tile.entity_id));
  });

  it('keeps in view what was looked at when the window turns, and back', async () => {
    const wall = await wallAt(390, 844, documentOf({ format: 'adaptive' }, lamps(60)));
    await wall.press('ArrowRight');
    expect(wall.ids(wall.front())[0]).toBe('light.lamp_18');

    await wall.resize(844, 390);
    expect(wall.ids(wall.front())).toContain('light.lamp_18');

    await wall.resize(390, 844);
    expect(wall.ids(wall.front())[0]).toBe('light.lamp_18');
  });

  it('keeps a full screen open when the window turns, and takes it back to its tile', async () => {
    const wall = await wallAt(390, 844, documentOf({ format: 'adaptive' }, lamps(60)));
    await wall.press('ArrowRight');
    // The fourth tile of the second page: lamp 21.
    await wall.hold(21);
    expect(wall.sheet()!.tile!.entity_id).toBe('light.lamp_21');

    await wall.resize(844, 390);

    expect(wall.sheet()!.tile!.entity_id).toBe('light.lamp_21');
    expect(wall.ids(wall.front())).toContain('light.lamp_21');
    // Seven columns: lamp 21 is the eighth of the second page, first of its second row.
    const box = geometryOf('adaptive', { width: 844, height: 390 });
    const side = 390 / 480;
    expect(wall.sheet()!.from!.x).toBeCloseTo((box.left - (844 - 390) / 2) / side, 3);
    expect(wall.sheet()!.from!.y).toBeCloseTo((box.top + 104 + box.gapY) / side, 3);
    expect(wall.sheet()!.from!.width).toBeCloseTo(104 / side, 3);
  });
});

describe('the header of a page that changes its width', () => {
  it('is fitted again: what had the room may not have it any more', async () => {
    const wall = await wallAt(1280, 800, documentOf({ format: 'adaptive' }, lamps(4)));
    const head = wall.root.querySelector<HTMLElement>('header')!;
    // A name that is cut on a page narrower than a square, and only there.
    Object.defineProperty(head.querySelector('h1')!, 'scrollWidth', {
      get: () => (px(wall.stage().style.width) < 480 ? 300 : 0),
    });

    await wall.resize(390, 844);
    expect(head.getAttribute('data-fit')).toBe('flat');

    await wall.resize(1280, 800);
    expect(head.hasAttribute('data-fit')).toBe(false);
  });
});

describe('the full screen on a page that is not square', () => {
  it('grows out of its tile into a square of 480 in the middle', async () => {
    const wall = await wallAt(800, 1280, documentOf({ format: 'portrait' }, placed(15)));

    // Third column, third row.
    await wall.hold(10);

    const box = geometryOf('portrait', { width: 800, height: 1280 });
    const x = (box.width - 480) / 2;
    const y = (box.height - 480) / 2;
    const sheet = wall.sheet()!;
    expect(sheet.style.left).toBe(`${x}px`);
    expect(sheet.style.top).toBe(`${y}px`);
    expect(sheet.style.width).toBe('480px');
    expect(sheet.style.height).toBe('480px');
    expect(sheet.from!.x + x).toBeCloseTo(box.left + 2 * (104 + box.gapX), 3);
    expect(sheet.from!.y + y).toBeCloseTo(box.top + 2 * (104 + box.gapY), 3);
    expect(sheet.from!.width).toBe(104);
    // What is around it is veiled: nothing there takes a touch.
    const veil = sheet.shadowRoot!.querySelector<HTMLElement>('.veil')!;
    expect(px(veil.style.left)).toBeCloseTo(-x, 3);
    expect(px(veil.style.width)).toBeCloseTo(box.width, 3);
    expect(px(veil.style.height)).toBeCloseTo(box.height, 3);
  });

  it('is made smaller on a window narrower than 480', async () => {
    const wall = await wallAt(390, 844, documentOf({ format: 'adaptive' }, lamps(6)));

    await wall.hold(0);

    const sheet = wall.sheet()!;
    expect(sheet.style.transform).toBe(`scale(${390 / 480})`);
    expect(px(sheet.style.left)).toBe(0);
    expect(px(sheet.style.top)).toBeCloseTo((844 - 390) / 2, 3);
  });

  it('stands where it did for a square screen with two pages side by side', async () => {
    const made = documentOf({}, placed(4));
    made.screens[0]!.pages.push({ tiles: placed(2) });
    const wall = await wallAt(1280, 800, made);

    // The first tile of the second page.
    await wall.hold(4);

    const sheet = wall.sheet()!;
    expect([sheet.style.left, sheet.style.width]).toEqual(['240px', '480px']);
    expect(sheet.from).toEqual({ x: 480 + 17 - 240, y: 97, width: 104, height: 104, radius: 20 });
    expect(sheet.shadowRoot!.querySelector('.veil')).toBeNull();
  });

  it('has no veil on a square screen', async () => {
    const wall = await wallAt(800, 800, documentOf({}, placed(4)));

    await wall.hold(0);

    expect(wall.sheet()!.shadowRoot!.querySelector('.veil')).toBeNull();
    expect(wall.sheet()!.style.left).toBe('');
    expect(wall.sheet()!.style.transform).toBe('');
    expect(wall.sheet()!.from).toEqual({ x: 17, y: 97, width: 104, height: 104, radius: 20 });
  });
});

describe('what covers the whole stage', () => {
  it('is the list of screens too, as big as the room of the screen', async () => {
    const wall = await wallAt(800, 1280, documentOf({ format: 'portrait' }, placed(4)));
    const title = wall.root.querySelector('header .title')!;

    pointer(title, 'pointerdown');
    await vi.advanceTimersByTimeAsync(600);
    pointer(title, 'pointerup');
    await wall.settle();

    expect(wall.root.querySelector('.list')).not.toBeNull();
    expect(px(wall.stage().style.width) * wall.scale()).toBeCloseTo(800, 3);
    expect(px(wall.stage().style.height) * wall.scale()).toBeCloseTo(1280, 3);
  });
});

describe('the colour of a screen', () => {
  const accent = (wall: { wall: HTMLElement }) => wall.wall.style.getPropertyValue('--accent');
  const visit = async (wall: Awaited<ReturnType<typeof wallAt>>) => {
    const main = await wall.part(0, '.main');
    pointer(main, 'pointerdown');
    pointer(main, 'pointerup');
    await wall.settle();
  };

  it('is its own, the one of a visited room too, and comes back with it', async () => {
    const made = documentOf({ color: '#3366FF' }, [VISIT], { ...BEDROOM, color: '#2E7D32' });
    const wall = await wallAt(480, 480, made);
    expect(accent(wall)).toBe('#3366FF');

    await visit(wall);
    expect(wall.root.querySelector('h1')!.textContent).toBe('Bedroom');
    expect(accent(wall)).toBe('#2E7D32');

    wall.root.querySelector<HTMLButtonElement>('.round.back')!.click();
    await wall.settle();
    expect(accent(wall)).toBe('#3366FF');
  });

  it('is the one of the installation for a screen that has none', async () => {
    const made = documentOf({ color: '#3366FF' }, [VISIT], { ...BEDROOM, color: null });
    made.settings.color = '#D81B60';
    const wall = await wallAt(480, 480, made);

    await visit(wall);

    expect(accent(wall)).toBe('#D81B60');
  });

  it('draws a visited room in its own format', async () => {
    const made = documentOf({}, [VISIT], {
      ...BEDROOM,
      format: 'portrait',
    });
    const wall = await wallAt(800, 1280, made);
    expect(wall.stage().style.width).toBe('480px');

    await visit(wall);

    expect(px(wall.stage().style.height) * wall.scale()).toBeCloseTo(1280, 3);
    expect(gridOf(wall.pages()[0]!)).toMatchObject({ columns: 4, rows: 6 });
  });
});
