// @vitest-environment happy-dom
// What a wall says of itself to Home Assistant, so that the editor can tell whether a panel
// is there (tasks.md, T145; contracts/wall.md, 4; research.md, R14).
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';

import { PANEL_ID, Presence, SIGNAL_EVERY } from '../src/presence';
import { ZelligeWall } from '../src/zellige-wall';
import { fakeHass } from './fake';
import { mountWall } from './mount';

type Ask = {
  type: string;
  panel_id: string;
  screen_id: string | null;
  page?: string | null;
  asleep?: boolean;
};

/** A Home Assistant that takes the commands of the wall, and may refuse them. */
function server(refuse?: { code: string }) {
  const asked: Ask[] = [];
  const callWS = vi.fn(async (message: Record<string, unknown>) => {
    asked.push(message as unknown as Ask);
    if (refuse) throw refuse;
    return null;
  }) as unknown as NonNullable<Hass['callWS']>;
  return { asked, callWS };
}

const last = <T>(list: T[]): T => list[list.length - 1]!;
const pings = (asked: Ask[]) => asked.filter((one) => one.type === 'zellige/panels/ping');

const mount = (extra: Hass = {}) => mountWall([], [], extra);

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('the signal of a wall', () => {
  it('is sent when the wall starts, with the screen it kept', async () => {
    const home = server();

    await mount({ callWS: home.callWS });

    // At once, before the screens have come; then with the page, once they have.
    expect(pings(home.asked)).toEqual([
      {
        type: 'zellige/panels/ping',
        panel_id: expect.any(String),
        screen_id: 'living',
        page: null,
        asleep: false,
      },
      {
        type: 'zellige/panels/ping',
        panel_id: expect.any(String),
        screen_id: 'living',
        page: '1',
        asleep: false,
      },
    ]);
  });

  it('says « no screen » when the panel kept none', async () => {
    const home = server();
    const presence = new Presence();

    presence.update({ connected: true, callWS: home.callWS }, null, false);
    await vi.advanceTimersByTimeAsync(0);
    presence.stop();

    expect(pings(home.asked).map((one) => one.screen_id)).toEqual([null]);
  });

  it('is sent again each time the panel is given another screen', async () => {
    const home = server();
    const shown = await mount({ callWS: home.callWS });
    home.asked.length = 0;

    (shown.wall as unknown as { choose: (id: string) => void }).choose('kitchen');
    await shown.settle();

    expect(pings(home.asked).map((one) => one.screen_id)).toEqual(['kitchen']);
  });

  it('is not sent twice for the same screen, whatever Home Assistant says in between', async () => {
    const home = server();
    const shown = await mount({ callWS: home.callWS });
    home.asked.length = 0;

    await shown.change();
    await shown.change();

    expect(pings(home.asked)).toHaveLength(0);
  });

  it('is sent every 30 seconds, and the panel being asleep does not stop it', async () => {
    const home = server();
    const shown = await mount({ callWS: home.callWS });
    home.asked.length = 0;

    // Longer than the 60 s the screen waits before it goes to sleep.
    await vi.advanceTimersByTimeAsync(SIGNAL_EVERY * 4);
    await shown.settle();

    expect(shown.wall.shadowRoot!.querySelector<HTMLElement>('.stage')!.style.visibility).toBe(
      'hidden',
    );
    // Four by the clock, and one that said so when the panel fell asleep.
    expect(pings(home.asked)).toHaveLength(5);
    expect(last(pings(home.asked)).asleep).toBe(true);
  });

  it('waits for the connection, and is sent at once when it comes back', async () => {
    const home = server();
    const presence = new Presence();

    presence.update({ connected: false, callWS: home.callWS }, 'living', false);
    await vi.advanceTimersByTimeAsync(SIGNAL_EVERY * 2);
    expect(pings(home.asked)).toHaveLength(0);

    presence.update({ connected: true, callWS: home.callWS }, 'living', false);
    await vi.advanceTimersByTimeAsync(0);
    presence.stop();

    expect(pings(home.asked)).toHaveLength(1);
  });

  it('is sent again once the connection has been lost and found', async () => {
    const home = server();
    const shown = await mount({ callWS: home.callWS });
    await shown.connect(false);
    home.asked.length = 0;

    await shown.connect(true);

    expect(pings(home.asked)).toHaveLength(1);
  });

  it('is not sent when the address of the wall names a screen', async () => {
    const home = server();
    const { hass } = fakeHass({}, { callWS: home.callWS });
    const wall = new ZelligeWall();
    wall.hass = hass;
    // What Home Assistant puts on the element, before it is on the page.
    wall.route = { prefix: '/zellige_wall', path: '/kitchen' };
    document.body.append(wall);
    await vi.advanceTimersByTimeAsync(0);
    await wall.updateComplete;

    await vi.advanceTimersByTimeAsync(SIGNAL_EVERY * 3);

    expect(wall.openedByAddress).toBe(true);
    expect(pings(home.asked)).toHaveLength(0);
    // And no panel is made of it: nothing is kept in the browser either.
    expect(localStorage.getItem(PANEL_ID)).toBeNull();
  });

  it('stops when the wall leaves the page', async () => {
    const home = server();
    const shown = await mount({ callWS: home.callWS });
    home.asked.length = 0;

    shown.wall.remove();
    await vi.advanceTimersByTimeAsync(SIGNAL_EVERY * 3);

    expect(pings(home.asked)).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('starts again when the wall is put back', async () => {
    const home = server();
    const shown = await mount({ callWS: home.callWS });
    shown.wall.remove();
    home.asked.length = 0;

    document.body.append(shown.wall);
    await shown.settle();

    expect(pings(home.asked)).toHaveLength(1);
  });
});

describe('what goes in it', () => {
  it('is an identifier drawn at random, kept in the browser, and the same each time', async () => {
    const home = server();
    await mount({ callWS: home.callWS });
    const first = pings(home.asked)[0]!.panel_id;
    document.body.replaceChildren();
    home.asked.length = 0;

    await mount({ callWS: home.callWS });

    expect(first).toMatch(/^[a-z0-9]{24}$/);
    expect(localStorage.getItem(PANEL_ID)).toBe(first);
    expect(pings(home.asked)[0]!.panel_id).toBe(first);
  });

  it('is different on each panel', async () => {
    const home = server();
    await mount({ callWS: home.callWS });
    const first = pings(home.asked)[0]!.panel_id;
    document.body.replaceChildren();
    localStorage.clear();

    await mount({ callWS: home.callWS });

    expect(last(pings(home.asked)).panel_id).not.toBe(first);
  });

  it('is drawn again when what the browser kept is not an identifier', async () => {
    localStorage.setItem(PANEL_ID, 'Alix, in the kitchen');
    const home = server();

    await mount({ callWS: home.callWS });

    expect(pings(home.asked)[0]!.panel_id).toMatch(/^[a-z0-9]{24}$/);
  });

  it('is drawn without `crypto` too, and kept while the storage is turned off', async () => {
    vi.stubGlobal('crypto', undefined);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('off');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('off');
    });
    const home = server();
    const shown = await mount({ callWS: home.callWS });
    await vi.advanceTimersByTimeAsync(SIGNAL_EVERY);
    await shown.settle();

    const ids = new Set(pings(home.asked).map((one) => one.panel_id));
    vi.unstubAllGlobals();
    vi.restoreAllMocks();

    expect(ids.size).toBe(1);
    expect([...ids][0]).toMatch(/^[a-z0-9]{24}$/);
  });

  it('is nothing more than the identifier, the screen, the page, the sleep and the type', async () => {
    const home = server();
    await mount({ callWS: home.callWS });

    expect(Object.keys(pings(home.asked)[0]!).sort()).toEqual([
      'asleep',
      'page',
      'panel_id',
      'screen_id',
      'type',
    ]);
  });
});

describe('when it fails', () => {
  it('is silent: nothing is shown and nothing is thrown', async () => {
    const home = server({ code: 'unknown_error' });
    const shown = await mount({ callWS: home.callWS });

    await vi.advanceTimersByTimeAsync(SIGNAL_EVERY);
    await shown.settle();

    expect(shown.wall.shadowRoot!.textContent).not.toMatch(/error|panel/i);
  });

  it('is silent too when Home Assistant has no `callWS` yet', async () => {
    const shown = await mountWall([], []);

    await vi.advanceTimersByTimeAsync(SIGNAL_EVERY);

    expect(shown.wall.isConnected).toBe(true);
  });

  it.each(['not_loaded', 'limit_reached'])(
    'does not insist before 30 seconds when Home Assistant says %s',
    async (code) => {
      const home = server({ code });
      const shown = await mount({ callWS: home.callWS });
      expect(pings(home.asked)).toHaveLength(1);

      // Another screen, a moment later: it waits for the next signal.
      (shown.wall as unknown as { choose: (id: string) => void }).choose('kitchen');
      await vi.advanceTimersByTimeAsync(10_000);
      await shown.settle();
      expect(pings(home.asked)).toHaveLength(1);

      await vi.advanceTimersByTimeAsync(SIGNAL_EVERY);
      await shown.settle();

      expect(pings(home.asked).length).toBeGreaterThan(1);
      expect(last(pings(home.asked)).screen_id).toBe('kitchen');
    },
  );

  it('does not wait after another failure: the next screen is told at once', async () => {
    const home = server({ code: 'unknown_error' });
    const shown = await mount({ callWS: home.callWS });
    home.asked.length = 0;

    (shown.wall as unknown as { choose: (id: string) => void }).choose('kitchen');
    await shown.settle();

    expect(pings(home.asked).map((one) => one.screen_id)).toEqual(['kitchen']);
  });
});
