// The drag of a tile, on the pointer events of the browser (research.md, R17, R23): no HTML
// drag and drop, which does not work with a finger on many phones and says nothing to a screen
// reader, and no library. It only tells when a drag starts, where the pointer goes and how it
// ends; the grid and its rules are somewhere else. Each gesture has a way without dragging
// (`keys.ts`), so nothing here is the only road.

/** A point of the screen, in pixels of the window. */
export interface Point {
  x: number;
  y: number;
}

/** A mouse starts to drag after this many pixels. */
export const MOUSE_DISTANCE = 4;

/** A finger starts to drag after this long without moving more than `TOUCH_DISTANCE`. */
export const TOUCH_DELAY = 450;

export const TOUCH_DISTANCE = 8;

export interface DragHandlers {
  /** Which tile a press lands on: its place in the page, or nothing when it is not one. */
  grab(target: EventTarget | null): number | undefined;
  start(index: number, at: Point): void;
  move(at: Point): void;
  /** The pointer was released: where. */
  drop(at: Point): void;
  /** Escape, or the browser took the gesture (the page scrolls, a call comes in). */
  cancel(): void;
}

interface Press {
  id: number;
  index: number;
  from: Point;
  last: Point;
  touch: boolean;
  timer: ReturnType<typeof setTimeout> | undefined;
}

const pointOf = (event: PointerEvent): Point => ({ x: event.clientX, y: event.clientY });

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export class DragGesture {
  private press: Press | undefined;

  private armed = false;

  /** The click that follows a drag must not select the tile it ended on. */
  private swallow = false;

  constructor(
    private readonly host: HTMLElement,
    private readonly handlers: DragHandlers,
  ) {
    host.addEventListener('pointerdown', this.down);
    host.addEventListener('pointermove', this.move);
    host.addEventListener('pointerup', this.up);
    host.addEventListener('pointercancel', this.lost);
    // Once armed, the page must not scroll under the finger: only a listener that is not
    // passive may say so.
    host.addEventListener('touchmove', this.scroll, { passive: false });
    host.addEventListener('click', this.click, true);
    host.addEventListener('contextmenu', this.menu);
  }

  /** Whether a drag is on, so that the page can show it. */
  get dragging(): boolean {
    return this.armed;
  }

  disconnect() {
    this.host.removeEventListener('pointerdown', this.down);
    this.host.removeEventListener('pointermove', this.move);
    this.host.removeEventListener('pointerup', this.up);
    this.host.removeEventListener('pointercancel', this.lost);
    this.host.removeEventListener('touchmove', this.scroll);
    this.host.removeEventListener('click', this.click, true);
    this.host.removeEventListener('contextmenu', this.menu);
    this.end();
  }

  /** Stops without telling anyone: the page that holds the drag has ended it itself. */
  abandon() {
    this.end();
  }

  private readonly down = (event: PointerEvent) => {
    if (this.press) return;
    // A mouse drags with its main button only.
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const index = this.handlers.grab(event.target);
    if (index === undefined) return;
    this.swallow = false;
    const touch = event.pointerType === 'touch';
    const press: Press = {
      id: event.pointerId,
      index,
      from: pointOf(event),
      last: pointOf(event),
      touch,
      timer: undefined,
    };
    this.press = press;
    // Before the delay a finger only scrolls: the drag needs a press that stays.
    if (touch) press.timer = setTimeout(() => this.arm(press), TOUCH_DELAY);
  };

  private readonly move = (event: PointerEvent) => {
    const { press } = this;
    if (!press || event.pointerId !== press.id) return;
    const at = pointOf(event);
    press.last = at;
    if (this.armed) {
      event.preventDefault();
      this.handlers.move(at);
      return;
    }
    const far = distance(at, press.from);
    if (press.touch) {
      // The finger left before the delay: it is a scroll, the browser takes it from here.
      if (far > TOUCH_DISTANCE) this.end();
      return;
    }
    if (far >= MOUSE_DISTANCE) this.arm(press);
  };

  private readonly up = (event: PointerEvent) => {
    const { press } = this;
    if (!press || event.pointerId !== press.id) return;
    const was = this.armed;
    this.end();
    if (!was) return;
    this.swallow = true;
    // No click may come if the pointer left the tile: do not keep swallowing the next one.
    setTimeout(() => {
      this.swallow = false;
    }, 0);
    this.handlers.drop(pointOf(event));
  };

  private readonly lost = (event: PointerEvent) => {
    const { press } = this;
    if (!press || event.pointerId !== press.id) return;
    const was = this.armed;
    this.end();
    if (was) this.handlers.cancel();
  };

  private readonly scroll = (event: TouchEvent) => {
    if (this.armed && event.cancelable) event.preventDefault();
  };

  private readonly click = (event: Event) => {
    if (!this.swallow) return;
    this.swallow = false;
    event.stopPropagation();
    event.preventDefault();
  };

  private readonly menu = (event: Event) => {
    // A long press on a phone opens a menu of the browser over the drag.
    if (this.press) event.preventDefault();
  };

  private readonly key = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !this.armed) return;
    event.preventDefault();
    this.end();
    this.handlers.cancel();
  };

  private arm(press: Press) {
    if (this.press !== press || this.armed) return;
    this.armed = true;
    clearTimeout(press.timer);
    try {
      this.host.setPointerCapture(press.id);
    } catch {
      // A pointer that is gone, or a page that has no capture: the drag goes on without it.
    }
    document.addEventListener('keydown', this.key);
    // The tile is grabbed where the press was, and then follows the pointer to where it is.
    this.handlers.start(press.index, press.from);
    if (press.last.x !== press.from.x || press.last.y !== press.from.y) {
      this.handlers.move(press.last);
    }
  }

  private end() {
    const { press } = this;
    if (press) {
      clearTimeout(press.timer);
      try {
        this.host.releasePointerCapture(press.id);
      } catch {
        // Nothing was captured.
      }
    }
    this.press = undefined;
    this.armed = false;
    document.removeEventListener('keydown', this.key);
  }
}
