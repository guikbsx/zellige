// @vitest-environment happy-dom
// The editor for everyone (tasks.md, T165; FR-056, constitution III and IV; research.md, R24,
// B-35): nothing moves when the device asks for less motion, every control has a name and a state
// that a screen reader says, every drag has a way that does not drag, and no touch zone is under
// 44 px on a phone. Sizes cannot be measured in a test: the last one reads the rules, and the
// pages are looked at in a browser (quickstart.md, lot 14).
import './setup';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { go, type Route } from '../src/route';
import { PHONE_QUERY } from '../src/phone/layout';
import type { ZelligePanel } from '../src/zellige-panel';
import { editorStyles } from '../src/styles';
import {
  cleanScreenTests,
  click,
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
  view,
} from './screen-fixtures';

const SRC = join(__dirname, '../src');

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return entry.name.endsWith('.ts') ? [path] : [];
  });
}

describe('less motion', () => {
  it('cuts every animation and transition of every element that uses the shared styles', () => {
    const css = editorStyles.cssText.replace(/\s+/g, ' ');

    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toMatch(
      /prefers-reduced-motion: reduce\) \{ \* \{ animation: none !important; transition: none !important;/,
    );
  });

  it('has no animation in a file that neither uses the shared styles nor cuts them itself', () => {
    const loose: string[] = [];
    for (const path of sources(SRC)) {
      const text = readFileSync(path, 'utf8');
      if (!/(?<![-\w])(?:animation|transition)(?:-[\w]+)?:|@keyframes/.test(text)) continue;
      if (/prefers-reduced-motion/.test(text)) continue;
      if (/\beditorStyles\b/.test(text.replace(/import .*editorStyles.*\n/, ''))) continue;
      loose.push(path);
    }

    expect(loose).toEqual([]);
  });

  it('does not animate by script either: no animate(), no smooth scrolling', () => {
    const moving: string[] = [];
    for (const path of sources(SRC)) {
      const text = readFileSync(path, 'utf8');
      if (
        /\.animate\(|behavior:\s*'smooth'|scroll-behavior:\s*smooth|requestAnimationFrame/.test(
          text,
        )
      ) {
        moving.push(path);
      }
    }

    expect(moving).toEqual([]);
  });

  // The view transitions are not cut by a style of a view: one file starts them, and only
  // when the device does not ask for less motion (motion.test.ts).
  it('starts a view transition from motion.ts only, under « no-preference »', () => {
    const starting = sources(SRC).filter((path) =>
      readFileSync(path, 'utf8').includes('startViewTransition('),
    );
    expect(starting).toEqual([join(SRC, 'motion.ts')]);

    const motion = readFileSync(join(SRC, 'motion.ts'), 'utf8');
    expect(motion).toContain('matchMedia?.(WHEN).matches');
    expect(motion).toContain("'(prefers-reduced-motion: no-preference)'");
  });
});

/** The name a screen reader gives a control, as far as the page says it. */
function nameOf(control: Element): string {
  const label = control.getAttribute('aria-label')?.trim();
  if (label) return label;
  const root = control.getRootNode() as Document | ShadowRoot;
  const by = control.getAttribute('aria-labelledby');
  if (by) {
    return by
      .split(/\s+/)
      .map((id) => root.getElementById?.(id)?.textContent?.trim() ?? '')
      .join(' ')
      .trim();
  }
  const wrapping = control.closest('label');
  if (wrapping && control.localName !== 'button') {
    const clone = wrapping.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('input, select, textarea').forEach((one) => one.remove());
    const said = clone.textContent?.trim();
    if (said) return said;
  }
  if (control.id) {
    const forIt = root.querySelector?.(`label[for="${control.id}"]`)?.textContent?.trim();
    if (forIt) return forIt;
  }
  const own = control.textContent?.trim();
  if (own) return own;
  return control.getAttribute('title')?.trim() ?? '';
}

const CONTROLS =
  'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"]';

/** The controls a person can reach, through the shadow roots, but not what is inert or hidden. */
function controlsIn(scope: ParentNode): Element[] {
  const found: Element[] = [];
  const walk = (node: ParentNode) => {
    for (const child of Array.from(node.children)) {
      if (
        child.hasAttribute('inert') ||
        child.hasAttribute('hidden') ||
        child.getAttribute('aria-hidden') === 'true'
      ) {
        continue;
      }
      if (child.matches(CONTROLS)) found.push(child);
      if (child.shadowRoot) walk(child.shadowRoot);
      walk(child);
    }
  };
  walk(scope);
  return found;
}

const describeControl = (control: Element) =>
  `${control.localName}${control.className ? `.${control.className}` : ''}`;

function stubWindow(phone: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: phone && query === PHONE_QUERY,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

const VIEWS: Array<[string, Route]> = [
  ['the list of screens', { view: 'list' }],
  ['the window « New screen »', { view: 'create' }],
  ['the settings of the installation', { view: 'settings' }],
  ['the panels', { view: 'panels' }],
  ['the settings of a screen', { view: 'screen-settings', id: 'salon' }],
  ['the suggestions', { view: 'suggestions', id: 'salon' }],
  ['the open screen', { view: 'screen', id: 'salon' }],
];

describe('names and states', () => {
  beforeEach(resetScreenTests);
  afterEach(cleanScreenTests);

  async function around(phone: boolean, route: Route) {
    stubWindow(phone);
    const panel = await open(salon([[tile('light.desk', 0, 0, 'small')]]));
    go(view(panel), route);
    await settle(panel);
    return panel;
  }

  it.each(
    VIEWS.flatMap(([name, route]) => [[name, route, false] as const, [name, route, true] as const]),
  )('gives every control of %s a name, on a phone: %s', async (_name, route, phone) => {
    const panel = await around(phone, route);

    const nameless = controlsIn(panel.shadowRoot!)
      .filter((control) => nameOf(control) === '')
      .map(describeControl);

    expect(nameless).toEqual([]);
  });

  it.each([false, true])('names the controls of an open tile, on a phone: %s', async (phone) => {
    stubWindow(phone);
    const panel = await open();
    await click(panel, hit(panel, 0));

    const nameless = controlsIn(panel.shadowRoot!)
      .filter((control) => nameOf(control) === '')
      .map(describeControl);

    expect(nameless).toEqual([]);
  });

  it('says which tile is selected, which page is in front and which place of the bar is open', async () => {
    stubWindow(true);
    const panel = await open();
    await click(panel, hit(panel, 1));

    expect(hit(panel, 0).getAttribute('aria-pressed')).toBe('false');
    expect(hit(panel, 1).getAttribute('aria-pressed')).toBe('true');
    expect(hit(panel, 1).getAttribute('aria-label')).toBe('Adjust Plug');
    const tabs = inside(parts(panel).root, 'zellige-ed-tabs').shadowRoot!;
    expect(
      Array.from(tabs.querySelectorAll('[role="tab"]'), (tab) => tab.getAttribute('aria-selected')),
    ).toEqual(['true', 'false']);
    const bar = inside(parts(panel).root, 'zellige-ed-bar').shadowRoot!;
    expect(bar.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
    expect(
      parts(panel)
        .root.querySelector('zellige-ed-sheet')!
        .shadowRoot!.querySelector('[role="region"]'),
    ).not.toBeNull();
    expect(parts(panel).root.querySelector('[role="status"]')).not.toBeNull();
  });

  it('says the state of a size, and why one is not possible', async () => {
    stubWindow(false);
    const panel = await open();
    await click(panel, hit(panel, 0));
    const size = parts(panel).picker()!;

    const radios = Array.from(size.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    expect(radios.map((radio) => radio.checked)).toEqual([true, false, false, false]);
    // The wide and the large tile do not fit beside the tile of the next place.
    expect(radios.filter((radio) => radio.disabled).length).toBeGreaterThan(0);
    expect(size.querySelector('.why')!.textContent!.trim()).not.toBe('');
  });
});

describe('a way without dragging for every drag', () => {
  beforeEach(resetScreenTests);
  afterEach(cleanScreenTests);

  it('moves a tile with the key M, the arrows and Enter, and says so', async () => {
    stubWindow(false);
    const panel = await open(salon([[tile('light.desk', 0, 0, 'small')]]));
    const first = hit(panel, 0);
    expect(first.getAttribute('aria-keyshortcuts')).toBe('M');

    first.focus();
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', bubbles: true, composed: true }));
    await settle(panel);
    const move = inside(parts(panel).root, 'zellige-ed-move').shadowRoot!;
    expect(move.querySelector('.pad')).not.toBeNull();
    for (const key of ['ArrowRight', 'ArrowDown']) {
      first.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, composed: true }));
      await settle(panel);
    }
    first.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }),
    );
    await settle(panel);

    expect(lastWrite().pages[0]!.tiles[0]).toMatchObject({ col: 1, row: 1 });
  });

  it('gives the move started by M its buttons: the arrows and « Place it here »', async () => {
    stubWindow(true);
    const panel = await open(salon([[tile('light.desk', 0, 0, 'small')]]));
    hit(panel, 0).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'm', bubbles: true, composed: true }),
    );
    await settle(panel);

    const move = inside(parts(panel).root, 'zellige-ed-move').shadowRoot!;
    const press = async (label: string) =>
      click(
        panel,
        Array.from(move.querySelectorAll('button')).find(
          (button) => (button.getAttribute('aria-label') ?? button.textContent!.trim()) === label,
        ) ?? null,
      );
    await press('Right');
    await press('Down');
    await press('Place it here');

    expect(lastWrite().pages[0]!.tiles[0]).toMatchObject({ col: 1, row: 1 });
  });

  it('changes the size, and removes a tile, with buttons: nothing is only dragged', async () => {
    stubWindow(true);
    const panel = await open(salon([[tile('light.desk', 0, 0, 'small')]]));
    await click(panel, hit(panel, 0));
    const size = parts(panel).picker()!;
    const medium = size.querySelector<HTMLInputElement>('input[value="medium"]')!;
    medium.checked = true;
    medium.dispatchEvent(new Event('change'));
    await settle(panel);
    expect(lastWrite().pages[0]!.tiles[0]).toMatchObject({ size: 'medium' });

    await click(panel, parts(panel).tile.querySelector('.remove'));
    expect(lastWrite().pages[0]!.tiles).toEqual([]);
  });

  const twoPages = () =>
    salon([[tile('light.desk', 0, 0, 'small')], [tile('switch.plug', 0, 0, 'small')]]);

  it('reorders the pages with Shift and an arrow, as the title of the tab says', async () => {
    stubWindow(false);
    const panel = await open(twoPages());
    const tabs = inside(parts(panel).root, 'zellige-ed-tabs').shadowRoot!;
    const first = tabs.querySelector<HTMLElement>('button[data-page="0"]')!;
    expect(first.getAttribute('aria-keyshortcuts')).toBe('Shift+ArrowLeft Shift+ArrowRight');

    first.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        shiftKey: true,
        bubbles: true,
        composed: true,
      }),
    );
    await settle(panel);

    expect(lastWrite().pages.map((page) => page.tiles[0]!.entity_id)).toEqual([
      'switch.plug',
      'light.desk',
    ]);
  });

  const pageMenu = async (panel: ZelligePanel) => {
    const menu = inside(parts(panel).root, 'zellige-ed-page-menu').shadowRoot!;
    await click(panel, menu.querySelector('.opener'));
    return menu;
  };

  it('reorders the pages with two buttons of the menu, which a finger can press', async () => {
    stubWindow(true);
    const panel = await open(twoPages());
    const menu = await pageMenu(panel);
    const left = menu.querySelector<HTMLButtonElement>('.left')!;
    const right = menu.querySelector<HTMLButtonElement>('.right')!;

    expect([left, right].map((one) => one.textContent!.trim())).toEqual([
      'Move page left',
      'Move page right',
    ]);
    expect(left.disabled).toBe(true);
    expect(right.disabled).toBe(false);
    await click(panel, right);

    expect(lastWrite().pages.map((page) => page.tiles[0]!.entity_id)).toEqual([
      'switch.plug',
      'light.desk',
    ]);
    expect(server.writes).toHaveLength(1);
  });

  it('gives no button to move a page when there is only one', async () => {
    stubWindow(true);
    const panel = await open(salon([[tile('light.desk', 0, 0, 'small')]]));
    const menu = await pageMenu(panel);

    expect(menu.querySelector('.left, .right')).toBeNull();
  });
});

describe('touch zones of 44 px', () => {
  // What cannot be measured here is looked at in a browser; what can be read is every rule that
  // sets a height under 44 px: it is either a drawing or a mark, or a control that grows to 44 px
  // in a window that is narrow or touched, in a block of the same file.
  const NOT_TOUCHED = [
    'svg',
    '.dot',
    '.mark',
    '.number',
    '.spinner',
    '.sr',
    '.glyph',
    '.count',
    '.grip',
    // The grip drawn on a handle, whose button is 44 px.
    '.handle span',
    '.handle.right span',
    '.top',
    '.check input',
    // The switch of a room of « Maison », whose whole line is touched.
    '.room input',
    // The drawings of the three sizes, inside the choice that is touched.
    '.art',
    '.box',
    // The number of suggestions on a drawing, which the card under it is touched for.
    '.badge',
    // In the search: the box of a filter, whose whole label is touched, and the mark of a line
    // already on the page, inside the button that is touched.
    "input[type='checkbox']",
    '.done',
  ];

  /** The text of the blocks `@media ${unsafeCSS(TOUCH_QUERY)} { … }` of a file. */
  function touchBlocks(text: string): string {
    const marker = '@media ${unsafeCSS(TOUCH_QUERY)} {';
    let blocks = '';
    for (let from = text.indexOf(marker); from !== -1; from = text.indexOf(marker, from + 1)) {
      let depth = 1;
      let at = from + marker.length;
      while (depth > 0 && at < text.length) {
        if (text[at] === '{') depth += 1;
        if (text[at] === '}') depth -= 1;
        at += 1;
      }
      blocks += text.slice(from, at);
    }
    return blocks;
  }

  it('asks 44 px of every control that is smaller, in a window that is narrow or touched', () => {
    const small: string[] = [];
    let seen = 0;
    for (const path of sources(SRC)) {
      const text = readFileSync(path, 'utf8');
      const touched = touchBlocks(text);
      for (const rule of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const selector = rule[1]!.trim().split('\n').at(-1)!.trim();
        const height = /(?<![-\w])(?:min-)?height:\s*(\d+)px/.exec(rule[2]!);
        if (!height || Number(height[1]) >= 44) continue;
        seen += 1;
        if (NOT_TOUCHED.some((mark) => selector.endsWith(mark) || selector.includes(`${mark} `)))
          continue;
        const last = selector.split(',').at(-1)!.trim();
        if (touched.includes(`${last} {`) && /min-height:\s*44px/.test(touched)) continue;
        small.push(`${path}: ${selector} ${height[0]}`);
      }
    }

    // The rules were read: there are some under 44 px, and every one is accounted for.
    expect(seen).toBeGreaterThan(10);
    expect(small).toEqual([]);
  });

  it('puts the shared buttons at 44 px where a finger is', () => {
    const css = editorStyles.cssText.replace(/\s+/g, ' ');

    expect(css).toMatch(
      /@media \(max-width: \d+px\), \(pointer: coarse\) \{ \.btn \{ min-height: 44px;/,
    );
  });
});
