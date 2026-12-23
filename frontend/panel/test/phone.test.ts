// @vitest-environment happy-dom
// The editor on a phone (tasks.md, T162; FR-052, FR-054; SC-010; mockups ED-14, ED-15): the
// layout is chosen by the width of the window, the bar at the foot says Page, Devices (with
// their number), Suggestions (with their number) and Settings, the sheet of a tile has its name,
// its size with the sentence, its icon and « Remove », a long press moves a tile by the same
// rules as the mouse, and every view keeps to the width of a phone.
import './setup';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Suggestion } from '@zellige/shared/websocket/suggestions-subscribe';

import { PHONE_QUERY, PHONE_WIDTH } from '../src/phone/layout';
import { TOUCH_DELAY } from '../src/drag';
import type { ZelligePanel } from '../src/zellige-panel';
import {
  cleanScreenTests,
  click,
  DAY,
  hit,
  inside,
  lastWrite,
  open,
  parts,
  resetScreenTests,
  salon,
  server,
  settle,
  tile,
  words,
} from './screen-fixtures';

/** A window of the given width: `matchMedia` answers for it, and tells when it changes. */
function window360() {
  const listeners = new Set<() => void>();
  const state = { matches: true };
  const media = {
    get matches() {
      return state.matches;
    },
    media: PHONE_QUERY,
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  };
  vi.stubGlobal('matchMedia', (query: string) =>
    query === PHONE_QUERY ? media : { ...media, matches: false },
  );
  return {
    resize(width: number) {
      state.matches = width <= PHONE_WIDTH;
      for (const listener of listeners) listener();
    },
  };
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const since = (days: number) => new Date(Date.now() - days * DAY).toISOString();
const NEW: Suggestion = {
  screen_id: 'salon',
  kind: 'new_device',
  entity_id: 'light.corner',
  since: since(2),
  size: 'small',
  sizes: ['small', 'medium', 'large'],
  place: { page: 0, col: 3, row: 0 },
};
const SILENT: Suggestion = {
  screen_id: 'salon',
  kind: 'unreachable',
  entity_id: 'switch.plug',
  since: since(3),
};

const bar = (panel: ZelligePanel) => inside(parts(panel).root, 'zellige-ed-bar');
const barButtons = (panel: ZelligePanel) =>
  Array.from(bar(panel).shadowRoot!.querySelectorAll<HTMLButtonElement>('button'));
const barItem = (panel: ZelligePanel, name: string) =>
  barButtons(panel).find((button) => button.textContent!.includes(name))!;
const sheet = (panel: ZelligePanel) => parts(panel).root.querySelector('zellige-ed-sheet');
const tileRoot = (panel: ZelligePanel) => parts(panel).tile;
const devices = (panel: ZelligePanel) =>
  inside<HTMLElement>(parts(panel).root, 'zellige-ed-search');

beforeEach(() => {
  resetScreenTests();
  server.suggestions = { suggestions: [], ignored: [] };
});
afterEach(() => {
  cleanScreenTests();
  server.suggestions = { suggestions: [], ignored: [] };
});

describe('the choice of the layout', () => {
  it('stacks the zones and shows the bar when the window is narrow', async () => {
    window360();
    const panel = await open();

    expect(barButtons(panel)).toHaveLength(4);
    expect(parts(panel).root.querySelector('zellige-ed-suggest')).toBeNull();
  });

  it('keeps the three columns, and no bar, when they fit', async () => {
    const wide = window360();
    wide.resize(1280);
    const panel = await open();

    expect(parts(panel).root.querySelector('zellige-ed-bar')).toBeNull();
    expect(parts(panel).root.querySelector('zellige-ed-suggest')).not.toBeNull();
  });

  it('takes the layout of the phone when the window shrinks, and gives it back when it grows', async () => {
    const win = window360();
    win.resize(1280);
    const panel = await open();
    expect(parts(panel).root.querySelector('zellige-ed-bar')).toBeNull();

    win.resize(PHONE_WIDTH);
    await settle(panel);
    expect(parts(panel).root.querySelector('zellige-ed-bar')).not.toBeNull();

    win.resize(PHONE_WIDTH + 1);
    await settle(panel);
    expect(parts(panel).root.querySelector('zellige-ed-bar')).toBeNull();
  });

  it('decides by the width of the window, not by the narrow flag of Home Assistant', async () => {
    window360();
    const panel = await open();
    panel.narrow = false;
    await settle(panel);

    expect(barButtons(panel)).toHaveLength(4);
  });
});

describe('the bar at the foot of an open screen', () => {
  it('names its four places, and says which one is in front', async () => {
    window360();
    const panel = await open();

    expect(
      barButtons(panel).map((button) => button.textContent!.replace(/\s+/g, ' ').trim()),
    ).toEqual(['Page', '1 Devices', 'Suggestions', 'Settings']);
    expect(barItem(panel, 'Page').getAttribute('aria-current')).toBe('page');
    expect(barItem(panel, 'Devices').hasAttribute('aria-current')).toBe(false);
  });

  it('counts the devices that are not placed yet, with the count in the name of the button', async () => {
    window360();
    const panel = await open();

    expect(barItem(panel, 'Devices').getAttribute('aria-label')).toBe('Devices: 1 to place');
  });

  it('counts the suggestions that wait for this screen, and shows no badge for none', async () => {
    window360();
    server.suggestions = {
      suggestions: [NEW, SILENT, { ...NEW, screen_id: 'cuisine' }],
      ignored: [],
    };
    const panel = await open();

    expect(barItem(panel, 'Suggestions').getAttribute('aria-label')).toBe('Suggestions: 2 waiting');
    expect(barItem(panel, 'Page').getAttribute('aria-label')).toBe('Page');
    expect(barItem(panel, 'Settings').querySelector('.badge')).toBeNull();
  });

  it('shows the devices in place of the preview, and the page back with « Page »', async () => {
    window360();
    const panel = await open();
    const { root } = parts(panel);
    const middle = () => inside<HTMLElement>(root, '.middle');

    expect(devices(panel).hidden).toBe(true);
    expect(middle().hidden).toBe(false);

    await click(panel, barItem(panel, 'Devices'));
    expect(devices(panel).hidden).toBe(false);
    expect(middle().hidden).toBe(true);
    expect(barItem(panel, 'Devices').getAttribute('aria-current')).toBe('page');

    await click(panel, barItem(panel, 'Page'));
    expect(devices(panel).hidden).toBe(true);
    expect(middle().hidden).toBe(false);
  });

  it('opens the suggestions, and « Page » brings the screen back', async () => {
    window360();
    server.suggestions = { suggestions: [NEW], ignored: [] };
    const panel = await open();

    await click(panel, barItem(panel, 'Suggestions'));
    expect(barItem(panel, 'Suggestions').getAttribute('aria-current')).toBe('page');
    expect(parts(panel).root.querySelectorAll('zellige-ed-suggest')).toHaveLength(1);

    await click(panel, barItem(panel, 'Page'));
    expect(parts(panel).root.querySelector('zellige-ed-suggest')).toBeNull();
    expect(barItem(panel, 'Page').getAttribute('aria-current')).toBe('page');
  });

  it('opens the settings of the screen, and the header no longer has a button for them', async () => {
    window360();
    const panel = await open();
    expect(
      Array.from(parts(panel).root.querySelectorAll('header button'), (button) =>
        button.textContent!.trim(),
      ),
    ).not.toContain('Settings');

    await click(panel, barItem(panel, 'Settings'));

    expect(panel.shadowRoot!.querySelector('main')!.firstElementChild!.localName).toBe(
      'zellige-ed-screen-settings',
    );
  });

  it('puts a device on the page and gives the page back, with its sheet', async () => {
    window360();
    const panel = await open();
    await click(panel, barItem(panel, 'Devices'));
    const row = Array.from(devices(panel).shadowRoot!.querySelectorAll('li')).find((item) =>
      item.textContent!.includes('Éclairage d’angle'),
    )!;

    await click(panel, row.querySelector('.plus'));

    expect(lastWrite().pages[0]!.tiles.map((one) => one.entity_id)).toContain('light.corner');
    expect(devices(panel).hidden).toBe(true);
    expect(sheet(panel)).not.toBeNull();
  });
});

describe('the sheet of a tile', () => {
  it('opens at the foot when a tile is touched, with the name of the tile as its name', async () => {
    window360();
    const panel = await open();
    expect(sheet(panel)).toBeNull();

    await click(panel, hit(panel, 0));

    const one = sheet(panel)!;
    expect(one.getAttribute('heading') ?? (one as unknown as { heading: string }).heading).toBe(
      'Desk lamp',
    );
    expect(one.shadowRoot!.querySelector('[role="region"]')!.getAttribute('aria-label')).toBe(
      'Desk lamp',
    );
    expect(inside(parts(panel).root, 'zellige-ed-tile')).not.toBeNull();
  });

  it('has the name, the size with its sentence, and « Remove from screen »', async () => {
    window360();
    const panel = await open();
    await click(panel, hit(panel, 0));

    const root = tileRoot(panel);
    expect(words(root.querySelector('h2')!)).toBe('Desk lamp');
    // The sheet has its own way out: the settings have none.
    expect(root.querySelector('.close')).toBeNull();
    expect(
      Array.from(root.querySelectorAll('button'), (button) => button.textContent!.trim()),
    ).toContain('Remove from screen');
    const size = parts(panel).picker()!;
    expect(size.querySelectorAll('input[type="radio"]')).toHaveLength(4);
    expect(words(size.querySelector('.sentence')!)).not.toBe('');
    expect(words(root.querySelector('.field')!)).toContain('Name');
  });

  it('shows the sizes as four shapes, and the choice writes the screen', async () => {
    window360();
    const panel = await open(salon([[tile('light.desk', 0, 0, 'small')]]));
    await click(panel, hit(panel, 0));
    const size = parts(panel).picker()!;

    expect(size.querySelectorAll('.shapes .shape')).toHaveLength(4);
    const large = size.querySelector<HTMLInputElement>('.shape input[value="large"]')!;
    large.checked = true;
    large.dispatchEvent(new Event('change'));
    await settle(panel);

    expect(lastWrite().pages[0]!.tiles[0]).toMatchObject({
      entity_id: 'light.desk',
      size: 'large',
    });
  });

  it('renames the tile and changes its icon from the same sheet', async () => {
    window360();
    const panel = await open();
    await click(panel, hit(panel, 0));
    const root = tileRoot(panel);

    const name = root.querySelector<HTMLInputElement>('input[type="text"]')!;
    name.value = 'Reading lamp';
    name.dispatchEvent(new Event('change'));
    await settle(panel);
    expect(lastWrite().pages[0]!.tiles[0]).toMatchObject({ name: 'Reading lamp' });

    await click(panel, root.querySelector('.btn.change'));
    expect(
      parts(panel).root.querySelector('zellige-ed-icon-picker, zellige-ed-icons'),
    ).not.toBeNull();
  });

  it('removes the tile, and the sheet goes away', async () => {
    window360();
    const panel = await open();
    await click(panel, hit(panel, 0));

    await click(panel, tileRoot(panel).querySelector('.remove'));

    expect(lastWrite().pages[0]!.tiles.map((one) => one.entity_id)).toEqual(['switch.plug']);
    expect(sheet(panel)).toBeNull();
  });

  it('closes with its button, which has a name', async () => {
    window360();
    const panel = await open();
    await click(panel, hit(panel, 0));

    const close = sheet(panel)!.shadowRoot!.querySelector<HTMLButtonElement>('button.top')!;
    expect(close.getAttribute('aria-label')).toBe('Close');
    await click(panel, close);

    expect(sheet(panel)).toBeNull();
  });

  it('leaves room for itself at the foot of the page, and is not there on a computer', async () => {
    const panel = await open();
    await click(panel, hit(panel, 0));

    expect(sheet(panel)).toBeNull();
    expect(inside(parts(panel).root, 'zellige-ed-tile')).not.toBeNull();
  });
});

describe('a long press on a phone', () => {
  // A 480 px preview at its own size, so that the pixels of the page are those of the window.
  async function opened() {
    window360();
    const panel = await open(
      salon([[tile('light.desk', 0, 0, 'small'), tile('switch.plug', 1, 0, 'small')]]),
    );
    const box = { left: 0, top: 0, width: 480, height: 480, right: 480, bottom: 480, x: 0, y: 0 };
    parts(panel).stage.shadowRoot!.querySelector('.stage')!.getBoundingClientRect = () =>
      box as DOMRect;
    return panel;
  }

  const touch = (type: string, x: number, y: number) =>
    new PointerEvent(type, {
      pointerId: 3,
      pointerType: 'touch',
      clientX: x,
      clientY: y,
      button: 0,
      bubbles: true,
      cancelable: true,
      composed: true,
    });

  it('moves the tile after 450 ms, by the rules of the mouse, and says so in the sheet', async () => {
    const panel = await opened();
    const source = hit(panel, 0);
    source.dispatchEvent(touch('pointerdown', 69, 149));
    await pause(TOUCH_DELAY + 30);
    source.dispatchEvent(touch('pointermove', 69 + 114 * 2, 149 + 114));
    await settle(panel);

    const moveSheet = sheet(panel)!;
    expect(moveSheet).not.toBeNull();
    expect(moveSheet.shadowRoot!.querySelector('button.top')).toBeNull();
    const side = inside(parts(panel).root, 'zellige-ed-move').shadowRoot!;
    expect(words(side.querySelector('h2')!)).toBe('Move Desk lamp');
    expect(words(side.querySelector('.now')!)).toBe('Desk lamp will go to column 3, row 2.');
    // A finger has no use for the pad of buttons: it is the way for those who do not drag.
    expect(side.querySelector('.pad')).toBeNull();

    source.dispatchEvent(touch('pointerup', 69 + 114 * 2, 149 + 114));
    await settle(panel);

    expect(lastWrite().pages[0]!.tiles[0]).toMatchObject({
      entity_id: 'light.desk',
      col: 2,
      row: 1,
    });
    expect(sheet(panel)).toBeNull();
  });

  it('does not move before 450 ms, and the page scrolls instead', async () => {
    const panel = await opened();
    const source = hit(panel, 0);
    source.dispatchEvent(touch('pointerdown', 69, 149));
    await pause(TOUCH_DELAY - 150);
    source.dispatchEvent(touch('pointermove', 69, 149 + 60));
    source.dispatchEvent(touch('pointerup', 69, 149 + 60));
    await settle(panel);

    expect(server.writes).toEqual([]);
    expect(inside(parts(panel).root, 'zellige-ed-move')).toBeNull();
  });

  it('keeps the same refusals: a tile of another size is not a place', async () => {
    window360();
    const panel = await open(
      salon([[tile('light.desk', 0, 0, 'small'), tile('switch.plug', 1, 0, 'medium')]]),
    );
    const box = { left: 0, top: 0, width: 480, height: 480, right: 480, bottom: 480, x: 0, y: 0 };
    parts(panel).stage.shadowRoot!.querySelector('.stage')!.getBoundingClientRect = () =>
      box as DOMRect;
    const source = hit(panel, 0);
    source.dispatchEvent(touch('pointerdown', 69, 149));
    await pause(TOUCH_DELAY + 30);
    source.dispatchEvent(touch('pointermove', 69 + 114, 149));
    await settle(panel);
    source.dispatchEvent(touch('pointerup', 69 + 114, 149));
    await settle(panel);

    expect(server.writes).toEqual([]);
  });

  it('has no button to move in the sheet of a tile: the long press is the way', async () => {
    window360();
    const panel = await open();
    await click(panel, hit(panel, 0));

    expect(tileRoot(panel).querySelector('.btn.move')).toBeNull();
    expect(tileRoot(panel).textContent).not.toContain('Move to');
  });
});

describe('every view keeps to the width of a phone', () => {
  // The layout cannot be measured in a test: what can be checked is that no rule asks for more
  // than 360 px of width, which is the way a page gets a horizontal scroll bar.
  const WIDEST = 340;

  function sources(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return sources(path);
      return entry.name.endsWith('.ts') ? [path] : [];
    });
  }

  it('has no fixed width or minimum width above what a phone has', () => {
    const wide: string[] = [];
    for (const path of sources(join(__dirname, '../src'))) {
      const text = readFileSync(path, 'utf8');
      for (const match of text.matchAll(/(?<![-\w])(?:min-)?width:\s*(\d+)px/g)) {
        if (Number(match[1]) > WIDEST) wide.push(`${path}: ${match[0]}`);
      }
    }
    expect(wide).toEqual([]);
  });
});

describe('the bar of a screen on a phone', () => {
  // The way back names where it leads, so it takes room: the name of the screen shrinks and what
  // is saved goes under, so that the « … » of the page stays on the line of the title.
  it('keeps the menu of the page on the line of the title', () => {
    const view = customElements.get('zellige-ed-screen') as unknown as {
      styles: Array<{ cssText: string }>;
    };
    const css = view.styles.map((one) => one.cssText).join('\n');

    expect(css).toMatch(/header\.top h1 \{\s*flex: 1 1 0;/);
    expect(css).toMatch(
      /header\.top ::slotted\(\*\) \{\s*order: 1;\s*flex-basis: 100% !important;/,
    );
  });
});
