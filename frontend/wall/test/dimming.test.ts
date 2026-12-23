// @vitest-environment happy-dom
// The wall that an automation dims (tasks.md, T187; research.md, R21): a veil over everything,
// never so dense that the time stops reading, drawn only for the screen the panel was given,
// and still when the panel is asleep.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { contrast, mix, parseColor, type Rgb } from '@zellige/shared/theme/accent';
import { DEFAULT_COLOR, themeTokens } from '@zellige/shared/theme';
import type { Layout, Screen } from '@zellige/shared/layout';

import { MAX_VEIL, veilOpacity } from '../src/dimming';
import { sleepStyles } from '../src/sleep';
import { wallStyles } from '../src/styles';
import { ZelligeWall } from '../src/zellige-wall';
import { fakeHass } from './fake';
import { layout, mountWall } from './mount';

vi.mock('@zellige/shared/parent', () => ({ reloadPage: vi.fn(), screenInAddress: () => null }));

const rgb = (color: string): Rgb => parseColor(color)!;
const veiled = (color: string, opacity: number) => mix(rgb(color), [0, 0, 0], opacity);

const veil = (wall: ZelligeWall) => wall.style.getPropertyValue('--veil');

/** What Home Assistant puts on the element of a panel, besides `hass` (B-02). */
function likeHomeAssistant(wall: ZelligeWall) {
  wall.narrow = false;
  wall.route = { prefix: '/zellige_wall', path: '' };
  wall.panel = { config: { version: '0.0.0' } };
}

const levels = async (shown: Awaited<ReturnType<typeof mountWall>>, byScreen: object) => {
  shown.feeds['zellige/display/subscribe']!({ levels: byScreen });
  await shown.settle();
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2027-01-04T10:04:00Z'));
  localStorage.clear();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('how dense the veil is', () => {
  it('is nothing at 100, the most it is allowed at 0, and in proportion between', () => {
    expect(veilOpacity(100)).toBe(0);
    expect(veilOpacity(0)).toBe(MAX_VEIL);
    expect(veilOpacity(50)).toBeCloseTo(MAX_VEIL / 2, 3);
    expect(veilOpacity(30)).toBeGreaterThan(veilOpacity(60));
  });

  it('stays in range whatever it is given, and is nothing when it is given nothing', () => {
    expect(veilOpacity(250)).toBe(0);
    expect(veilOpacity(-40)).toBe(MAX_VEIL);
    expect(veilOpacity(undefined)).toBe(0);
    expect(veilOpacity(Number.NaN)).toBe(0);
  });
});

describe('what stays readable under the densest veil', () => {
  it('is the time of the dark screen at 4.5 to 1, and its other lines at 3 to 1', () => {
    const css = sleepStyles.cssText;
    const colorOf = (selector: string) =>
      new RegExp(`${selector}\\s*{[^}]*?\\bcolor:\\s*(#[0-9a-f]{6})`, 'i').exec(css)![1]!;
    const ground = veiled('#000000', MAX_VEIL);

    expect(contrast(veiled(colorOf('\\.sleep'), MAX_VEIL), ground)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(veiled(colorOf('\\.sleep-date'), MAX_VEIL), ground)).toBeGreaterThanOrEqual(3);
    expect(contrast(veiled(colorOf('\\.sleep-line'), MAX_VEIL), ground)).toBeGreaterThanOrEqual(3);
  });

  it.each([false, true])(
    'is the text of the pages, in the light and the dark (dark: %s)',
    (dark) => {
      const tokens = themeTokens(dark, '#FFE14D');
      const read = (text: string, ground: string) =>
        contrast(veiled(tokens[text]!, MAX_VEIL), veiled(tokens[ground]!, MAX_VEIL));

      for (const ground of ['--tile', '--paper']) {
        expect(read('--ink', ground)).toBeGreaterThanOrEqual(4.5);
        expect(read('--sub', ground)).toBeGreaterThanOrEqual(3);
      }
    },
  );

  it.each([false, true])(
    'is the text on the colour of the installation, by default (dark: %s)',
    (dark) => {
      const tokens = themeTokens(dark, DEFAULT_COLOR);

      expect(
        contrast(veiled(tokens['--on-accent']!, MAX_VEIL), veiled(tokens['--accent']!, MAX_VEIL)),
      ).toBeGreaterThanOrEqual(4.5);
    },
  );
});

describe('the veil on the wall', () => {
  it('is drawn over everything and lets the touches through, with no blur', () => {
    const css = wallStyles.cssText;
    const rule = /:host::after\s*{([^}]*)}/.exec(css)![1]!;

    expect(rule).toContain('pointer-events: none');
    expect(rule).toContain('opacity: var(--veil, 0)');
    expect(rule).toMatch(/z-index:\s*100/);
    expect(css).not.toMatch(/blur\(/);
    expect(css).not.toMatch(/\binset\s*:/);
  });

  it('is cut under reduced motion: it changes at once', () => {
    const css = wallStyles.cssText.replace(/\s+/g, ' ');

    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{ :host::after \{[^}]*transition: none/,
    );
  });

  it('follows the level of the screen the panel was given', async () => {
    const shown = await mountWall([], []);
    likeHomeAssistant(shown.wall);
    await shown.settle();
    expect(veil(shown.wall)).toBe('');

    await levels(shown, { living: 40 });
    expect(veil(shown.wall)).toBe(String(veilOpacity(40)));

    await levels(shown, { living: 100 });
    expect(veil(shown.wall)).toBe('0');

    await levels(shown, {});
    expect(veil(shown.wall)).toBe('0');
  });

  it('is not made by the level of another screen', async () => {
    const shown = await mountWall([], []);

    await levels(shown, { kitchen: 0 });

    expect(veil(shown.wall)).toBe('');
  });

  it('stays the one of its own screen when the panel visits another room', async () => {
    const shown = await mountWall([], []);
    await levels(shown, { living: 0, kitchen: 100 });
    await shown.send({
      ...layout([]),
      screens: [
        ...layout([]).screens,
        { ...layout([]).screens[0]!, id: 'kitchen', name: 'Kitchen' },
      ],
    });
    (shown.wall as unknown as { visit(id: string): void }).visit('kitchen');
    await shown.settle();
    expect(shown.wall.shadowRoot!.querySelector('.view:not(.recede) h1')!.textContent).toBe(
      'Kitchen',
    );

    expect(veil(shown.wall)).toBe(String(veilOpacity(0)));
  });

  it('is drawn on the dark screen as well', async () => {
    const shown = await mountWall([], []);
    await levels(shown, { living: 20 });

    await vi.advanceTimersByTimeAsync(61_000);
    await shown.settle();

    expect(shown.wall.shadowRoot!.querySelector('.sleep')).not.toBeNull();
    expect(veil(shown.wall)).toBe(String(veilOpacity(20)));
  });

  it('is not drawn on a window opened on the address of a screen: it is a look', async () => {
    const feeds: Record<string, (event: unknown) => void> = {};
    const { hass } = fakeHass(
      {},
      {
        language: 'en',
        connection: {
          subscribeMessage: async (callback, message) => {
            feeds[message.type] = callback as (event: unknown) => void;
            return () => {};
          },
        },
      },
    );
    localStorage.setItem('zellige.wall.screen', 'living');
    const wall = new ZelligeWall();
    wall.hass = hass;
    wall.route = { prefix: '/zellige_wall', path: '/living' };
    document.body.append(wall);
    await vi.advanceTimersByTimeAsync(0);
    const screen = { id: 'living', name: 'Living room' } as Screen;
    feeds['zellige/layout/subscribe']!({
      layout: {
        screens: [
          { ...screen, pages: [{ tiles: [] }], header: {}, sleep_after: 60, mode: 'light' },
        ],
        home: { weather: null, tiles: [] },
        settings: { color: '#FFE14D', icons: 'zellige' },
      } as unknown as Layout,
      wall: 'abc',
    });
    feeds['zellige/display/subscribe']!({ levels: { living: 0 } });
    await vi.advanceTimersByTimeAsync(0);
    await wall.updateComplete;

    expect(wall.openedByAddress).toBe(true);
    expect(veil(wall)).toBe('');
  });

  it('follows the level without Home Assistant touching anything else of the element', async () => {
    const shown = await mountWall([], []);
    likeHomeAssistant(shown.wall);

    await levels(shown, { living: 10 });

    expect(shown.wall.route).toEqual({ prefix: '/zellige_wall', path: '' });
    expect(shown.wall.narrow).toBe(false);
    expect(veil(shown.wall)).toBe(String(veilOpacity(10)));
  });
});

describe('the subscription to the levels', () => {
  it('asks for `zellige/display/subscribe`', async () => {
    const shown = await mountWall([], []);

    expect(Object.keys(shown.feeds)).toContain('zellige/display/subscribe');
  });
});
