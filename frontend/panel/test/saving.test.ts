// How the editor writes (research.md, R19; data-model.md, "États d'une écriture"): a gesture
// changes the copy in the page, the whole object is sent, one write at a time, against the
// revision that was read.
import { describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Layout, Screen } from '@zellige/shared/layout';

import { Saver, type Target } from '../src/saving';

const SALON: Screen = {
  id: 'salon',
  rev: 3,
  name: 'Salon',
  area_id: 'salon',
  mode: 'dark',
  sleep_after: 300,
  remind_lights: false,
  header: { temperature: 'sensor.salon_temperature', humidity: null, third: 'sensor.salon_co2' },
  pages: [
    { tiles: [{ col: 0, row: 0, size: 'small', kind: 'entity', entity_id: 'light.desk' }] },
    { tiles: [] },
  ],
  home: { weather: 'weather.home', tiles: [] },
};

const layoutOf = (): Layout => ({
  screens: [structuredClone(SALON), { ...structuredClone(SALON), id: 'cuisine', rev: 1 }],
  home: { rev: 5, weather: null, tiles: [] },
  settings: { rev: 2, color: '#FFE14D', icons: 'zellige' },
});

const SCREEN: Target = { kind: 'screen', id: 'salon' };

const rename = (name: string) => (screen: Screen) => ({ ...screen, name });

/** The server, as a test holds it: every write waits until the test answers it. */
function setup() {
  let layout: Layout | undefined = layoutOf();
  const writes: Array<Record<string, unknown>> = [];
  const waiting: Array<{ resolve: (value: unknown) => void; reject: (error: unknown) => void }> =
    [];
  const callWS = vi.fn((message: Record<string, unknown>) => {
    writes.push(message);
    return new Promise((resolve, reject) => waiting.push({ resolve, reject }));
  });
  const changed = vi.fn();
  const saver = new Saver(changed, () => layout);
  const hass = (extra: Partial<Hass> = {}): Hass => ({ connected: true, callWS, ...extra }) as Hass;
  saver.update(hass());
  return {
    saver,
    writes,
    callWS,
    changed,
    hass,
    /** Home Assistant sends the layout again, as a subscription does. */
    serverNow(next: Layout | undefined) {
      layout = next;
      saver.observe();
    },
    get layout() {
      return layout;
    },
    answer: (index: number, value: unknown) => waiting[index]!.resolve(value),
    refuse: (index: number, code: string) => waiting[index]!.reject({ code, message: code }),
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve));

describe('a gesture', () => {
  it('changes the copy at once and sends the screen whole, as it was read', async () => {
    const { saver, writes } = setup();
    saver.open(SCREEN);

    expect(saver.edit<Screen>(SCREEN, rename('Séjour'))).toBe(true);

    expect(saver.current<Screen>(SCREEN)!.name).toBe('Séjour');
    expect(writes).toEqual([
      {
        type: 'zellige/screens/save',
        base_rev: 3,
        screen: { ...SALON, name: 'Séjour' },
      },
    ]);
    expect(saver.status(SCREEN)).toEqual({ state: 'saving' });
  });

  it('keeps the fields of the screen the editor does not show, as they are', async () => {
    const { saver, writes } = setup();
    saver.open(SCREEN);

    saver.edit<Screen>(SCREEN, rename('Séjour'));

    const sent = (writes[0] as { screen: Screen }).screen;
    expect(sent.mode).toBe('dark');
    expect(sent.sleep_after).toBe(300);
    expect(sent.remind_lights).toBe(false);
    expect(sent.header).toEqual(SALON.header);
    expect(sent.home).toEqual(SALON.home);
  });

  it("does not touch what the server sent: the copy is the page's own", () => {
    const { saver, layout } = setup();
    saver.open(SCREEN);

    saver.edit<Screen>(SCREEN, (screen) => {
      screen.pages[0]!.tiles.pop();
      return { ...screen };
    });

    expect(layout!.screens[0]!.pages[0]!.tiles).toHaveLength(1);
  });

  it('takes the revision the server gives back, for the next write', async () => {
    const { saver, writes, answer } = setup();
    saver.open(SCREEN);
    saver.edit<Screen>(SCREEN, rename('A'));

    answer(0, { rev: 4 });
    await flush();
    expect(saver.status(SCREEN)).toEqual({ state: 'saved' });
    saver.edit<Screen>(SCREEN, rename('B'));

    expect(writes.map((write) => write.base_rev)).toEqual([3, 4]);
  });

  it('is the only write in flight: what comes meanwhile goes in one write after it', async () => {
    const { saver, writes, answer } = setup();
    saver.open(SCREEN);
    saver.edit<Screen>(SCREEN, rename('A'));
    saver.edit<Screen>(SCREEN, rename('AB'));
    saver.edit<Screen>(SCREEN, (screen) => ({ ...screen, mode: 'light' }));

    expect(writes).toHaveLength(1);
    answer(0, { rev: 4 });
    await flush();

    expect(writes).toHaveLength(2);
    expect(writes[1]).toMatchObject({
      base_rev: 4,
      screen: { name: 'AB', mode: 'light' },
    });
    expect(saver.status(SCREEN)).toEqual({ state: 'saving' });
    answer(1, { rev: 5 });
    await flush();
    expect(saver.status(SCREEN)).toEqual({ state: 'saved' });
    expect(writes).toHaveLength(2);
  });

  it('writes « Maison » and the settings by their own commands, without their revision', async () => {
    const { saver, writes } = setup();
    saver.open({ kind: 'home' });
    saver.open({ kind: 'settings' });

    saver.edit<Layout['home']>({ kind: 'home' }, (home) => ({ ...home, weather: 'weather.home' }));
    saver.edit<Layout['settings']>({ kind: 'settings' }, (settings) => ({
      ...settings,
      color: '#1B2A6B',
    }));

    expect(writes).toEqual([
      {
        type: 'zellige/home/save',
        base_rev: 5,
        home: { weather: 'weather.home', actions: null, hidden_areas: [] },
      },
      {
        type: 'zellige/settings/save',
        base_rev: 2,
        settings: { color: '#1B2A6B', icons: 'zellige' },
      },
    ]);
  });

  it('is refused for an object that was not opened', () => {
    const { saver, writes } = setup();

    expect(saver.edit<Screen>(SCREEN, rename('A'))).toBe(false);

    expect(writes).toEqual([]);
  });

  it('tells the page each time the state of a write changes', async () => {
    const { saver, changed, answer } = setup();
    saver.open(SCREEN);
    changed.mockClear();

    saver.edit<Screen>(SCREEN, rename('A'));
    expect(changed).toHaveBeenCalledTimes(1);
    answer(0, { rev: 4 });
    await flush();

    expect(changed).toHaveBeenCalledTimes(2);
  });
});

describe('a write that fails', () => {
  it('leaves the gesture on the screen and says why, with a way to try again', async () => {
    const { saver, writes, refuse, answer } = setup();
    saver.open(SCREEN);
    saver.edit<Screen>(SCREEN, rename('Cuisine'));

    refuse(0, 'name_taken');
    await flush();

    expect(saver.status(SCREEN)).toEqual({ state: 'failed', code: 'name_taken' });
    expect(saver.current<Screen>(SCREEN)!.name).toBe('Cuisine');

    saver.retry(SCREEN);
    expect(saver.status(SCREEN)).toEqual({ state: 'saving' });
    expect(writes).toHaveLength(2);
    expect(writes[1]).toEqual(writes[0]);
    answer(1, { rev: 4 });
    await flush();
    expect(saver.status(SCREEN)).toEqual({ state: 'saved' });
  });

  it('sends the next gesture with the failed one, which is part of the same copy', async () => {
    const { saver, writes, refuse } = setup();
    saver.open(SCREEN);
    saver.edit<Screen>(SCREEN, rename('Cuisine'));
    refuse(0, 'invalid_screen');
    await flush();

    saver.edit<Screen>(SCREEN, (screen) => ({ ...screen, mode: 'light' }));

    expect(writes[1]).toMatchObject({ screen: { name: 'Cuisine', mode: 'light' } });
  });

  it('does not take any other error for a conflict, even one it does not know', async () => {
    const { saver, refuse } = setup();
    saver.open(SCREEN);
    saver.edit<Screen>(SCREEN, rename('A'));

    refuse(0, 'something_new');
    await flush();

    expect(saver.status(SCREEN)).toEqual({ state: 'failed', code: 'something_new' });
  });

  it('has no code when the error has none', async () => {
    const { saver, callWS } = setup();
    saver.open(SCREEN);
    callWS.mockRejectedValueOnce(new Error('boom'));

    saver.edit<Screen>(SCREEN, rename('A'));
    await flush();

    expect(saver.status(SCREEN)).toEqual({ state: 'failed' });
  });

  it('retries nothing that has not failed', async () => {
    const { saver, writes } = setup();
    saver.open(SCREEN);

    saver.retry(SCREEN);

    expect(writes).toEqual([]);
  });
});

describe('a screen that changed elsewhere', () => {
  it('stops the writes when the server answers `conflict`, and keeps nothing for later', async () => {
    const { saver, writes, refuse } = setup();
    saver.open(SCREEN);
    saver.edit<Screen>(SCREEN, rename('A'));

    refuse(0, 'conflict');
    await flush();

    expect(saver.status(SCREEN)).toEqual({ state: 'conflict' });
    expect(saver.conflicts()).toEqual([SCREEN]);
    expect(saver.edit<Screen>(SCREEN, rename('B'))).toBe(false);
    expect(writes).toHaveLength(1);
    expect(saver.current<Screen>(SCREEN)!.name).toBe('A');
  });

  it('takes a screen the server no longer has for one that changed', async () => {
    const { saver, refuse } = setup();
    saver.open(SCREEN);
    saver.edit<Screen>(SCREEN, rename('A'));

    refuse(0, 'not_found');
    await flush();

    expect(saver.status(SCREEN)).toEqual({ state: 'conflict' });
  });

  it('sees it before any gesture, when the subscription brings a newer revision', () => {
    const t = setup();
    t.saver.open(SCREEN);
    const next = layoutOf();
    next.screens[0]!.rev = 4;
    next.screens[0]!.name = 'Séjour';

    t.serverNow(next);

    expect(t.saver.status(SCREEN)).toEqual({ state: 'conflict' });
    expect(t.saver.edit<Screen>(SCREEN, rename('A'))).toBe(false);
    expect(t.writes).toEqual([]);
  });

  it('sees a screen that was deleted elsewhere', () => {
    const t = setup();
    t.saver.open(SCREEN);
    const next = layoutOf();
    next.screens.shift();

    t.serverNow(next);

    expect(t.saver.status(SCREEN)).toEqual({ state: 'conflict' });
  });

  it('does not take what the server sends again, as it is, for a change elsewhere', () => {
    const t = setup();
    t.saver.open(SCREEN);

    t.serverNow(layoutOf());

    expect(t.saver.status(SCREEN)).toEqual({ state: 'saved' });
  });

  it('does not take its own write for a change elsewhere: its event comes before its answer', async () => {
    const t = setup();
    t.saver.open(SCREEN);
    t.saver.edit<Screen>(SCREEN, rename('A'));
    const next = layoutOf();
    next.screens[0]!.rev = 4;
    next.screens[0]!.name = 'A';

    t.serverNow(next);
    expect(t.saver.status(SCREEN)).toEqual({ state: 'saving' });
    t.answer(0, { rev: 4 });
    await flush();

    expect(t.saver.status(SCREEN)).toEqual({ state: 'saved' });
  });

  it('sees a write of somebody else that came right after its own', async () => {
    const t = setup();
    t.saver.open(SCREEN);
    t.saver.edit<Screen>(SCREEN, rename('A'));
    const next = layoutOf();
    next.screens[0]!.rev = 5;

    t.serverNow(next);
    t.answer(0, { rev: 4 });
    await flush();

    expect(t.saver.status(SCREEN)).toEqual({ state: 'conflict' });
    expect(t.writes).toHaveLength(1);
  });

  it('gives the screen back as the server has it, on reload', () => {
    const t = setup();
    t.saver.open(SCREEN);
    const next = layoutOf();
    next.screens[0]!.rev = 4;
    next.screens[0]!.name = 'Séjour';
    t.serverNow(next);

    expect(t.saver.reload(SCREEN)).toBe(true);

    expect(t.saver.status(SCREEN)).toEqual({ state: 'saved' });
    expect(t.saver.current<Screen>(SCREEN)!.name).toBe('Séjour');
    t.saver.edit<Screen>(SCREEN, rename('Terrasse'));
    expect(t.writes[0]).toMatchObject({ base_rev: 4 });
  });

  it('says so when a reload finds nothing: the screen is gone', () => {
    const t = setup();
    t.saver.open(SCREEN);
    const next = layoutOf();
    next.screens.shift();
    t.serverNow(next);

    expect(t.saver.reload(SCREEN)).toBe(false);

    expect(t.saver.conflicts()).toEqual([]);
    expect(t.saver.current<Screen>(SCREEN)).toBeUndefined();
  });

  it('is told about each object on its own', async () => {
    const t = setup();
    t.saver.open(SCREEN);
    t.saver.open({ kind: 'settings' });
    const next = layoutOf();
    next.settings.rev = 3;

    t.serverNow(next);

    expect(t.saver.status(SCREEN)).toEqual({ state: 'saved' });
    expect(t.saver.status({ kind: 'settings' })).toEqual({ state: 'conflict' });
  });
});

describe('without a connection (FR-008)', () => {
  it('sends nothing and keeps nothing for later', () => {
    const t = setup();
    t.saver.open(SCREEN);

    t.saver.update(t.hass({ connected: false }));

    expect(t.saver.status(SCREEN)).toEqual({ state: 'offline' });
    expect(t.saver.edit<Screen>(SCREEN, rename('A'))).toBe(false);
    expect(t.writes).toEqual([]);
    expect(t.saver.current<Screen>(SCREEN)!.name).toBe('Salon');
  });

  it('does not take the failure of a write that was on its way for an error to show', async () => {
    const t = setup();
    t.saver.open(SCREEN);
    t.saver.edit<Screen>(SCREEN, rename('A'));

    t.saver.update(t.hass({ connected: false }));
    t.refuse(0, 'connection_lost');
    await flush();

    expect(t.saver.status(SCREEN)).toEqual({ state: 'offline' });
  });

  it('comes back to the real state when the connection does: the copy is dropped', async () => {
    const t = setup();
    t.saver.open(SCREEN);
    t.saver.edit<Screen>(SCREEN, rename('A'));
    t.saver.update(t.hass({ connected: false }));
    t.refuse(0, 'connection_lost');
    await flush();

    t.saver.update(t.hass());
    // The layout the page holds is still that of before the outage: nothing is written on it.
    expect(t.saver.edit<Screen>(SCREEN, rename('B'))).toBe(false);
    const next = layoutOf();
    next.screens[0]!.rev = 4;
    next.screens[0]!.name = 'Écrit pendant la coupure';
    t.serverNow(next);

    expect(t.saver.status(SCREEN)).toEqual({ state: 'saved' });
    expect(t.saver.current<Screen>(SCREEN)!.name).toBe('Écrit pendant la coupure');
    t.saver.edit<Screen>(SCREEN, rename('B'));
    expect(t.writes[1]).toMatchObject({ base_rev: 4 });
  });

  it('does not write while Home Assistant has not given its connection yet', () => {
    const t = setup();
    t.saver.open(SCREEN);

    t.saver.update(undefined);

    expect(t.saver.edit<Screen>(SCREEN, rename('A'))).toBe(false);
    expect(t.writes).toEqual([]);
  });

  it('keeps no answer that comes from before the outage', async () => {
    const t = setup();
    t.saver.open(SCREEN);
    t.saver.edit<Screen>(SCREEN, rename('A'));
    t.saver.update(t.hass({ connected: false }));
    t.saver.update(t.hass());

    t.answer(0, { rev: 4 });
    await flush();

    expect(t.saver.status(SCREEN).state).not.toBe('saving');
    expect(t.saver.current<Screen>(SCREEN)!.name).toBe('Salon');
  });
});

describe('opening and closing', () => {
  it('opens nothing the server does not have', () => {
    const t = setup();

    expect(t.saver.open({ kind: 'screen', id: 'cave' })).toBe(false);
  });

  it("draws the server's object while the object is not open", () => {
    const t = setup();

    expect(t.saver.current<Screen>(SCREEN)!.name).toBe('Salon');
  });

  it('lets go of the copy on close', () => {
    const t = setup();
    t.saver.open(SCREEN);
    t.saver.edit<Screen>(SCREEN, rename('A'));

    t.saver.close(SCREEN);

    expect(t.saver.edit<Screen>(SCREEN, rename('B'))).toBe(false);
    expect(t.saver.status(SCREEN)).toEqual({ state: 'saved' });
  });

  it('opens an object once: a second open keeps the copy', () => {
    const t = setup();
    t.saver.open(SCREEN);
    t.saver.edit<Screen>(SCREEN, rename('A'));

    t.saver.open(SCREEN);

    expect(t.saver.current<Screen>(SCREEN)!.name).toBe('A');
  });
});
