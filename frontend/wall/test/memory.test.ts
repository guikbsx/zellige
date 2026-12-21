// @vitest-environment happy-dom
// What a panel remembers: the screen it chose, in its own browser (FR-026).
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CHOSEN_SCREEN, ScreenMemory } from '../src/memory';

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('the memory of the screen', () => {
  it('keeps what it is told, in the browser', () => {
    const memory = new ScreenMemory();
    expect(memory.read()).toBeNull();

    memory.write('kitchen');

    expect(localStorage.getItem(CHOSEN_SCREEN)).toBe('kitchen');
    expect(new ScreenMemory().read()).toBe('kitchen');
  });

  it('keeps the choice made here, over an older one it could not replace', () => {
    // A kiosk browser that reads its storage but cannot write to it.
    localStorage.setItem(CHOSEN_SCREEN, 'living');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    const memory = new ScreenMemory();

    memory.write('kitchen');

    expect(memory.read()).toBe('kitchen');
  });

  it('keeps the choice when the storage is turned off', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('off');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('off');
    });
    const memory = new ScreenMemory();
    expect(memory.read()).toBeNull();

    memory.write('kitchen');

    expect(memory.read()).toBe('kitchen');
  });
});
