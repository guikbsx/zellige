// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  openDashboard,
  openDashboardSettings,
  openWall,
  reloadPage,
  screenInAddress,
  wallAddress,
} from '../src/parent';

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

describe('« See on the panel » (R15)', () => {
  it('names the wall on one screen by a sub-path, which Home Assistant passes to the panel', () => {
    expect(wallAddress('living')).toBe('/zellige_wall/living');
  });

  it('writes an identifier safely into the address', () => {
    expect(wallAddress('a/b c?d')).toBe('/zellige_wall/a%2Fb%20c%3Fd');
  });

  it('opens that address in a window the size of a panel', () => {
    const open = vi.fn();
    vi.stubGlobal('window', { open });

    openWall('kitchen');

    expect(open).toHaveBeenCalledWith(
      '/zellige_wall/kitchen',
      'zellige-wall',
      'popup,width=480,height=480',
    );
  });

  it.each([
    ['square', 'zellige-wall', 'popup,width=480,height=480'],
    ['portrait', 'zellige-wall-portrait', 'popup,width=480,height=822'],
    ['landscape', 'zellige-wall-landscape', 'popup,width=708,height=480'],
    ['adaptive', 'zellige-wall-adaptive', 'popup,width=1024,height=768'],
  ] as const)(
    'gives a %s screen a window of its shape, which another shape does not take over',
    (format, name, features) => {
      const open = vi.fn();
      vi.stubGlobal('window', { open });

      openWall('kitchen', format);

      // A window of the same name keeps its size: one name by format.
      expect(open).toHaveBeenCalledWith('/zellige_wall/kitchen', name, features);
    },
  );

  it('says nothing and does nothing else: the wall is only looked at', () => {
    const open = vi.fn();
    vi.stubGlobal('window', { open, parent: { location: { reload: vi.fn() } } });

    openWall('kitchen');

    expect(open).toHaveBeenCalledOnce();
  });
});

describe('a dashboard of Home Assistant (specs/007, FR-032)', () => {
  it('is opened, and managed, in the page that holds the iframe', () => {
    const assign = vi.fn();
    const open = vi.fn();
    vi.stubGlobal('window', { open, parent: { location: { assign } } });

    openDashboard('zellige-salon');
    openDashboardSettings();

    expect(assign.mock.calls).toEqual([['/zellige-salon'], ['/config/lovelace/dashboards']]);
    expect(open).not.toHaveBeenCalled();
  });

  it('opens in a new window when the page around cannot be reached', () => {
    const open = vi.fn();
    vi.stubGlobal('window', {
      open,
      get parent(): never {
        throw new DOMException('Blocked a frame', 'SecurityError');
      },
    });

    openDashboard('zellige-salon');

    expect(open).toHaveBeenCalledWith('/zellige-salon', '_blank');
  });
});
