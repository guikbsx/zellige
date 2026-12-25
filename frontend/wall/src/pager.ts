// The swipe from one page to the next, on pointer events (FR-019). A finger
// that goes up or down belongs to a gauge, never to the pages.
import { onCancelGestures } from '@zellige/shared/draw/gestures';

/** How far a finger goes before it is told whether it swipes. */
export const SWIPE_SLOP = 10;

/** Past this fraction of the page, letting go turns it. */
const TURN_AT = 0.2;

/** A quick flick turns the page after a shorter way (pixels per millisecond). */
const FLICK = 0.45;

/** Past the first and the last page, the pages follow the finger this much. */
const RESIST = 0.3;

export interface PagerHost {
  /** Nothing to swipe when there is one page, a full screen is open, and so on. */
  enabled: () => boolean;
  count: () => number;
  index: () => number;
  /** How far a page is dragged, in pixels; the width of the element when there is one in sight. */
  pageWidth?: () => number;
  /** While the finger moves: where the pages stand, in pages (1.4 lies between the second and the third). */
  follow: (position: number) => void;
  /** The finger lets go: the page the pages settle on. */
  settle: (index: number) => void;
}

interface Finger {
  id: number;
  x: number;
  y: number;
  at: number;
  axis: 'x' | 'y' | undefined;
  /** The way the pages have been dragged, in pages. */
  moved: number;
}

export function swipe(element: HTMLElement, host: PagerHost): () => void {
  let finger: Finger | undefined;

  const width = () => host.pageWidth?.() || element.getBoundingClientRect().width || 480;

  // Beyond the ends, the pages give way less and less.
  const position = (fraction: number) => {
    const last = host.count() - 1;
    const wanted = host.index() - fraction;
    if (wanted < 0) return wanted * RESIST;
    if (wanted > last) return last + (wanted - last) * RESIST;
    return wanted;
  };

  // A long press on a tile opens a full screen, or the list of screens, with the finger still
  // down: from there the finger belongs to what opened, and the pages go back where they stood.
  const lost = () => {
    if (host.enabled()) return false;
    const dragged = finger?.axis === 'x';
    finger = undefined;
    if (dragged) host.settle(host.index());
    return true;
  };

  const on: Record<string, (event: PointerEvent & KeyboardEvent) => void> = {
    pointerdown: (event) => {
      if (finger || event.button > 0 || event.isPrimary === false || !host.enabled()) return;
      // A bar with more than it shows scrolls under the finger: the page stays.
      const row = (event.target as Element | null)?.closest?.('.row');
      if (row && row.scrollWidth > row.clientWidth) return;
      finger = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        at: Date.now(),
        axis: undefined,
        moved: 0,
      };
    },
    pointermove: (event) => {
      if (finger?.id !== event.pointerId || lost()) return;
      const dx = event.clientX - finger.x;
      const dy = event.clientY - finger.y;
      if (!finger.axis && Math.hypot(dx, dy) > SWIPE_SLOP) {
        finger.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      }
      if (finger.axis !== 'x') return;
      finger.moved = dx / width();
      host.follow(position(finger.moved));
    },
    pointerup: (event) => {
      if (finger?.id !== event.pointerId || lost()) return;
      const { axis, moved, x, at } = finger;
      finger = undefined;
      if (axis !== 'x') return;
      const speed = (x - event.clientX) / Math.max(1, Date.now() - at);
      const last = host.count() - 1;
      const index = host.index();
      // Dragged to the left: the next page.
      const turn = moved < -TURN_AT || (speed > FLICK && moved < 0);
      const back = moved > TURN_AT || (speed < -FLICK && moved > 0);
      host.settle(Math.min(last, Math.max(0, index + (turn ? 1 : 0) - (back ? 1 : 0))));
    },
    pointercancel: (event) => {
      if (finger?.id !== event.pointerId) return;
      const { axis } = finger;
      finger = undefined;
      if (axis === 'x') host.settle(host.index());
    },
    keydown: (event) => {
      // An arrow that already moved a gauge turns no page.
      if (event.defaultPrevented || !host.enabled()) return;
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      const index = Math.min(host.count() - 1, Math.max(0, host.index() + step));
      if (step && index !== host.index()) host.settle(index);
    },
  };

  for (const [type, handler] of Object.entries(on)) {
    element.addEventListener(type, handler as EventListener);
  }
  // An alert comes in front: the pages go back where they stood.
  const forget = onCancelGestures(() => {
    const dragged = finger?.axis === 'x';
    finger = undefined;
    if (dragged) host.settle(host.index());
  });
  return () => {
    forget();
    finger = undefined;
    for (const [type, handler] of Object.entries(on)) {
      element.removeEventListener(type, handler as EventListener);
    }
  };
}
