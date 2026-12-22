// @vitest-environment happy-dom
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cancelGestures, type Gestures, listen } from '@zellige/shared/draw/gestures';

function setup(withDrag = false) {
  const element = document.createElement('button');
  // A tile of 100 × 100 at the corner of the page.
  element.getBoundingClientRect = () => ({ top: 0, height: 100 }) as DOMRect;
  element.setPointerCapture = () => {};
  const gestures = {
    tap: vi.fn(),
    hold: vi.fn(),
    press: vi.fn(),
    ...(withDrag ? { drag: { move: vi.fn(), end: vi.fn(), cancel: vi.fn() } } : {}),
  } satisfies Gestures;
  const stop = listen(element, () => gestures);
  const fire = (type: string, x = 50, y = 50, extra: Record<string, unknown> = {}) => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, {
      clientX: x,
      clientY: y,
      pointerId: 1,
      button: 0,
      isPrimary: true,
      ...extra,
    });
    element.dispatchEvent(event);
    return event;
  };
  return { element, gestures, fire, stop };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('gestures', () => {
  it('taps when the finger lifts where it landed', () => {
    const { gestures, fire } = setup();

    fire('pointerdown');
    fire('pointermove', 55, 53);
    fire('pointerup', 55, 53);

    expect(gestures.tap).toHaveBeenCalledTimes(1);
    expect(gestures.press.mock.calls).toEqual([[true], [false]]);
  });

  it('does not tap once the finger has moved away', () => {
    const { gestures, fire } = setup();

    fire('pointerdown');
    fire('pointermove', 50, 62);
    fire('pointermove', 50, 50);
    fire('pointerup');

    expect(gestures.tap).not.toHaveBeenCalled();
    expect(gestures.hold).not.toHaveBeenCalled();
  });

  it('holds after 450 ms, and does not tap on release', () => {
    const { gestures, fire } = setup();

    fire('pointerdown');
    vi.advanceTimersByTime(449);
    expect(gestures.hold).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    fire('pointerup');

    expect(gestures.hold).toHaveBeenCalledTimes(1);
    expect(gestures.tap).not.toHaveBeenCalled();
  });

  it('forgets a gesture the browser cancels', () => {
    const { gestures, fire } = setup();

    fire('pointerdown');
    fire('pointercancel');
    vi.advanceTimersByTime(1000);
    fire('pointerup');

    expect(gestures.tap).not.toHaveBeenCalled();
    expect(gestures.hold).not.toHaveBeenCalled();
  });

  it('drags on a vertical move, by what the finger climbs past the dead zone', () => {
    const { gestures, fire } = setup(true);

    fire('pointerdown', 50, 80);
    fire('pointermove', 52, 60);
    fire('pointermove', 70, 16);
    fire('pointerup', 70, -20);

    // A tile 100 high: 64 climbed, 24 of them ignored.
    expect(gestures.drag!.move.mock.calls).toEqual([[0], [0.4]]);
    expect(gestures.drag!.end.mock.calls).toEqual([[0.76]]);
    expect(gestures.tap).not.toHaveBeenCalled();
  });

  it('counts a drag downwards the same way', () => {
    const { gestures, fire } = setup(true);

    fire('pointerdown', 50, 10);
    fire('pointermove', 50, 44);
    fire('pointerup', 50, 84);

    expect(gestures.drag!.move.mock.calls).toEqual([[-0.1]]);
    expect(gestures.drag!.end.mock.calls).toEqual([[-0.5]]);
  });

  it.each([12, 24])('hands a gauge nothing for a brush of %s px', (distance) => {
    const { gestures, fire } = setup(true);

    fire('pointerdown', 50, 30);
    fire('pointermove', 50, 30 - distance);
    fire('pointerup', 50, 30 - distance);

    expect(gestures.drag!.end.mock.calls).toEqual([[0]]);
    expect(gestures.tap).not.toHaveBeenCalled();
  });

  it('leaves a horizontal move to the page', () => {
    const { gestures, fire } = setup(true);

    fire('pointerdown');
    fire('pointermove', 80, 54);
    fire('pointermove', 80, 10);
    fire('pointerup', 80, 10);

    expect(gestures.drag!.move).not.toHaveBeenCalled();
    expect(gestures.drag!.end).not.toHaveBeenCalled();
    expect(gestures.tap).not.toHaveBeenCalled();
  });

  it('gives up a drag the browser cancels', () => {
    const { gestures, fire } = setup(true);

    fire('pointerdown', 50, 80);
    fire('pointermove', 50, 40);
    fire('pointercancel');

    expect(gestures.drag!.cancel).toHaveBeenCalledTimes(1);
    expect(gestures.drag!.end).not.toHaveBeenCalled();
  });

  it('ignores a second finger and other mouse buttons', () => {
    const { gestures, fire } = setup();

    fire('pointerdown', 50, 50, { button: 2 });
    fire('pointerup');
    fire('pointerdown', 50, 50, { isPrimary: false });
    fire('pointerup');

    expect(gestures.tap).not.toHaveBeenCalled();
  });

  it('taps from the keyboard, not twice after a finger', () => {
    const { element, gestures, fire } = setup();

    element.click();
    expect(gestures.tap).toHaveBeenCalledTimes(1);

    fire('pointerdown');
    fire('pointerup');
    element.dispatchEvent(new MouseEvent('click', { detail: 1 }));
    expect(gestures.tap).toHaveBeenCalledTimes(2);
  });

  it('leaves no focus ring behind a finger', () => {
    const { element, fire } = setup();
    document.body.append(element);
    element.focus();

    fire('pointerdown');
    fire('pointerup');

    expect(document.activeElement).not.toBe(element);
    element.remove();
  });

  it('keeps the menu of a long press away', () => {
    const { fire } = setup();

    expect(fire('contextmenu').defaultPrevented).toBe(true);
  });

  it('stops listening', () => {
    const { gestures, fire, stop } = setup();

    stop();
    fire('pointerdown');
    fire('pointerup');

    expect(gestures.tap).not.toHaveBeenCalled();
  });
});

describe('cancelling the gestures in progress', () => {
  it('lets go of a finger that is down: no tap, no hold', () => {
    const { gestures, fire } = setup();

    fire('pointerdown');
    cancelGestures();
    vi.advanceTimersByTime(1000);
    fire('pointerup');

    expect(gestures.hold).not.toHaveBeenCalled();
    expect(gestures.tap).not.toHaveBeenCalled();
    expect(gestures.press.mock.calls).toEqual([[true], [false]]);
  });

  it('cancels the drag of a gauge instead of ending it', () => {
    const { gestures, fire } = setup(true);

    fire('pointerdown', 50, 80);
    fire('pointermove', 50, 20);
    cancelGestures();
    fire('pointerup', 50, 20);

    expect(gestures.drag!.cancel).toHaveBeenCalledTimes(1);
    expect(gestures.drag!.end).not.toHaveBeenCalled();
  });

  it('leaves the next finger alone', () => {
    const { gestures, fire } = setup();
    fire('pointerdown');
    cancelGestures();

    fire('pointerdown');
    fire('pointerup');

    expect(gestures.tap).toHaveBeenCalledTimes(1);
  });

  it('forgets the elements that stopped listening', () => {
    const { gestures, fire, stop } = setup();
    fire('pointerdown');
    stop();

    expect(() => cancelGestures()).not.toThrow();
    expect(gestures.tap).not.toHaveBeenCalled();
  });
});
