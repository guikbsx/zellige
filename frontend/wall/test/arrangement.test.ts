import { describe, expect, it } from 'vitest';

import { arrange, lastPosition } from '../src/arrangement';

describe('the room of the pages', () => {
  it('draws one page as big as the smaller side allows', () => {
    expect(arrange(480, 480, 1)).toEqual({ across: 1, down: 1, scale: 1 });
    expect(arrange(720, 720, 3)).toEqual({ across: 1, down: 1, scale: 1.5 });
    expect(arrange(1280, 800, 1)).toEqual({ across: 1, down: 1, scale: 800 / 480 });
  });

  it('keeps a square on one page, however many there are', () => {
    expect(arrange(720, 720, 2)).toMatchObject({ across: 1, down: 1, scale: 1.5 });
  });

  it('puts two pages side by side on a wide panel', () => {
    expect(arrange(1280, 800, 2)).toEqual({ across: 2, down: 1, scale: 1280 / 960 });
    expect(arrange(1280, 800, 5)).toMatchObject({ across: 2, down: 1 });
    expect(arrange(1024, 600, 3)).toMatchObject({ across: 2, down: 1 });
  });

  it('puts two pages one under the other on a tall panel, when there are no more', () => {
    expect(arrange(480, 854, 2)).toEqual({ across: 1, down: 2, scale: 854 / 960 });
    expect(arrange(480, 854, 3)).toMatchObject({ across: 1, down: 1, scale: 1 });
  });

  it('does not shrink the pages for a panel that is only a little long', () => {
    // 1000 × 800: two pages would be drawn at 1.04 where one is at 1.67.
    expect(arrange(1000, 800, 2)).toMatchObject({ across: 1, down: 1 });
    expect(arrange(800, 480, 2)).toMatchObject({ across: 2, down: 1 });
  });

  it('draws a screen of a single page alone, centred, on any panel', () => {
    expect(arrange(1280, 800, 1)).toMatchObject({ across: 1, down: 1 });
    expect(arrange(480, 854, 1)).toMatchObject({ across: 1, down: 1 });
  });

  it('does not divide by nothing before the panel has been measured', () => {
    expect(arrange(0, 0, 2)).toEqual({ across: 1, down: 1, scale: 0 });
  });
});

describe('how far the pages slide', () => {
  it('stops when the last page is in sight', () => {
    expect(lastPosition(5, { across: 1, down: 1, scale: 1 })).toBe(4);
    expect(lastPosition(5, { across: 2, down: 1, scale: 1 })).toBe(3);
    expect(lastPosition(2, { across: 2, down: 1, scale: 1 })).toBe(0);
    expect(lastPosition(2, { across: 1, down: 2, scale: 1 })).toBe(0);
    expect(lastPosition(0, { across: 1, down: 1, scale: 1 })).toBe(0);
  });
});
