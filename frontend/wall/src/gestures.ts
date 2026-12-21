// Tap, long press and drag on pointer events, without a library (research.md,
// R13).

export const HOLD_AFTER = 450;

/** A finger that moves further than this does not tap (FR-010). */
export const MOVE_SLOP = 8;

export interface Gestures {
  tap: () => void;
  hold: () => void;
  press: (pressed: boolean) => void;
  /** On a tile with a gauge. `at` goes from 0, its bottom, to 1, its top. */
  drag?: { move: (at: number) => void; end: (at: number) => void; cancel: () => void };
}

interface Finger {
  id: number;
  x: number;
  y: number;
  moved: boolean;
  held: boolean;
  drag: Gestures['drag'];
  timer: ReturnType<typeof setTimeout>;
}

export function listen(element: HTMLElement, gestures: () => Gestures): () => void {
  let finger: Finger | undefined;

  const at = (event: PointerEvent) => {
    const { top, height } = element.getBoundingClientRect();
    return Math.min(1, Math.max(0, 1 - (event.clientY - top) / height));
  };

  const release = () => {
    clearTimeout(finger?.timer);
    finger = undefined;
    gestures().press(false);
    // Chrome 67 cannot tell a finger from the keyboard: no ring is left behind.
    element.blur();
  };

  const on: Record<string, (event: PointerEvent & MouseEvent) => void> = {
    pointerdown: (event) => {
      if (finger || event.button > 0 || event.isPrimary === false) return;
      // The gesture stays with the tile when the finger leaves it.
      element.setPointerCapture?.(event.pointerId);
      finger = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        moved: false,
        held: false,
        drag: undefined,
        timer: setTimeout(() => {
          finger!.held = true;
          gestures().press(false);
          gestures().hold();
        }, HOLD_AFTER),
      };
      gestures().press(true);
    },
    pointermove: (event) => {
      if (finger?.id !== event.pointerId || finger.held) return;
      const dx = event.clientX - finger.x;
      const dy = event.clientY - finger.y;
      if (!finger.moved && Math.hypot(dx, dy) > MOVE_SLOP) {
        finger.moved = true;
        clearTimeout(finger.timer);
        gestures().press(false);
        // The first direction decides between the gauge and the page.
        if (Math.abs(dy) > Math.abs(dx)) finger.drag = gestures().drag;
      }
      finger.drag?.move(at(event));
    },
    pointerup: (event) => {
      if (finger?.id !== event.pointerId) return;
      const { moved, held, drag } = finger;
      release();
      if (drag) drag.end(at(event));
      else if (!moved && !held) gestures().tap();
    },
    pointercancel: (event) => {
      if (finger?.id !== event.pointerId) return;
      const { drag } = finger;
      release();
      drag?.cancel();
    },
    // A finger or a mouse was already heard: this is the keyboard.
    click: (event) => {
      if (event.detail === 0) gestures().tap();
    },
    contextmenu: (event) => event.preventDefault(),
  };

  for (const [type, handler] of Object.entries(on)) {
    element.addEventListener(type, handler as EventListener);
  }
  return () => {
    clearTimeout(finger?.timer);
    finger = undefined;
    for (const [type, handler] of Object.entries(on)) {
      element.removeEventListener(type, handler as EventListener);
    }
  };
}
