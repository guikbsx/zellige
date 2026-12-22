// Tap, long press and drag on pointer events, without a library (research.md,
// R13).

export const HOLD_AFTER = 450;

/** A finger that moves further than this does not tap (FR-010). */
export const MOVE_SLOP = 8;

/** A gauge ignores this first stretch of a drag: a brush changes nothing. */
export const DRAG_SLOP = 24;

const running = new Set<() => void>();

/**
 * Let go of every finger that is down, as if it had been lifted off the glass:
 * nothing is sent. An alert comes in front of whatever the person was doing, and
 * the finger that was on a gauge must not finish a command the alert hides
 * (specification, edge cases).
 */
export function cancelGestures() {
  running.forEach((cancel) => cancel());
}

/** How many gestures are listening: what is not given back here stays in memory (tests). */
export const listening = () => running.size;

/** For a gesture that is not made of taps: it settles back when the others are cancelled. */
export function onCancelGestures(cancel: () => void): () => void {
  running.add(cancel);
  return () => running.delete(cancel);
}

export interface Gestures {
  tap: () => void;
  /** Without one, a finger may rest as long as it likes: it is still a tap. */
  hold?: () => void;
  press: (pressed: boolean) => void;
  /**
   * On a tile with a gauge. `by` is how far the finger has climbed past
   * DRAG_SLOP, in heights of the tile: negative on the way down.
   */
  drag?: { move: (by: number) => void; end: (by: number) => void; cancel: () => void };
}

interface Finger {
  id: number;
  x: number;
  y: number;
  moved: boolean;
  held: boolean;
  drag: Gestures['drag'];
  timer: ReturnType<typeof setTimeout> | undefined;
}

export function listen(element: HTMLElement, gestures: () => Gestures): () => void {
  let finger: Finger | undefined;

  const climbed = (from: number, event: PointerEvent) => {
    const up = from - event.clientY;
    const past = Math.max(0, Math.abs(up) - DRAG_SLOP);
    return (Math.sign(up) * past) / element.getBoundingClientRect().height;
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
        timer: gestures().hold
          ? setTimeout(() => {
              finger!.held = true;
              gestures().press(false);
              gestures().hold?.();
            }, HOLD_AFTER)
          : undefined,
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
      finger.drag?.move(climbed(finger.y, event));
    },
    pointerup: (event) => {
      if (finger?.id !== event.pointerId) return;
      const { moved, held, drag, y } = finger;
      release();
      if (drag) drag.end(climbed(y, event));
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
  const forget = onCancelGestures(() => {
    if (!finger) return;
    const { drag, id } = finger;
    release();
    if (element.hasPointerCapture?.(id)) element.releasePointerCapture(id);
    drag?.cancel();
  });
  return () => {
    forget();
    clearTimeout(finger?.timer);
    finger = undefined;
    for (const [type, handler] of Object.entries(on)) {
      element.removeEventListener(type, handler as EventListener);
    }
  };
}
