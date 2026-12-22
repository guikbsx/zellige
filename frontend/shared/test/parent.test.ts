// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { reloadPage } from '../src/parent';

afterEach(() => vi.unstubAllGlobals());

// happy-dom has no page around the page, and does not reload: stand in for both.
function around(parent: { location: { reload: () => void } } | 'refuses', own = vi.fn()) {
  const window = {
    location: { reload: own },
    get parent() {
      if (parent === 'refuses') throw new DOMException('Blocked a frame', 'SecurityError');
      return parent;
    },
  };
  vi.stubGlobal('window', window);
  return own;
}

describe('the page around the iframe (B-24)', () => {
  it('reloads the page of Home Assistant that holds the panel', () => {
    const reload = vi.fn();
    const own = around({ location: { reload } });

    reloadPage();

    expect(reload).toHaveBeenCalledOnce();
    expect(own).not.toHaveBeenCalled();
  });

  it('reloads its own page when the one around it is of another origin', () => {
    const own = around('refuses');

    reloadPage();

    expect(own).toHaveBeenCalledOnce();
  });

  it('reloads its own page when it is a page of its own', () => {
    const own = vi.fn();
    vi.stubGlobal('window', { location: { reload: own }, parent: undefined });

    reloadPage();

    expect(own).toHaveBeenCalledOnce();
  });
});
