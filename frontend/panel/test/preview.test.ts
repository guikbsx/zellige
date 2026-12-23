// @vitest-environment happy-dom
// The drawing of a screen in the editor: the page the wall draws, in the mode of the screen,
// read-only (tasks.md, T013 and T065).
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ZelligeTile } from '@zellige/shared/draw/tile';

import { ZelligeEdPreview } from '../src/preview';
import { FakeZellige, layoutOf, NO_ROOMS, screenOf } from './fake-zellige';

const server = new FakeZellige();

async function mount(properties: Partial<ZelligeEdPreview>) {
  const preview = document.createElement('zellige-ed-preview') as ZelligeEdPreview;
  Object.assign(preview, { hass: server.hass(), rooms: NO_ROOMS }, properties);
  document.body.append(preview);
  await settle(preview);
  return preview;
}

async function settle(preview: ZelligeEdPreview) {
  for (let turn = 0; turn < 3; turn += 1) {
    await new Promise((resolve) => setTimeout(resolve));
    await preview.updateComplete;
  }
}

const tiles = (preview: ZelligeEdPreview) =>
  Array.from(preview.shadowRoot!.querySelectorAll<ZelligeTile>('zellige-tile'));

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('the preview of a screen', () => {
  it('draws the first page of the screen, with its name and its tiles, read-only', async () => {
    const salon = screenOf('salon', 'Salon', { mode: 'dark' });
    const preview = await mount({ layout: layoutOf(salon), screen: salon });

    expect(preview.shadowRoot!.querySelector('zellige-page header h1')!.textContent).toBe('Salon');
    expect(tiles(preview)).toHaveLength(2);
    for (const tile of tiles(preview)) {
      expect(tile.readonly).toBe(true);
      expect(tile.shadowRoot!.querySelector('button')).toBeNull();
    }
  });

  it.each([
    ['portrait', '480px', '822px'],
    ['landscape', '708px', '480px'],
  ] as const)(
    'gives a %s page its own size, which its header and dots follow',
    async (format, width, height) => {
      const screen = screenOf('salon', 'Salon', { format });
      const preview = await mount({ layout: layoutOf(screen), screen });

      const page = preview.shadowRoot!.querySelector<HTMLElement>('zellige-page')!;

      expect([page.style.width, page.style.height]).toEqual([width, height]);
    },
  );

  it.each([
    ['of a room', ['living'], 1],
    ['of the whole house', [], 0],
  ] as const)(
    'draws the way to « Maison » as the wall does on the screen %s',
    async (_, areas, n) => {
      const screen = screenOf('salon', 'Salon', { area_ids: [...areas] });
      const preview = await mount({ layout: layoutOf(screen), screen });

      expect(preview.shadowRoot!.querySelectorAll('header .round.home')).toHaveLength(n);
    },
  );

  it('draws the page it is asked for', async () => {
    const salon = screenOf('salon', 'Salon', {
      pages: [
        { tiles: [{ col: 0, row: 0, size: 'small', kind: 'entity', entity_id: 'light.desk' }] },
        { tiles: [] },
      ],
    });

    const preview = await mount({ layout: layoutOf(salon), screen: salon, index: 1 });

    expect(tiles(preview)).toHaveLength(0);
  });

  it('draws nothing while it has no screen or no layout', async () => {
    const preview = await mount({});

    expect(preview.shadowRoot!.querySelector('zellige-page')).toBeNull();
  });

  it.each([
    ['dark', '#111210'],
    ['light', '#f1f2ee'],
  ] as const)('is %s when the screen is, whatever the editor is', async (mode, paper) => {
    const screen = screenOf('salon', 'Salon', { mode });
    const preview = await mount({ layout: layoutOf(screen), screen });

    const frame = preview.shadowRoot!.querySelector<HTMLElement>('.frame')!;

    expect(frame.style.getPropertyValue('--paper')).toBe(paper);
  });

  it('follows the sun for a screen in auto mode', async () => {
    const screen = screenOf('salon', 'Salon', { mode: 'auto' });
    const night = server.hass({
      states: {
        ...server.hass().states,
        'sun.sun': { entity_id: 'sun.sun', state: 'below_horizon', attributes: {} },
      },
    });

    const preview = await mount({ layout: layoutOf(screen), screen, hass: night });

    expect(
      preview.shadowRoot!.querySelector<HTMLElement>('.frame')!.style.getPropertyValue('--paper'),
    ).toBe('#111210');
  });

  it('takes the colour of the installation', async () => {
    const screen = screenOf('salon', 'Salon', { mode: 'light' });
    const layout = layoutOf(screen);
    layout.settings.color = '#1B2A6B';

    const preview = await mount({ layout, screen });

    expect(
      preview.shadowRoot!.querySelector<HTMLElement>('.frame')!.style.getPropertyValue('--accent'),
    ).toBe('#1B2A6B');
  });

  it('is scaled to the room it is given, and is not an interface of its own', async () => {
    const screen = screenOf('salon', 'Salon');
    const preview = document.createElement('zellige-ed-preview') as ZelligeEdPreview;
    vi.spyOn(preview, 'getBoundingClientRect').mockReturnValue({ width: 240 } as DOMRect);
    let resize = () => {};
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resize = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    Object.assign(preview, { hass: server.hass(), layout: layoutOf(screen), screen });
    document.body.append(preview);
    await settle(preview);

    resize();
    await settle(preview);

    const page = preview.shadowRoot!.querySelector<HTMLElement>('.page')!;
    expect(page.style.transform).toBe('scale(0.5)');
    expect(preview.shadowRoot!.querySelector('.frame')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('stops watching its size when it leaves the page', async () => {
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect = disconnect;
      },
    );
    const preview = await mount({});

    preview.remove();

    expect(disconnect).toHaveBeenCalledOnce();
  });

  it('never commands a device, whatever is done to what it draws', async () => {
    const screen = screenOf('salon', 'Salon');
    const preview = await mount({ layout: layoutOf(screen), screen });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const down = (target: Element, type: string) => {
      const event = new Event(type, { bubbles: true, composed: true });
      Object.assign(event, { clientX: 50, clientY: 50, pointerId: 1, button: 0, isPrimary: true });
      target.dispatchEvent(event);
    };

    for (const tile of tiles(preview)) {
      for (const target of [tile, ...Array.from(tile.shadowRoot!.querySelectorAll('*'))]) {
        down(target, 'pointerdown');
        vi.advanceTimersByTime(600);
        down(target, 'pointerup');
        (target as HTMLElement).click?.();
      }
    }

    expect(server.callService).not.toHaveBeenCalled();
    expect(server.callWS).not.toHaveBeenCalled();
  });
});
