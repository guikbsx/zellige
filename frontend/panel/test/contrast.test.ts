// @vitest-environment happy-dom
// The reading contrast of the editor (tasks.md, T164; FR-055; mockup ED-13): every text colour
// against every ground it is written on, 4.5 to 1 at least, in light and in dark, with the
// colour of the installation whatever it is, and in the dark theme of Home Assistant. The
// switch « Light / Dark » of the preview keeps saying the mode of the screen.
import './setup';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { contrast, parseColor, type Rgb } from '@zellige/shared/theme/accent';
import { PALETTE } from '@zellige/shared/theme/palette';

import { editorTokens } from '../src/tokens';
import { layoutOf, screenOf } from './fake-zellige';
import {
  cleanScreenTests,
  click,
  hass,
  parts,
  resetScreenTests,
  salon,
  server,
  settle,
  view,
} from './screen-fixtures';
import { go } from '../src/route';
import '../src/zellige-panel';
import type { ZelligePanel } from '../src/zellige-panel';

const rgb = (color: string): Rgb => {
  const parsed = parseColor(color);
  if (!parsed) throw new Error(`not a colour: ${color}`);
  return parsed;
};

// Every colour that text is written in, and every ground it is written on. The pairs that the
// views never draw (the colour of the installation as text, for one) are not in the list; the
// guard below fails when a view starts to draw text in a token that is not.
const TEXTS = ['--ed-text', '--ed-muted', '--ed-danger', '--ed-saved'];
const GROUNDS = ['--ed-bg', '--ed-surface', '--ed-well'];
const PAIRS: Array<[string, string]> = [
  ...TEXTS.flatMap((text) => GROUNDS.map((ground): [string, string] => [text, ground])),
  ['--ed-notice-text', '--ed-notice-bg'],
  ['--ed-on-accent', '--ed-accent'],
  // The badge of the bar and the toast of an undo: the paper on the ink.
  ['--ed-bg', '--ed-text'],
];

// The colours of the list of the settings, then a colour of the middle that the soft black
// fails on, dark ones, a very light one and the greys at both ends.
const COLORS = [
  ...PALETTE.map((one) => one.color),
  '#2F9E8F',
  '#1B2A6B',
  '#F7F7F0',
  '#000000',
  '#FFFFFF',
  '#E53935',
];

function failures(tokens: Record<string, string>, label: string): string[] {
  return PAIRS.flatMap(([text, ground]) => {
    const ratio = contrast(rgb(tokens[text]!), rgb(tokens[ground]!));
    return ratio >= 4.5 ? [] : [`${label}: ${text} on ${ground} is ${ratio.toFixed(2)}`];
  });
}

describe('the colours of the editor, pair by pair', () => {
  it.each([false, true])(
    'read at 4.5 to 1 on every ground they are written on, dark %s',
    (dark) => {
      const found = COLORS.flatMap((color) => failures(editorTokens(dark, color), `${color}`));

      expect(found).toEqual([]);
    },
  );

  it('has a token for every pair of the list, and none that the list does not know', () => {
    const tokens = editorTokens(false, '#FFE14D');
    const named = new Set(PAIRS.flat());

    for (const name of named) expect(tokens[name], name).toBeDefined();
    // The edge of the accent and the line are marks, not text: they are never in a pair.
    expect(
      Object.keys(tokens)
        .filter((name) => !named.has(name))
        .sort(),
    ).toEqual(['--ed-accent-edge', '--ed-line']);
  });
});

describe('the text that the views draw', () => {
  // A rule that sets `color: var(--ed-…)` must name a token that is read on a ground above.
  const READ = new Set([...TEXTS, '--ed-notice-text', '--ed-on-accent', '--ed-bg']);

  function sources(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return sources(path);
      return entry.name.endsWith('.ts') ? [path] : [];
    });
  }

  it('is written in tokens of the list only', () => {
    const strange: string[] = [];
    for (const path of sources(join(__dirname, '../src'))) {
      const text = readFileSync(path, 'utf8');
      for (const match of text.matchAll(/(?<![-\w])color:\s*var\((--ed-[\w-]+)\)/g)) {
        if (!READ.has(match[1]!)) strange.push(`${path}: ${match[0]}`);
      }
    }

    expect(strange).toEqual([]);
  });
});

describe('the dark theme of Home Assistant', () => {
  beforeEach(resetScreenTests);
  afterEach(cleanScreenTests);

  async function mounted(dark: boolean, mode: 'light' | 'dark' = 'light') {
    const screen = { ...salon(), mode };
    server.layout = layoutOf(screen, screenOf('cuisine', 'Cuisine'));
    const panel = document.createElement('zellige-panel') as ZelligePanel;
    panel.hass = hass({ themes: { darkMode: dark } } as never);
    document.body.append(panel);
    await settle(panel);
    go(view(panel), { view: 'screen', id: screen.id });
    await settle(panel);
    return panel;
  }

  const rootTokens = (panel: ZelligePanel) => {
    const style = panel.shadowRoot!.querySelector<HTMLElement>('.root')!.style;
    return Object.fromEntries(
      editorTokenNames().map((name) => [name, style.getPropertyValue(name)]),
    );
  };

  function editorTokenNames() {
    return Object.keys(editorTokens(false, '#FFE14D'));
  }

  it.each([false, true])('reads at 4.5 to 1 in the panel itself, dark %s', async (dark) => {
    const panel = await mounted(dark);
    const tokens = rootTokens(panel);

    expect(panel.hasAttribute('dark')).toBe(dark);
    expect(tokens['--ed-bg']).toBe(editorTokens(dark, '#FFE14D')['--ed-bg']);
    expect(failures(tokens, dark ? 'dark' : 'light')).toEqual([]);
  });

  it('keeps saying the mode of the screen on the switch of the preview, not that of the editor', async () => {
    const panel = await mounted(true, 'light');
    const pressed = () =>
      Array.from(parts(panel).root.querySelectorAll<HTMLButtonElement>('.look button')).map(
        (button) => button.getAttribute('aria-pressed'),
      );

    expect(panel.hasAttribute('dark')).toBe(true);
    expect(pressed()).toEqual(['true', 'false']);

    await click(panel, parts(panel).root.querySelectorAll<HTMLButtonElement>('.look button')[1]!);
    expect(pressed()).toEqual(['false', 'true']);
    // The editor around it stays in the theme of Home Assistant.
    expect(panel.hasAttribute('dark')).toBe(true);
    expect(server.writes).toEqual([]);
  });

  it('draws the preview of a dark screen in dark, in an editor that is light', async () => {
    const panel = await mounted(false, 'dark');
    const pressed = Array.from(
      parts(panel).root.querySelectorAll<HTMLButtonElement>('.look button'),
    ).map((button) => button.getAttribute('aria-pressed'));

    expect(panel.hasAttribute('dark')).toBe(false);
    expect(pressed).toEqual(['false', 'true']);
  });
});
