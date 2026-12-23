// @vitest-environment happy-dom
// How the editor moves (specs/007, story 4; FR-040 to FR-045, SC-007; contracts/motion.md):
// each change of view says its movement, the elements that move are named for the time of it,
// and nothing is asked of a browser that cannot or must not move.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { withMotion } from '../src/motion';
import { go, goBack, type Route } from '../src/route';
import type { ZelligePanel } from '../src/zellige-panel';
import { FakeSettings } from './fake-settings';
import {
  button,
  clean,
  openSettings,
  page,
  prepare,
  press,
  settle,
  view,
} from './settings-fixtures';

/** What each transition was asked: its movement, and what was named before and after. */
let asked: Array<{ kind: string; before: string[]; after: string[] }>;
/** The transitions whose change is made. */
let running: Promise<void>[];

function named(node: ParentNode = document.body): string[] {
  return Array.from(node.querySelectorAll('*')).flatMap((element) => [
    ...(element.hasAttribute('part') ? [element.getAttribute('part')!] : []),
    ...(element.shadowRoot ? named(element.shadowRoot) : []),
  ]);
}

function browser({ transitions = true, lessMotion = false } = {}) {
  asked = [];
  running = [];
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('no-preference') && !lessMotion,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  const start = (change: () => Promise<void>) => {
    const one = {
      kind: document.documentElement.getAttribute('data-moving')!,
      before: named(),
      after: [] as string[],
    };
    asked.push(one);
    const done = change().then(() => {
      one.after = named();
    });
    running.push(done);
    return { ready: done, finished: done.then(() => new Promise<void>((r) => setTimeout(r, 1))) };
  };
  Object.assign(document, { startViewTransition: transitions ? vi.fn(start) : undefined });
}

async function calm(panel: ZelligePanel) {
  await settle(panel);
  await Promise.all(running);
  await new Promise((done) => setTimeout(done, 5));
  await settle(panel);
}

beforeEach(prepare);
afterEach(() => {
  clean();
  Reflect.deleteProperty(document, 'startViewTransition');
});

describe('withMotion', () => {
  it('changes at once where the browser has no view transitions', () => {
    browser({ transitions: false });
    const change = vi.fn();

    withMotion('push', change);

    expect(change).toHaveBeenCalledOnce();
    expect(document.documentElement.hasAttribute('data-moving')).toBe(false);
  });

  it('changes at once, and starts nothing, when the device asks for less motion', () => {
    browser({ lessMotion: true });
    const change = vi.fn();

    withMotion('push', change);

    expect(change).toHaveBeenCalledOnce();
    expect(asked).toEqual([]);
  });

  it('names the movement on the document for the time of it, and then no more', async () => {
    browser();
    const change = vi.fn();

    withMotion('pop', change);
    await Promise.all(running);
    await new Promise((done) => setTimeout(done, 5));

    expect(asked.map((one) => one.kind)).toEqual(['pop']);
    expect(change).toHaveBeenCalledOnce();
    expect(document.documentElement.hasAttribute('data-moving')).toBe(false);
  });

  it('makes a change made by a change part of the same movement', async () => {
    browser();
    const inner = vi.fn();

    withMotion('window-out', () => withMotion('push', inner));
    await Promise.all(running);

    expect(inner).toHaveBeenCalledOnce();
    expect(asked.map((one) => one.kind)).toEqual(['window-out']);
  });

  it('moves by position, size and opacity only: nothing is blurred', async () => {
    browser();
    withMotion('push', () => undefined);
    await Promise.all(running);

    const styles = document.getElementById('zellige-motion')!.textContent!;
    expect(styles).toContain('@media (prefers-reduced-motion: no-preference)');
    expect(styles).toContain('cubic-bezier(0.32, 0.72, 0, 1)');
    expect(styles).not.toMatch(/blur|filter/);
  });
});

async function onList() {
  const panel = await openSettings(new FakeSettings());
  go(view(panel), { view: 'list' });
  await settle(panel);
  browser();
  return panel;
}

async function show(panel: ZelligePanel, route: Route) {
  go(view(panel), route);
  await calm(panel);
}

async function back(panel: ZelligePanel) {
  goBack(view(panel));
  await calm(panel);
}

const kinds = () => asked.map((one) => one.kind);

describe('the changes of view', () => {
  it('grows the preview of the card into the screen, and back', async () => {
    const panel = await onList();

    await show(panel, { view: 'screen', id: 'salon' });
    await back(panel);

    expect(kinds()).toEqual(['grow', 'shrink']);
    for (const one of asked) {
      expect(one.before).toEqual(['zm-hero']);
      expect(one.after).toEqual(['zm-hero']);
    }
    // Nothing stays named.
    expect(named()).toEqual([]);
  });

  it('pushes each view opened over another, and pops it on the way back', async () => {
    const panel = await onList();
    await show(panel, { view: 'screen', id: 'salon' });
    asked = [];

    await show(panel, { view: 'screen-settings', id: 'salon' });
    await back(panel);
    await back(panel);
    await show(panel, { view: 'settings' });
    await back(panel);

    expect(kinds()).toEqual(['push', 'pop', 'shrink', 'push', 'pop']);
  });

  it('leaves the window « New screen » to rise by itself, and takes it down', async () => {
    const panel = await onList();

    await show(panel, { view: 'create' });
    expect(kinds()).toEqual([]);

    await show(panel, { view: 'list' });
    expect(kinds()).toEqual(['new-down']);
    expect(asked[0]!.before).toEqual(['zm-sheet']);
  });

  it('does not push the screen for its suggestions, and slides their column away', async () => {
    const panel = await onList();
    await show(panel, { view: 'screen', id: 'salon' });
    asked = [];

    await show(panel, { view: 'suggestions', id: 'salon' });
    await show(panel, { view: 'screen', id: 'salon' });

    expect(kinds()).toEqual(['column']);
    expect(asked[0]!.before).toEqual(['zm-column']);
  });
});

describe('what closes', () => {
  it('takes a window away with it', async () => {
    const panel = await openSettings(new FakeSettings());
    browser();
    await press(panel, page(panel), 'Delete');
    const ask = page(panel).querySelector('zellige-ed-ask')!;

    button(ask.shadowRoot!, 'Cancel').click();
    await calm(panel);

    expect(kinds()).toEqual(['window-out']);
    expect(asked[0]!.before).toEqual(['zm-window']);
    expect(asked[0]!.after).toEqual([]);
    expect(page(panel).querySelector('zellige-ed-ask')).toBeNull();
  });

  // The movement freezes the page: a press that started it would lose its click.
  it('folds the menu « … » on a click elsewhere, not on the press', async () => {
    const panel = await onList();
    await show(panel, { view: 'screen', id: 'salon' });
    const menu = page(panel).querySelector('zellige-ed-page-menu')!.shadowRoot!;
    menu.querySelector<HTMLButtonElement>('.opener')!.click();
    await settle(panel);
    asked = [];

    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
    await calm(panel);
    expect(menu.querySelector('.menu')).not.toBeNull();

    document.body.click();
    await calm(panel);
    expect(menu.querySelector('.menu')).toBeNull();
    expect(kinds()).toEqual(['menu-out']);
  });
});
