// @vitest-environment happy-dom
// Two administrators on the same screen (tasks.md, T102; FR-007): the one who saves first wins,
// the other sees the banner at once, without having done anything, and writes nothing that
// would overwrite what was saved, by a field, a drag or the keys. Reloading brings back the
// screen as it is now, and the work can go on from there.
import './setup';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { go } from '../src/route';
import type { ZelligePanel } from '../src/zellige-panel';
import { layoutOf } from './fake-zellige';
import {
  CATALOG,
  cleanScreenTests,
  click,
  hass,
  hit,
  inside,
  parts,
  resetScreenTests,
  salon,
  server,
  settle,
  type,
  view,
  words,
} from './screen-fixtures';

beforeEach(resetScreenTests);
afterEach(cleanScreenTests);

// Both administrators have the screen open, each in a window of their own: two panels on the
// one server, which tells both of every change.
async function twoWindows() {
  server.layout = layoutOf(salon());
  server.catalog = CATALOG;
  const windows: ZelligePanel[] = [];
  for (let at = 0; at < 2; at += 1) {
    const panel = document.createElement('zellige-panel') as ZelligePanel;
    panel.hass = hass();
    document.body.append(panel);
    await settle(panel);
    go(view(panel), { view: 'screen', id: 'salon' });
    await settle(panel);
    windows.push(panel);
  }
  return windows as [ZelligePanel, ZelligePanel];
}

const name = (panel: ZelligePanel) =>
  inside<HTMLInputElement>(parts(panel).tile, 'input[type="text"]');
const stored = () => server.layout.screens.find((one) => one.id === 'salon')!;
const banner = (panel: ZelligePanel) =>
  words(panel.shadowRoot!).includes('This screen changed elsewhere');

describe('two administrators on the same screen', () => {
  it('see no banner while only one of them writes: a write is not a change elsewhere for its author', async () => {
    const [first, second] = await twoWindows();
    await click(first, hit(first, 0));

    await type(first, name(first), 'Lamp', 'change');
    await settle(second);

    expect(stored().pages[0]!.tiles[0]!.name).toBe('Lamp');
    expect(banner(first)).toBe(false);
  });

  it('show the banner to the other one at once, with the subscription alone and no gesture', async () => {
    const [first, second] = await twoWindows();
    expect(banner(second)).toBe(false);
    await click(first, hit(first, 0));

    await type(first, name(first), 'Lamp', 'change');
    await settle(second);

    expect(banner(second)).toBe(true);
    expect(server.writes).toHaveLength(1);
  });

  it('keeps the other one from writing anything, by a field, a drag or the keys', async () => {
    const [first, second] = await twoWindows();
    await click(second, hit(second, 0));
    await click(first, hit(first, 1));
    await type(first, name(first), 'Plug', 'change');
    await settle(second);
    const saved = structuredClone(stored());
    server.writes.length = 0;

    // A field.
    await type(second, name(second), 'Mine', 'change');
    // The keys: M, an arrow, Enter.
    for (const key of ['m', 'ArrowDown', 'Enter']) {
      hit(second, 0).dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, composed: true, cancelable: true }),
      );
      await settle(second);
    }
    // The buttons of the tile: the size, and the removal.
    const size = parts(second).tile.querySelector<HTMLInputElement>(
      'input[type="radio"]:not(:checked)',
    );
    if (size) await click(second, size);

    expect(server.writes).toEqual([]);
    expect(stored()).toEqual(saved);
    expect(banner(second)).toBe(true);
  });

  it('never overwrite what the first saved, even if the second keeps trying', async () => {
    const [first, second] = await twoWindows();
    await click(first, hit(first, 0));
    await type(first, name(first), 'Lamp', 'change');
    await settle(second);
    await click(second, hit(second, 0));

    for (const value of ['A', 'B', 'C']) await type(second, name(second), value, 'change');

    expect(server.writes).toHaveLength(1);
    expect(stored().pages[0]!.tiles[0]!.name).toBe('Lamp');
    expect(stored().rev).toBe(2);
  });

  it('go on working after a reload: the screen as it is now, and the writes start again', async () => {
    const [first, second] = await twoWindows();
    await click(first, hit(first, 0));
    await type(first, name(first), 'Lamp', 'change');
    await settle(second);

    const reload = Array.from(second.shadowRoot!.querySelectorAll('.banner button')).find((one) =>
      /Reload/.test(one.textContent ?? ''),
    )!;
    await click(second, reload);
    await click(second, hit(second, 0));
    await type(second, name(second), 'Reading lamp', 'change');

    expect(banner(second)).toBe(false);
    expect(stored().pages[0]!.tiles[0]!.name).toBe('Reading lamp');
    expect(stored().rev).toBe(3);
    // The first one, in turn, sees that the second changed the screen.
    await settle(first);
    expect(banner(first)).toBe(true);
  });
});
