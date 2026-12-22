// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { reloadPage, screenInAddress } from '../src/parent';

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

describe('the screen in the address of the page around the iframe', () => {
  const addressed = (parent: { location: { search: string } } | 'refuses' | undefined, own = '') =>
    vi.stubGlobal('window', {
      location: { search: own },
      get parent() {
        if (parent === 'refuses') throw new DOMException('Blocked a frame', 'SecurityError');
        return parent;
      },
    });

  it('reads it in the address of the page of Home Assistant that holds the panel', () => {
    addressed({ location: { search: '?screen=kitchen' } }, '?screen=living');

    expect(screenInAddress()).toBe('kitchen');
  });

  it('reads it among other parameters', () => {
    addressed({ location: { search: '?kiosk=1&screen=kitchen&theme=dark' } });

    expect(screenInAddress()).toBe('kitchen');
  });

  it('is null when the address names none, or names an empty one', () => {
    addressed({ location: { search: '' } });
    expect(screenInAddress()).toBeNull();

    addressed({ location: { search: '?screen=' } });
    expect(screenInAddress()).toBeNull();

    addressed({ location: { search: '?other=kitchen' } });
    expect(screenInAddress()).toBeNull();
  });

  it('reads its own address when the one around it is of another origin', () => {
    addressed('refuses', '?screen=living');

    expect(screenInAddress()).toBe('living');
  });

  it('reads its own address when it is a page of its own', () => {
    addressed(undefined, '?screen=living');

    expect(screenInAddress()).toBe('living');
  });
});
