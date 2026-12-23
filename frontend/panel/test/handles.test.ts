// @vitest-environment happy-dom
// The four handles of the tile picked in the preview (specs/006-home-screens, FR-040; mockup
// « Redimensionner »): dragged, the side snaps to a shape; touched, the dimension toggles; a
// taken place moves nothing and rings the tile in the way; the keys do the same.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { homeAssistantLocalize } from '../../shared/test/localize';
import {
  cleanScreenTests,
  click,
  hass,
  hit,
  inside,
  lastWrite,
  open,
  parts,
  resetScreenTests,
  salon,
  server,
  settle,
  STATES_NAMED,
  tile,
  words,
} from './screen-fixtures';
import type { ZelligePanel } from '../src/zellige-panel';

beforeEach(resetScreenTests);
afterEach(cleanScreenTests);

const stage = (panel: ZelligePanel) => parts(panel).stage.shadowRoot!;
const handle = (panel: ZelligePanel, side: string) =>
  stage(panel).querySelector<HTMLButtonElement>(`.handle.${side}`)!;
const note = (panel: ZelligePanel) => {
  const found = parts(panel).root.querySelector('.note');
  return found ? words(found) : '';
};
const said = (panel: ZelligePanel) => words(parts(panel).root.querySelector('[aria-live]')!);
const first = () => lastWrite().pages[0]!.tiles[0];

const picked = async (tiles = [tile('light.desk', 1, 1, 'small')]) => {
  const panel = await open(salon([tiles]));
  await click(panel, hit(panel, 0));
  return panel;
};

/** A pointer that goes down on a handle, moves, and is released. */
async function drag(panel: ZelligePanel, side: string, dx: number, dy: number, release = true) {
  const at = (type: string, x: number, y: number) =>
    handle(panel, side).dispatchEvent(
      new PointerEvent(type, { pointerId: 1, clientX: x, clientY: y, bubbles: true }),
    );
  at('pointerdown', 0, 0);
  at('pointermove', dx, dy);
  if (release) at('pointerup', dx, dy);
  await settle(panel);
}

const key = async (panel: ZelligePanel, side: string, name: string) => {
  handle(panel, side).dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
  await settle(panel);
};

describe('the handles', () => {
  it('are four, on the tile picked only, each named', async () => {
    const panel = await open();
    expect(stage(panel).querySelectorAll('.handle')).toHaveLength(0);

    await click(panel, hit(panel, 0));

    expect(
      Array.from(stage(panel).querySelectorAll('.handle'), (one) => one.getAttribute('aria-label')),
    ).toEqual([
      'Pull the top side',
      'Pull the right side',
      'Pull the bottom side',
      'Pull the left side',
    ]);
    expect(words(parts(panel).root)).toContain('Drag a handle to change its shape.');
  });

  it('are not there while the tile is being moved', async () => {
    const panel = await picked();

    hit(panel, 0).dispatchEvent(new KeyboardEvent('keydown', { key: 'm', bubbles: true }));
    await settle(panel);

    expect(stage(panel).querySelectorAll('.handle')).toHaveLength(0);
  });

  it('widen the tile when dragged outwards by a cell, and snap back to one', async () => {
    const panel = await picked();

    await drag(panel, 'right', 120, 0);

    expect(first()).toMatchObject({ size: 'medium', col: 1, row: 1 });
    expect(said(panel)).toBe('Desk lamp is now wide.');

    await drag(panel, 'right', -90, 0);

    expect(first()).toMatchObject({ size: 'small', col: 1, row: 1 });
  });

  it('pull from the left and the top, the other side staying', async () => {
    const panel = await picked();

    await drag(panel, 'left', -120, 0);
    expect(first()).toMatchObject({ size: 'medium', col: 0 });
    await drag(panel, 'top', 0, -110);
    expect(first()).toMatchObject({ size: 'large', col: 0, row: 0 });
  });

  it('write once, at the release, and show the shape while they are dragged', async () => {
    const panel = await picked();

    await drag(panel, 'bottom', 0, 114, false);

    expect(server.writes).toEqual([]);
    expect(stage(panel).querySelector('.reshape')).not.toBeNull();
    handle(panel, 'bottom').dispatchEvent(
      new PointerEvent('pointerup', { pointerId: 1, clientX: 0, clientY: 114, bubbles: true }),
    );
    await settle(panel);
    expect(server.writes).toHaveLength(1);
    expect(first()).toMatchObject({ size: 'tall' });
    expect(stage(panel).querySelector('.reshape')).toBeNull();
  });

  it('toggle the dimension when only touched', async () => {
    const panel = await picked();

    await click(panel, handle(panel, 'bottom'));
    expect(first()).toMatchObject({ size: 'tall' });

    await click(panel, handle(panel, 'top'));
    expect(first()).toMatchObject({ size: 'small', row: 2 });
  });

  it('move nothing towards a taken place, and ring the tile in the way', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const panel = await picked([
      tile('light.desk', 1, 1, 'small'),
      tile('switch.plug', 2, 1, 'small'),
    ]);

    handle(panel, 'right').click();
    await settle(panel);

    expect(server.writes).toEqual([]);
    expect(note(panel)).toBe('The place is taken by Plug: nothing moves.');
    expect(said(panel)).toBe('The place is taken by Plug: nothing moves.');
    expect(stage(panel).querySelector('.blocker')).not.toBeNull();
    // The ring does not stay.
    await vi.advanceTimersByTimeAsync(2000);
    await settle(panel);
    expect(stage(panel).querySelector('.blocker')).toBeNull();
  });

  it('say that a shape does not serve a device', async () => {
    const panel = await picked([tile('switch.plug', 1, 1, 'small')]);

    await click(panel, handle(panel, 'bottom'));

    expect(server.writes).toEqual([]);
    expect(note(panel)).toBe('This shape does not serve this device.');
  });

  it('follow the arrows: outwards to widen, inwards to narrow', async () => {
    const panel = await picked();

    await key(panel, 'left', 'ArrowLeft');
    expect(first()).toMatchObject({ size: 'medium', col: 0 });
    await key(panel, 'left', 'ArrowRight');
    expect(first()).toMatchObject({ size: 'small', col: 1 });
    await key(panel, 'bottom', 'ArrowDown');
    expect(first()).toMatchObject({ size: 'tall' });
    await key(panel, 'bottom', 'ArrowUp');
    expect(first()).toMatchObject({ size: 'small' });
  });

  it('keep the focus on the handle of the side that was pulled', async () => {
    const panel = await picked();
    handle(panel, 'right').focus();

    await key(panel, 'right', 'ArrowRight');

    expect(stage(panel).activeElement?.classList.contains('right')).toBe(true);
  });

  it('change nothing while the connection is down', async () => {
    const panel = await picked();
    server.connected = false;
    panel.hass = hass({ connected: false });
    await settle(panel);

    await click(panel, handle(panel, 'right'));

    expect(server.writes).toEqual([]);
  });

  it('are named in French as in the mockup', async () => {
    const panel = await picked();
    panel.hass = hass({
      states: STATES_NAMED,
      language: 'fr',
      loadBackendTranslation: async () => homeAssistantLocalize('fr'),
    });
    await settle(panel);

    expect(handle(panel, 'left').getAttribute('aria-label')).toBe('Tirer le côté gauche');
    expect(words(inside(parts(panel).root, '.middle'))).toContain(
      'Tire une poignée pour changer sa forme.',
    );
  });
});
