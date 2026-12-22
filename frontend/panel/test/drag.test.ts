// @vitest-environment happy-dom
// The drag of a tile (tasks.md, T094; FR-027, FR-056; research.md, R17): a mouse drags after
// 4 px; a finger after 450 ms without moving more than 8 px, and before that the page scrolls;
// once the drag is on, nothing scrolls; Escape ends it; the place aimed at is said, and the
// four cases are shown in the zone on the right.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DragGesture,
  MOUSE_DISTANCE,
  TOUCH_DELAY,
  TOUCH_DISTANCE,
  type DragHandlers,
} from '../src/drag';
import type { ZelligePanel } from '../src/zellige-panel';
import {
  cleanScreenTests,
  hit,
  inside,
  lastWrite,
  open,
  parts,
  resetScreenTests,
  salon,
  server,
  settle,
  tile,
  words,
} from './screen-fixtures';

type Kind = 'mouse' | 'touch' | 'pen';

function pointer(type: string, kind: Kind, x: number, y: number, extra: PointerEventInit = {}) {
  return new PointerEvent(type, {
    pointerId: 7,
    pointerType: kind,
    clientX: x,
    clientY: y,
    button: 0,
    bubbles: true,
    cancelable: true,
    composed: true,
    ...extra,
  });
}

function gestureOn() {
  const host = document.createElement('div');
  const target = document.createElement('button');
  target.className = 'hit';
  host.append(target);
  document.body.append(host);
  const calls = {
    start: vi.fn(),
    move: vi.fn(),
    drop: vi.fn(),
    cancel: vi.fn(),
  };
  const handlers: DragHandlers = {
    grab: (at) => ((at as Element).closest('.hit') ? 3 : undefined),
    ...calls,
  };
  const gesture = new DragGesture(host, handlers);
  return { host, target, calls, gesture };
}

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('the drag with a mouse', () => {
  it('starts after 4 px, not before', () => {
    const { target, calls } = gestureOn();

    target.dispatchEvent(pointer('pointerdown', 'mouse', 100, 100));
    target.dispatchEvent(pointer('pointermove', 'mouse', 100 + MOUSE_DISTANCE - 1, 100));
    expect(calls.start).not.toHaveBeenCalled();

    target.dispatchEvent(pointer('pointermove', 'mouse', 100 + MOUSE_DISTANCE, 100));
    expect(calls.start).toHaveBeenCalledOnce();
    // The tile is grabbed where the press was, then follows the pointer to where it is.
    expect(calls.start).toHaveBeenCalledWith(3, { x: 100, y: 100 });
    expect(calls.move).toHaveBeenCalledWith({ x: 104, y: 100 });
  });

  it('follows the pointer, and drops where it is released', () => {
    const { target, calls } = gestureOn();
    target.dispatchEvent(pointer('pointerdown', 'mouse', 10, 10));
    target.dispatchEvent(pointer('pointermove', 'mouse', 30, 10));

    target.dispatchEvent(pointer('pointermove', 'mouse', 60, 40));
    target.dispatchEvent(pointer('pointerup', 'mouse', 62, 41));

    expect(calls.move).toHaveBeenCalledWith({ x: 60, y: 40 });
    expect(calls.drop).toHaveBeenCalledWith({ x: 62, y: 41 });
    expect(calls.cancel).not.toHaveBeenCalled();
  });

  it('leaves a click alone: a press that does not move drags nothing and still clicks', () => {
    const { target, calls } = gestureOn();
    const clicked = vi.fn();
    target.addEventListener('click', clicked);

    target.dispatchEvent(pointer('pointerdown', 'mouse', 10, 10));
    target.dispatchEvent(pointer('pointermove', 'mouse', 12, 11));
    target.dispatchEvent(pointer('pointerup', 'mouse', 12, 11));
    target.click();

    expect(calls.start).not.toHaveBeenCalled();
    expect(clicked).toHaveBeenCalledOnce();
  });

  it('does not let the click that ends a drag select the tile it ended on', () => {
    const { target } = gestureOn();
    const clicked = vi.fn();
    target.addEventListener('click', clicked);
    target.dispatchEvent(pointer('pointerdown', 'mouse', 10, 10));
    target.dispatchEvent(pointer('pointermove', 'mouse', 40, 10));
    target.dispatchEvent(pointer('pointerup', 'mouse', 40, 10));

    target.click();
    target.click();

    expect(clicked).toHaveBeenCalledOnce();
  });

  it('drags with the main button only', () => {
    const { target, calls } = gestureOn();

    target.dispatchEvent(pointer('pointerdown', 'mouse', 10, 10, { button: 2 }));
    target.dispatchEvent(pointer('pointermove', 'mouse', 90, 10));

    expect(calls.start).not.toHaveBeenCalled();
  });

  it('drags only what is a tile', () => {
    const { host, calls } = gestureOn();

    host.dispatchEvent(pointer('pointerdown', 'mouse', 10, 10));
    host.dispatchEvent(pointer('pointermove', 'mouse', 90, 10));

    expect(calls.start).not.toHaveBeenCalled();
  });

  it('is ended by Escape, and a release after that drops nothing', () => {
    const { target, calls } = gestureOn();
    target.dispatchEvent(pointer('pointerdown', 'mouse', 10, 10));
    target.dispatchEvent(pointer('pointermove', 'mouse', 60, 10));

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    target.dispatchEvent(pointer('pointerup', 'mouse', 60, 10));

    expect(calls.cancel).toHaveBeenCalledOnce();
    expect(calls.drop).not.toHaveBeenCalled();
  });

  it('is ended when the browser takes the gesture back', () => {
    const { target, calls } = gestureOn();
    target.dispatchEvent(pointer('pointerdown', 'mouse', 10, 10));
    target.dispatchEvent(pointer('pointermove', 'mouse', 60, 10));

    target.dispatchEvent(pointer('pointercancel', 'mouse', 60, 10));

    expect(calls.cancel).toHaveBeenCalledOnce();
  });
});

describe('the drag with a finger', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('starts after a press of 450 ms that stays, not before', () => {
    const { target, calls } = gestureOn();

    target.dispatchEvent(pointer('pointerdown', 'touch', 50, 50));
    vi.advanceTimersByTime(TOUCH_DELAY - 1);
    expect(calls.start).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(calls.start).toHaveBeenCalledOnce();
    expect(calls.start).toHaveBeenCalledWith(3, { x: 50, y: 50 });
  });

  it('still starts when the finger moves a little: up to 8 px', () => {
    const { target, calls } = gestureOn();
    target.dispatchEvent(pointer('pointerdown', 'touch', 50, 50));

    target.dispatchEvent(pointer('pointermove', 'touch', 50 + TOUCH_DISTANCE, 50));
    vi.advanceTimersByTime(TOUCH_DELAY);

    expect(calls.start).toHaveBeenCalledOnce();
  });

  it('never starts when the finger moves more than 8 px first: the page scrolls', () => {
    const { target, calls } = gestureOn();
    target.dispatchEvent(pointer('pointerdown', 'touch', 50, 50));

    target.dispatchEvent(pointer('pointermove', 'touch', 50, 50 + TOUCH_DISTANCE + 1));
    vi.advanceTimersByTime(5 * TOUCH_DELAY);

    expect(calls.start).not.toHaveBeenCalled();
    expect(calls.move).not.toHaveBeenCalled();
  });

  it('never starts when the finger leaves before the delay', () => {
    const { target, calls } = gestureOn();
    target.dispatchEvent(pointer('pointerdown', 'touch', 50, 50));
    vi.advanceTimersByTime(TOUCH_DELAY - 100);

    target.dispatchEvent(pointer('pointerup', 'touch', 50, 50));
    vi.advanceTimersByTime(TOUCH_DELAY);

    expect(calls.start).not.toHaveBeenCalled();
    expect(calls.drop).not.toHaveBeenCalled();
  });

  it('lets the page scroll before the drag is on, and stops it once it is', () => {
    const { target } = gestureOn();
    target.dispatchEvent(pointer('pointerdown', 'touch', 50, 50));
    const early = new TouchEvent('touchmove', { cancelable: true, bubbles: true });
    target.dispatchEvent(early);
    expect(early.defaultPrevented).toBe(false);

    vi.advanceTimersByTime(TOUCH_DELAY);
    const late = new TouchEvent('touchmove', { cancelable: true, bubbles: true });
    target.dispatchEvent(late);

    expect(late.defaultPrevented).toBe(true);
  });

  it('follows the finger once armed, and drops where it is lifted', () => {
    const { target, calls } = gestureOn();
    target.dispatchEvent(pointer('pointerdown', 'touch', 50, 50));
    vi.advanceTimersByTime(TOUCH_DELAY);

    target.dispatchEvent(pointer('pointermove', 'touch', 120, 90));
    target.dispatchEvent(pointer('pointerup', 'touch', 121, 91));

    expect(calls.move).toHaveBeenCalledWith({ x: 120, y: 90 });
    expect(calls.drop).toHaveBeenCalledWith({ x: 121, y: 91 });
  });

  it('is ended when the browser starts to scroll anyway, before and after', () => {
    const before = gestureOn();
    before.target.dispatchEvent(pointer('pointerdown', 'touch', 50, 50));
    before.target.dispatchEvent(pointer('pointercancel', 'touch', 50, 50));
    vi.advanceTimersByTime(2 * TOUCH_DELAY);
    expect(before.calls.start).not.toHaveBeenCalled();
    expect(before.calls.cancel).not.toHaveBeenCalled();

    const after = gestureOn();
    after.target.dispatchEvent(pointer('pointerdown', 'touch', 50, 50));
    vi.advanceTimersByTime(TOUCH_DELAY);
    after.target.dispatchEvent(pointer('pointercancel', 'touch', 50, 50));
    expect(after.calls.cancel).toHaveBeenCalledOnce();
  });

  it('keeps a long press from opening the menu of the browser', () => {
    const { target } = gestureOn();
    target.dispatchEvent(pointer('pointerdown', 'touch', 50, 50));
    vi.advanceTimersByTime(TOUCH_DELAY);

    const menu = new Event('contextmenu', { cancelable: true, bubbles: true });
    target.dispatchEvent(menu);

    expect(menu.defaultPrevented).toBe(true);
  });

  it('stops listening when it is let go of', () => {
    const { target, calls, gesture } = gestureOn();
    gesture.disconnect();

    target.dispatchEvent(pointer('pointerdown', 'touch', 50, 50));
    vi.advanceTimersByTime(TOUCH_DELAY);

    expect(calls.start).not.toHaveBeenCalled();
  });
});

describe('the drag in the open screen', () => {
  beforeEach(resetScreenTests);
  afterEach(cleanScreenTests);

  // A 480 px preview at its own size, so that the pixels of the page are those of the window.
  async function opened(pages?: Parameters<typeof salon>[0]) {
    const panel = await open(salon(pages));
    const stage = parts(panel).stage;
    const box = { left: 0, top: 0, width: 480, height: 480, right: 480, bottom: 480, x: 0, y: 0 };
    stage.shadowRoot!.querySelector('.stage')!.getBoundingClientRect = () => box as DOMRect;
    return panel;
  }

  // The middle of the cell of a place: (col, row) of the grid of 104 px, gutter 10, from (17, 97).
  const centre = (col: number, row: number) => ({
    x: 17 + col * 114 + 52,
    y: 97 + row * 114 + 52,
  });

  async function drag(
    panel: ZelligePanel,
    from: number,
    to: { x: number; y: number },
    drop = true,
  ) {
    const source = hit(panel, from);
    const box = source.style;
    const start = {
      x: (parseFloat(box.left) / 100) * 480 + 10,
      y: (parseFloat(box.top) / 100) * 480 + 10,
    };
    source.dispatchEvent(pointer('pointerdown', 'mouse', start.x, start.y));
    source.dispatchEvent(pointer('pointermove', 'mouse', start.x + 6, start.y));
    await settle(panel);
    // The pointer keeps its grip on the tile, 10 px from its corner.
    source.dispatchEvent(pointer('pointermove', 'mouse', to.x + 10 - 52, to.y + 10 - 52));
    await settle(panel);
    if (drop) {
      source.dispatchEvent(pointer('pointerup', 'mouse', to.x + 10 - 52, to.y + 10 - 52));
      await settle(panel);
    }
    return source;
  }

  const sides = (panel: ZelligePanel) => inside(parts(panel).root, 'zellige-ed-move').shadowRoot!;

  it('shows the four cases on the right, and says where the tile would go', async () => {
    const panel = await opened();

    await drag(panel, 0, centre(0, 2), false);

    const side = sides(panel);
    expect(words(side.querySelector('h2')!)).toBe('Move Desk lamp');
    expect(Array.from(side.querySelectorAll('li'), (item) => words(item))).toEqual([
      'A free place: the tile goes there.',
      'A tile of the same size: the two swap places.',
      'A tile of another size: refused, nothing moves.',
      'A tab of another page: the tile goes there if there is room.',
    ]);
    expect(words(side.querySelector('.note')!)).toBe('The other tiles never rearrange themselves.');
    expect(words(side.querySelector('.now')!)).toBe('Desk lamp will go to column 1, row 3.');
    expect(side.querySelector('li[aria-current="true"]')!.textContent).toContain('A free place');
    expect(server.writes).toEqual([]);
  });

  it('marks the place that is aimed at on the preview, and the tile that is lifted', async () => {
    const panel = await opened();

    await drag(panel, 0, centre(0, 2), false);

    const stage = parts(panel).stage.shadowRoot!;
    expect(stage.querySelector('.target')).not.toBeNull();
    expect(stage.querySelector('.target.refused')).toBeNull();
    expect(stage.querySelector('.ghost')).not.toBeNull();
    expect(stage.querySelectorAll('.hit.lifted')).toHaveLength(1);
  });

  it('puts the tile on a free place, and writes the screen', async () => {
    const panel = await opened();

    await drag(panel, 0, centre(0, 2));

    expect(lastWrite().pages[0]!.tiles[0]).toMatchObject({
      entity_id: 'light.desk',
      col: 0,
      row: 2,
    });
    expect(lastWrite().pages[0]!.tiles[1]).toMatchObject({
      entity_id: 'switch.plug',
      col: 1,
      row: 0,
    });
    expect(server.writes).toHaveLength(1);
    expect(parts(panel).stage.shadowRoot!.querySelector('.ghost')).toBeNull();
    expect(parts(panel).root.querySelector('zellige-ed-move')).toBeNull();
  });

  it('follows a pointer that goes fast: the tile is grabbed where it was pressed, not where the drag started', async () => {
    const panel = await opened([[tile('light.desk', 0, 0, 'small')]]);
    const source = hit(panel, 0);
    // One cell and a gutter to the right, in a single move: more than the distance to start.
    source.dispatchEvent(pointer('pointerdown', 'mouse', 69, 149));
    source.dispatchEvent(pointer('pointermove', 'mouse', 69 + 114, 149));
    source.dispatchEvent(pointer('pointerup', 'mouse', 69 + 114, 149));
    await settle(panel);

    expect(lastWrite().pages[0]!.tiles[0]).toMatchObject({ col: 1, row: 0 });
  });

  it('follows the pointer when the preview is shown smaller than 480 px, as on a phone', async () => {
    const panel = await opened([[tile('light.desk', 0, 0, 'small')]]);
    // Half size: a cell and a gutter are 57 px of the window.
    parts(panel).stage.shadowRoot!.querySelector('.stage')!.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 240, height: 240 }) as DOMRect;
    const source = hit(panel, 0);

    source.dispatchEvent(pointer('pointerdown', 'mouse', 35, 75));
    source.dispatchEvent(pointer('pointermove', 'mouse', 35 + 57, 75 + 114));
    source.dispatchEvent(pointer('pointerup', 'mouse', 35 + 57, 75 + 114));
    await settle(panel);

    expect(lastWrite().pages[0]!.tiles[0]).toMatchObject({ col: 1, row: 2 });
  });

  it('swaps two tiles of the same size, and says so', async () => {
    const panel = await opened([
      [tile('light.desk', 0, 0, 'small'), tile('switch.plug', 1, 0, 'small')],
    ]);

    await drag(panel, 0, centre(1, 0), false);
    expect(words(sides(panel).querySelector('.now')!)).toBe('Desk lamp and Plug will swap places.');

    await drag(panel, 0, centre(1, 0));

    expect(lastWrite().pages[0]!.tiles.map((one) => [one.entity_id, one.col])).toEqual([
      ['light.desk', 1],
      ['switch.plug', 0],
    ]);
  });

  it('refuses a tile of another size, says why, and writes nothing', async () => {
    const panel = await opened();

    await drag(panel, 0, centre(1, 0), false);
    const side = sides(panel);
    expect(words(side.querySelector('.now')!)).toBe(
      'Refused: Plug is not the same size as Desk lamp.',
    );
    expect(side.querySelector('.now.refused')).not.toBeNull();
    expect(side.querySelector('.drop')!.hasAttribute('disabled')).toBe(true);
    expect(parts(panel).stage.shadowRoot!.querySelector('.target.refused')).not.toBeNull();

    await drag(panel, 0, centre(1, 0));

    expect(server.writes).toEqual([]);
    // The move is over: the column gives the devices to add back.
    expect(parts(panel).root.querySelector('zellige-ed-move')).toBeNull();
    expect(inside<HTMLElement>(parts(panel).root, 'zellige-ed-devices').hidden).toBe(false);
  });

  it('puts the tile on another page when it is dropped on the tab of that page', async () => {
    const panel = await opened();
    const tabs = inside(parts(panel).root, 'zellige-ed-tabs');
    const second = tabs.shadowRoot!.querySelector('[data-page="1"]') as HTMLElement;
    second.getBoundingClientRect = () =>
      ({ left: 500, top: 10, right: 600, bottom: 50 }) as DOMRect;
    const source = hit(panel, 0);
    source.dispatchEvent(pointer('pointerdown', 'mouse', 30, 110));
    source.dispatchEvent(pointer('pointermove', 'mouse', 40, 110));
    await settle(panel);

    source.dispatchEvent(pointer('pointermove', 'mouse', 550, 30));
    await settle(panel);
    expect(second.classList.contains('hot')).toBe(true);
    expect(words(sides(panel).querySelector('.now')!)).toBe('Desk lamp will go to Salon 2.');
    source.dispatchEvent(pointer('pointerup', 'mouse', 550, 30));
    await settle(panel);

    const written = lastWrite();
    expect(written.pages[0]!.tiles.map((one) => one.entity_id)).toEqual(['switch.plug']);
    expect(written.pages[1]!.tiles.map((one) => one.entity_id)).toEqual([
      'cover.shutter',
      'light.desk',
    ]);
    expect(
      tabs.shadowRoot!.querySelector('[aria-selected="true"]')!.getAttribute('data-page'),
    ).toBe('1');
  });

  it('refuses the tab of a page that has no room for it', async () => {
    const full = Array.from({ length: 12 }, (_, at) =>
      tile(`switch.s${at}`, at % 4, Math.floor(at / 4), 'small'),
    );
    const panel = await opened([[tile('light.desk', 0, 0, 'small')], full]);
    const tabs = inside(parts(panel).root, 'zellige-ed-tabs');
    const second = tabs.shadowRoot!.querySelector('[data-page="1"]') as HTMLElement;
    second.getBoundingClientRect = () =>
      ({ left: 500, top: 10, right: 600, bottom: 50 }) as DOMRect;
    const source = hit(panel, 0);
    source.dispatchEvent(pointer('pointerdown', 'mouse', 30, 110));
    source.dispatchEvent(pointer('pointermove', 'mouse', 40, 110));
    source.dispatchEvent(pointer('pointermove', 'mouse', 550, 30));
    await settle(panel);

    expect(words(sides(panel).querySelector('.now')!)).toBe(
      'Refused: there is no room for Desk lamp on Salon 2.',
    );
    source.dispatchEvent(pointer('pointerup', 'mouse', 550, 30));
    await settle(panel);

    expect(server.writes).toEqual([]);
  });

  it('is ended by Escape: nothing moves, and it is said', async () => {
    const panel = await opened();
    await drag(panel, 0, centre(0, 2), false);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    hit(panel, 0).dispatchEvent(pointer('pointerup', 'mouse', 30, 300));
    await settle(panel);

    expect(server.writes).toEqual([]);
    expect(parts(panel).root.querySelector('zellige-ed-move')).toBeNull();
    expect(words(parts(panel).root.querySelector('[aria-live]')!)).toBe('Move cancelled.');
  });

  it('is ended by « Cancel the move », which is also the way out for a touch', async () => {
    const panel = await opened();
    await drag(panel, 0, centre(0, 2), false);

    (sides(panel).querySelector('.cancel') as HTMLButtonElement).click();
    await settle(panel);

    expect(parts(panel).root.querySelector('zellige-ed-move')).toBeNull();
    expect(server.writes).toEqual([]);
  });

  it('never commands a device, and a drag does not select the tile it ended on', async () => {
    const panel = await opened();

    await drag(panel, 0, centre(0, 2));
    hit(panel, 0).click();
    await settle(panel);

    expect(server.callService).not.toHaveBeenCalled();
    // The click that follows the drop is swallowed: the tile that was moved stays in front.
    expect(parts(panel).tile.querySelector('h2')!.textContent).toBe('Desk lamp');
  });

  it('writes the whole screen as a block, without the fields the editor does not show', async () => {
    const screen = salon();
    screen.header.third = 'sensor.co2';
    const panel = await open(screen);
    parts(panel).stage.shadowRoot!.querySelector('.stage')!.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 480, height: 480 }) as DOMRect;

    await drag(panel, 0, centre(0, 2));

    expect(lastWrite()).toMatchObject({ id: 'salon', header: { third: 'sensor.co2' } });
    expect(lastWrite().pages[1]).toEqual(screen.pages[1]);
  });
});
