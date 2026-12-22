// @vitest-environment happy-dom
// The page both the wall and the editor draw: its header, its grid, its dots, and no more than
// what it is given to do.
import '../setup';
import { render } from 'lit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Sender } from '../../src/draw/commands';
import { geometryOf, gridStyle } from '../../src/draw/geometry';
import { fitHeader } from '../../src/draw/header';
import { listening } from '../../src/draw/gestures';
import { drawDots, pendingKey, scopeOf, ZelligePage } from '../../src/draw/page';
import type { WallPage } from '../../src/draw/pages';
import type { ZelligeTile } from '../../src/draw/tile';
import type { Screen } from '../../src/layout';
import { fakeHass, pointer, SAMPLES, states, tileOf } from './samples';

const SALON: Screen = {
  id: 'salon',
  name: 'Salon',
  area_id: 'salon',
  mode: 'light',
  sleep_after: null,
  header: { temperature: null, humidity: null, third: null },
  pages: [],
};

const PAGE: WallPage = {
  key: 'salon:0',
  kind: 'screen',
  screen: SALON,
  tiles: [
    tileOf('light.desk', { col: 0, row: 0 }),
    tileOf('switch.plug', { col: 1, row: 0, size: 'medium' }),
  ],
};

function sender() {
  const send = vi.fn();
  const pending = vi.fn(() => undefined);
  const commands: Sender = {
    revision: 0,
    view: (_entityId, state) => ({ state, status: undefined }),
    pending,
    send,
  };
  return { commands, send, pending };
}

async function mount(properties: Partial<ZelligePage> = {}) {
  const { hass, callService } = fakeHass(states(SAMPLES.light!, SAMPLES.switch!));
  const page = new ZelligePage();
  Object.assign(page, { hass, page: PAGE, readonly: true, ...properties });
  document.body.append(page);
  await page.updateComplete;
  const tiles = () => Array.from(page.querySelectorAll<ZelligeTile>('zellige-tile'));
  return { page, tiles, callService };
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('zellige-page', () => {
  it('is drawn in the tree of whoever holds it, as a page of 480 × 480', async () => {
    const { page } = await mount();

    expect(page.shadowRoot).toBeNull();
    expect(page.classList).toContain('page');
    expect(page.querySelector('.grid')).not.toBeNull();
  });

  it('places each tile on the grid by its column, its row and its size', async () => {
    const { tiles } = await mount();

    expect(tiles().map((tile) => tile.getAttribute('style'))).toEqual([
      'grid-column:1 / span 1;grid-row:1 / span 1',
      'grid-column:2 / span 2;grid-row:1 / span 1',
    ]);
  });

  it('draws the header it is given, and none otherwise', async () => {
    const without = await mount();
    expect(without.page.querySelector('header')).toBeNull();

    const head = { name: 'Salon', phrase: '2 lights on', time: '10:30' };
    const { page } = await mount({ head });
    expect(page.querySelector('header h1')!.textContent).toBe('Salon');
    expect(page.querySelector('header')!.classList).toContain('room');
    // The page of a room no longer says how many lights are on (specs/005, FR-007).
    expect(page.querySelector('header .state')).toBeNull();

    const home = await mount({ head, page: { ...PAGE, kind: 'home' } });
    expect(home.page.querySelector('header')!.classList).not.toContain('room');
    expect(home.page.querySelector('header .state')!.textContent).toContain('2 lights on');
  });

  it('draws the dots of the pages in sight', async () => {
    const { page } = await mount({ dots: { count: 3, index: 1, label: 'Page 2 of 3' } });
    const dots = Array.from(page.querySelectorAll('.dots .dot'));

    expect(page.querySelector('.dots')!.getAttribute('aria-label')).toBe('Page 2 of 3');
    expect(dots.map((dot) => dot.classList.contains('on'))).toEqual([false, true, false]);
  });

  it('lights the dots of two pages in sight at once', () => {
    const holder = document.createElement('div');
    render(drawDots({ count: 4, index: 1, seen: 2, label: 'x' }), holder);

    expect(Array.from(holder.querySelectorAll('.dot')).map((dot) => dot.className)).toEqual([
      'dot',
      'dot on',
      'dot on',
      'dot',
    ]);
  });

  it('keeps one scope for one room, so that its tiles are not drawn again', () => {
    const other: WallPage = { ...PAGE, screen: { ...SALON, area_id: 'cuisine' } };

    expect(scopeOf(PAGE)).toBe(scopeOf({ ...PAGE }));
    expect(scopeOf(PAGE)).toEqual({ kind: 'room', area: 'salon' });
    expect(scopeOf(other)).not.toBe(scopeOf(PAGE));
    expect(scopeOf({ ...PAGE, kind: 'home' })).toEqual({ kind: 'house' });
  });

  it('makes « Tout éteindre » wait under a key of its own', () => {
    const lightsOff = { col: 0, row: 0, size: 'small' as const, kind: 'lights_off' as const };

    expect(pendingKey(PAGE, tileOf('light.desk'))).toBe('light.desk');
    expect(pendingKey(PAGE, lightsOff)).toContain('zellige:lights-off');
  });
});

describe('the commands of a page', () => {
  it('hands each tile what waits under its device, and asks again when the revision changes', async () => {
    const waiting = sender();
    const { page } = await mount({ commands: waiting.commands, readonly: false, revision: 0 });
    waiting.pending.mockClear();

    page.revision = 1;
    await page.updateComplete;

    expect(waiting.pending).toHaveBeenCalledWith('light.desk');
    expect(waiting.pending).toHaveBeenCalledWith('switch.plug');
  });

  it('lets a tile act', async () => {
    const waiting = sender();
    const { tiles } = await mount({ commands: waiting.commands, readonly: false });
    const main = tiles()[0]!.shadowRoot!.querySelector<HTMLElement>('.main')!;

    pointer(main, 'pointerdown');
    pointer(main, 'pointerup');

    expect(waiting.send).toHaveBeenCalledTimes(1);
  });

  it('draws read-only: nothing is asked of the commands, nothing is sent', async () => {
    const waiting = sender();
    const { tiles, callService } = await mount({ commands: waiting.commands, readonly: true });

    expect(tiles()).toHaveLength(2);
    for (const tile of tiles()) {
      expect(tile.readonly).toBe(true);
      expect(tile.commands).toBeUndefined();
      expect(tile.shadowRoot!.querySelector('button')).toBeNull();
    }
    expect(waiting.pending).not.toHaveBeenCalled();
    expect(waiting.send).not.toHaveBeenCalled();
    expect(callService).not.toHaveBeenCalled();
  });

  it('lets the events of its tiles rise to its holder', async () => {
    const heard: string[] = [];
    const { page, tiles } = await mount({ commands: sender().commands, readonly: false });
    page.addEventListener('zellige-open', (event) =>
      heard.push(`open ${event.target === tiles()[0]}`),
    );
    vi.useFakeTimers();
    const main = tiles()[0]!.shadowRoot!.querySelector<HTMLElement>('.main')!;

    pointer(main, 'pointerdown');
    vi.advanceTimersByTime(600);
    pointer(main, 'pointerup');

    expect(heard).toEqual(['open true']);
  });
});

describe('the name of the page', () => {
  const longPress = async (page: ZelligePage) => {
    vi.useFakeTimers();
    const title = page.querySelector<HTMLElement>('header .title')!;
    pointer(title, 'pointerdown');
    vi.advanceTimersByTime(600);
    pointer(title, 'pointerup');
  };
  const head = (hold?: () => void) => ({ name: 'Salon', phrase: '', time: '', hold });

  it('brings back what the holder asks for when held', async () => {
    const hold = vi.fn();
    const { page } = await mount({ head: head(hold) });

    await longPress(page);

    expect(hold).toHaveBeenCalledTimes(1);
  });

  it('is not listened to when nothing is asked for', async () => {
    const { page } = await mount({ head: head() });

    expect(listening()).toBe(0);
    await longPress(page);
    expect(listening()).toBe(0);
  });

  it('gives its listeners back when it leaves the page, and takes them again on return', async () => {
    const hold = vi.fn();
    const { page } = await mount({ head: head(hold) });
    expect(listening()).toBeGreaterThan(0);

    page.remove();
    expect(listening()).toBe(0);

    document.body.append(page);
    await page.updateComplete;
    await longPress(page);
    expect(hold).toHaveBeenCalledTimes(1);
  });
});

describe('a page of another format', () => {
  const tall: Screen = { ...SALON, format: 'portrait' };
  const TALL: WallPage = {
    ...PAGE,
    screen: tall,
    tiles: [tileOf('light.desk', { col: 0, row: 4, size: 'large' })],
  };
  const inside = (tile: ZelligeTile) => tile.shadowRoot!.querySelector<HTMLElement>('.tile')!;

  it('leaves the square page as the styles draw it', async () => {
    const { page, tiles } = await mount();

    expect(page.querySelector('.grid')!.hasAttribute('style')).toBe(false);
    expect(inside(tiles()[0]!).hasAttribute('style')).toBe(false);
  });

  it('draws the grid of the format of its screen', async () => {
    const { page } = await mount({ page: TALL });

    expect(page.querySelector('.grid')!.getAttribute('style')).toContain(
      'grid-template-columns:repeat(4,104px);grid-template-rows:repeat(6,104px)',
    );
  });

  it('draws the grid where its holder says', async () => {
    const box = geometryOf('portrait', { width: 600, height: 1280 });

    const { page } = await mount({ page: TALL, box });

    expect(page.querySelector('.grid')!.getAttribute('style')).toBe(gridStyle(box));
  });

  it('stretches a large tile and its gauge when its rows stand apart', async () => {
    const box = geometryOf('portrait', { width: 480, height: 1000 });
    expect(box.gapY).toBe(20);

    const { tiles } = await mount({ page: TALL, box });
    const tile = tiles()[0]!;
    await tile.updateComplete;

    expect(inside(tile).getAttribute('style')).toBe('--inner:226px');
    // Half of the course between the band that stays filled and the line of the name.
    expect(tile.shadowRoot!.querySelector<HTMLElement>('.fill')!.style.height).toBe('95px');
  });

  it('fits its figures again when its place changes, and only then', async () => {
    const { page, tiles } = await mount({ page: TALL, box: geometryOf('portrait') });
    const refit = vi.spyOn(tiles()[0]!, 'refit');

    page.box = geometryOf('portrait');
    await page.updateComplete;
    expect(refit).not.toHaveBeenCalled();

    page.box = geometryOf('portrait', { width: 600, height: 1028 });
    await page.updateComplete;
    expect(refit).toHaveBeenCalled();
  });
});

describe('the name of a page, in a page that changes width', () => {
  // happy-dom lays nothing out: the name is as wide as `natural`, its room is `room`.
  const measured = (natural: () => number, room: () => number) => {
    const name = (element: Element) => element.localName === 'h1';
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return name(this) ? natural() : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return name(this) ? room() : 0;
    });
  };
  const HEAD = { name: 'Salon', phrase: '', time: '9:00' };

  it('drops the name of the way back when the side still goes past the edge', () => {
    // The side does not shrink: on a square page, three measures, the way back and the clock
    // leave the screen, clock first.
    const spills = (wide: number) => (element: HTMLElement) =>
      element.localName === 'header' ? wide : 0;
    const size = (property: 'scrollWidth' | 'clientWidth', wide: number) =>
      vi.spyOn(HTMLElement.prototype, property, 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        return spills(wide)(this);
      });
    size('scrollWidth', 508);
    size('clientWidth', 440);
    const back = document.createElement('header');
    back.innerHTML = '<h1>Salon</h1><button class="pill back">Chambre</button>';
    const own = document.createElement('header');
    own.innerHTML = '<h1>Salon</h1>';

    fitHeader(back);
    fitHeader(own);

    expect(back.getAttribute('data-fit')).toBe('tight');
    // Nothing more to give up without a way back.
    expect(own.getAttribute('data-fit')).toBe('flat');
  });

  it('is measured again when asked to, though the same words are written', () => {
    let room = 50;
    measured(
      () => 100,
      () => room,
    );
    const header = document.createElement('header');
    header.innerHTML = '<h1>Salon</h1>';

    fitHeader(header);
    expect(header.getAttribute('data-fit')).toBe('flat');
    room = 200;
    fitHeader(header);
    expect(header.getAttribute('data-fit')).toBe('flat');
    fitHeader(header, true);
    expect(header.getAttribute('data-fit')).toBeNull();
  });

  it('is measured again when the page is given another geometry', async () => {
    let room = 50;
    measured(
      () => 100,
      () => room,
    );
    const { page } = await mount({
      head: HEAD,
      box: geometryOf('adaptive', { width: 300, height: 800 }),
    });
    const header = () => page.querySelector('header')!;
    expect(header().getAttribute('data-fit')).toBe('flat');

    room = 200;
    page.box = geometryOf('adaptive', { width: 1280, height: 800 });
    await page.updateComplete;

    expect(header().getAttribute('data-fit')).toBeNull();
  });
});
