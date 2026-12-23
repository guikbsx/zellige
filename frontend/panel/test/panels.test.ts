// @vitest-environment happy-dom
// « Connect a panel », and whether a panel is there (tasks.md, T147; FR-046 to FR-048;
// mockups ED-1, ED-5, ED-10; research.md, R14).
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Layout } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';
import type { PanelsEvent, WallPanel } from '@zellige/shared/websocket/panels-subscribe';
import { homeAssistantLocalize } from '../../shared/test/localize';

import { ZelligeEdPresence } from '../src/panels/line';
import { ZelligeEdPanels } from '../src/panels/panels';
import {
  ageOf,
  agoText,
  nameOfPanel,
  ONLINE_WITHIN,
  presenceOf,
  type PanelsState,
} from '../src/panels/presence';
import { BACK, GO, type Route } from '../src/route';
import type { EditorState } from '../src/store/store';
import { FakeZellige, layoutOf, NO_ROOMS, panelOf, screenOf } from './fake-zellige';

const NOW = '2026-12-22T09:40:12+00:00';
const AT = Date.parse('2026-12-22T09:40:12Z');
const ONE = 'k3m9x2q7v1b8n4c6';
const TWO = 'b7d2f9a4c1e8m5q3';

const SALON = screenOf('salon', 'Salon');
const CUISINE = screenOf('cuisine', 'Cuisine');

/** What the page holds of the panels, as of `now`, a moment after the server sent it. */
const heard = (panels: WallPanel[], now = NOW): PanelsState => ({
  now,
  panels,
  received: Date.parse(now),
});

/** A panel last heard `seconds` before the server's `NOW`. */
const seen = (id: string, number: number, seconds: number, extra: Partial<WallPanel> = {}) =>
  panelOf(id, number, {
    seen_at: new Date(AT - seconds * 1000).toISOString().replace('.000Z', '+00:00'),
    ...extra,
  });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(AT);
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
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const say = sayer(() => homeAssistantLocalize('en'));

describe('what the server says of the panels', () => {
  it('counts the age from the time of the server, then from the clock of the page', () => {
    const state = heard([seen(ONE, 1, 12)]);

    expect(ageOf(state, state.panels[0]!, AT)).toBe(12);
    expect(ageOf(state, state.panels[0]!, AT + 30_000)).toBe(42);
  });

  it('never goes below zero, whatever the two clocks say', () => {
    const state = heard([seen(ONE, 1, -5)]);

    expect(ageOf(state, state.panels[0]!, AT - 60_000)).toBe(0);
  });

  it('takes a panel for online up to two minutes after its last signal', () => {
    const matches = () => true;

    const at = (seconds: number) => presenceOf(heard([seen(ONE, 1, seconds)]), matches, AT).kind;

    expect(ONLINE_WITHIN).toBe(120);
    expect(at(0)).toBe('online');
    expect(at(119)).toBe('online');
    expect(at(120)).toBe('offline');
  });

  it('says « none » when no panel matches', () => {
    expect(presenceOf(heard([seen(ONE, 1, 3)]), () => false, AT)).toEqual({ kind: 'none' });
  });

  it('writes the age in the unit that says the most', () => {
    expect([0, 12, 59, 60, 119, 3600, 7500, 86_400, 200_000].map((s) => agoText(s, say))).toEqual([
      '0 s',
      '12 s',
      '59 s',
      '1 min',
      '1 min',
      '1 h',
      '2 h',
      '1 d',
      '2 d',
    ]);
  });

  it('calls a panel « Panel N » until it is given a name', () => {
    expect(nameOfPanel(panelOf(ONE, 3), say)).toBe('Panel 3');
    expect(nameOfPanel(panelOf(ONE, 3, { name: 'Kitchen wall' }), say)).toBe('Kitchen wall');
  });
});

async function line(
  props: Partial<Pick<ZelligeEdPresence, 'panels' | 'screenId' | 'panelId'>>,
  language: 'en' | 'fr' = 'en',
) {
  const element = document.createElement('zellige-ed-presence') as ZelligeEdPresence;
  element.localize = homeAssistantLocalize(language);
  Object.assign(element, props);
  document.body.append(element);
  await element.updateComplete;
  return element;
}
const read = (element: Element) => element.shadowRoot!.textContent!.replace(/\s+/g, ' ').trim();

describe('the state of the panels of a screen (FR-047)', () => {
  it('says nothing before the server has said anything', async () => {
    const element = await line({ screenId: 'salon' });

    expect(read(element)).toBe('');
  });

  it('says « No panel » when none shows the screen, though others show another one', async () => {
    const element = await line({
      screenId: 'salon',
      panels: heard([seen(ONE, 1, 3, { screen_id: 'cuisine' })]),
    });

    expect(read(element)).toBe('No panel');
  });

  it('says « Online », with the name of the panel and when it was seen', async () => {
    const element = await line({
      screenId: 'salon',
      panels: heard([seen(ONE, 1, 12, { screen_id: 'salon' })]),
    });

    expect(read(element)).toBe('Online Panel 1 · seen 12 s ago');
    expect(element.shadowRoot!.querySelector('.pill')!.classList.contains('online')).toBe(true);
  });

  it('uses the name an administrator gave', async () => {
    const element = await line({
      screenId: 'salon',
      panels: heard([seen(ONE, 1, 12, { screen_id: 'salon', name: 'Kitchen wall' })]),
    });

    expect(read(element)).toBe('Online Kitchen wall · seen 12 s ago');
  });

  it('counts the panels when several show the screen', async () => {
    const element = await line({
      screenId: 'salon',
      panels: heard([
        seen(ONE, 1, 12, { screen_id: 'salon' }),
        seen(TWO, 2, 40, { screen_id: 'salon' }),
        seen('c'.repeat(16), 3, 5, { screen_id: 'cuisine' }),
      ]),
    });

    expect(read(element)).toBe('Online 2 panels online');
  });

  it('counts only the panels that are online, and says nothing of the one that left', async () => {
    const element = await line({
      screenId: 'salon',
      panels: heard([
        seen(ONE, 1, 12, { screen_id: 'salon' }),
        seen(TWO, 2, 3 * 3600, { screen_id: 'salon' }),
      ]),
    });

    expect(read(element)).toBe('Online Panel 1 · seen 12 s ago');
  });

  it('says « Offline for 2 h » since the last time any of them was heard', async () => {
    const element = await line({
      screenId: 'salon',
      panels: heard([
        seen(ONE, 1, 2 * 3600 + 20, { screen_id: 'salon', name: 'Kitchen wall' }),
        seen(TWO, 2, 5 * 3600, { screen_id: 'salon' }),
      ]),
    });

    expect(read(element)).toBe('Offline for 2 h 2 panels');
    expect(element.shadowRoot!.querySelector('.pill')!.classList.contains('online')).toBe(false);
  });

  it('says the name of the only panel that is offline', async () => {
    const element = await line({
      screenId: 'salon',
      panels: heard([seen(ONE, 1, 130, { screen_id: 'salon' })]),
    });

    expect(read(element)).toBe('Offline for 2 min Panel 1');
  });

  it('can tell of one panel, wherever it is', async () => {
    const element = await line({
      panelId: TWO,
      panels: heard([seen(ONE, 1, 5), seen(TWO, 2, 30, { screen_id: 'cuisine' })]),
    });

    expect(read(element)).toBe('Online Panel 2 · seen 30 s ago');
  });

  it('goes on counting by itself, and falls offline without a new event', async () => {
    const element = await line({
      screenId: 'salon',
      panels: heard([seen(ONE, 1, 100, { screen_id: 'salon' })]),
    });
    expect(read(element)).toBe('Online Panel 1 · seen 1 min ago');

    await vi.advanceTimersByTimeAsync(30_000);
    await element.updateComplete;

    expect(read(element)).toBe('Offline for 2 min Panel 1');
  });

  it('does not count with the clock of the browser: only the time that has passed since', async () => {
    const panels = heard([seen(ONE, 1, 12, { screen_id: 'salon' })]);
    // A browser whose clock is a year ahead of the server's.
    vi.setSystemTime(AT + 365 * 86_400_000);
    panels.received = Date.now();

    const element = await line({ screenId: 'salon', panels });

    expect(read(element)).toBe('Online Panel 1 · seen 12 s ago');
  });

  it('stops counting when it leaves the page', async () => {
    const element = await line({ screenId: 'salon', panels: heard([]) });
    expect(vi.getTimerCount()).toBe(1);

    element.remove();

    expect(vi.getTimerCount()).toBe(0);
  });

  it('is in French, with the words of the mockups', async () => {
    const online = await line(
      { screenId: 'salon', panels: heard([seen(ONE, 1, 12, { screen_id: 'salon' })]) },
      'fr',
    );
    const offline = await line(
      { screenId: 'salon', panels: heard([seen(ONE, 1, 7300, { screen_id: 'salon' })]) },
      'fr',
    );
    const none = await line({ screenId: 'cuisine', panels: heard([]) }, 'fr');
    const several = await line(
      {
        screenId: 'salon',
        panels: heard([
          seen(ONE, 1, 12, { screen_id: 'salon' }),
          seen(TWO, 2, 12, { screen_id: 'salon' }),
        ]),
      },
      'fr',
    );

    expect(read(online)).toBe('En ligne Panneau 1 · vu il y a 12 s');
    expect(read(offline)).toBe('Hors ligne depuis 2 h Panneau 1');
    expect(read(none)).toBe('Aucun panneau');
    expect(read(several)).toBe('En ligne 2 panneaux en ligne');
  });
});

// The page of the guide.

const stateOf = (layout: Layout | undefined, panels?: PanelsState): EditorState => ({
  layout,
  unreadable: { screens: {}, home: 0 },
  rooms: NO_ROOMS,
  catalog: undefined,
  panels,
  connected: true,
});

async function open(
  options: {
    layout?: Layout;
    panels?: WallPanel[];
    language?: 'en' | 'fr';
    accounts?: boolean;
    /** Home Assistant refuses the question about the accounts. */
    refused?: boolean;
  } = {},
) {
  const server = new FakeZellige(options.layout ?? layoutOf(SALON, CUISINE));
  if (options.accounts !== undefined) server.hasNonAdmin = options.accounts;
  if (options.refused) server.callWS.mockRejectedValue({ code: 'unauthorized' });
  server.panels = { now: NOW, panels: options.panels ?? [] };
  const language = options.language ?? 'en';
  const guide = document.createElement('zellige-ed-panels') as ZelligeEdPanels;
  guide.hass = server.hass({ language }) as Hass;
  guide.localize = homeAssistantLocalize(language);
  // What the page does with the feed of the panels: it hands the last event to the view.
  await server.connection.subscribeMessage<PanelsEvent>(
    (event) => {
      guide.state = stateOf(server.layout, { ...event, received: Date.parse(event.now) });
    },
    { type: 'zellige/panels/subscribe' },
  );
  document.body.append(guide);
  const routes: Route[] = [];
  const backs: Event[] = [];
  guide.addEventListener(BACK, (event) => backs.push(event));
  guide.addEventListener(GO, (event) => routes.push((event as CustomEvent<Route>).detail));
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(0);
    await guide.updateComplete;
  };
  await settle();
  /** The server tells the page of other panels. */
  const hear = async (panels: WallPanel[]) => {
    server.setPanels(panels);
    await settle();
  };
  return { guide, server, routes, backs, settle, hear };
}

const root = (guide: ZelligeEdPanels) => guide.shadowRoot!;
const steps = (guide: ZelligeEdPanels) => Array.from(root(guide).querySelectorAll('.step'));
const words = (element: Element) => element.textContent!.replace(/\s+/g, ' ').trim();
const button = (guide: ZelligeEdPanels, label: string) =>
  Array.from(root(guide).querySelectorAll('button')).find(
    (one) => (one.getAttribute('aria-label') ?? one.textContent!.trim()) === label,
  )!;
/** The elements that end or unlink a panel, each with its own button and question. */
const actions = (guide: ZelligeEdPanels) =>
  Array.from(root(guide).querySelectorAll('zellige-ed-panel-action'));
const action = (guide: ZelligeEdPanels, label: string) =>
  actions(guide)
    .map((one) => one.shadowRoot!.querySelector<HTMLButtonElement>('button')!)
    .find((one) => one?.getAttribute('aria-label') === label);
const asked = (guide: ZelligeEdPanels, label: string) =>
  actions(guide)
    .find((one) => one.shadowRoot!.querySelector(`button[aria-label="${label}"]`))!
    .shadowRoot!.querySelector('zellige-ed-ask')!.shadowRoot!;

describe('the guide in four steps (FR-046)', () => {
  it('has four steps: the account, the screen, the address, the wait', async () => {
    const { guide } = await open();

    expect(root(guide).querySelector('h1')!.textContent).toBe('Connect a panel');
    expect(steps(guide).map((step) => step.querySelector('h2')!.textContent)).toEqual([
      'Account of the panel',
      'Screen to show',
      'Address to open on the panel',
      'Waiting for the panel',
    ]);
  });

  it('says that an account without administrator rights exists', async () => {
    const { guide, server } = await open({ accounts: true });

    expect(words(steps(guide)[0]!)).toContain('An account without administrator rights exists');
    expect(steps(guide)[0]!.querySelector('a')).toBeNull();
    expect(server.writes.map((one) => one.type)).toContain('zellige/accounts/summary');
  });

  it('says there is none, and sends to the people page of Home Assistant, in the whole window', async () => {
    const { guide } = await open({ accounts: false });

    const first = steps(guide)[0]!;
    const link = first.querySelector('a')!;

    expect(words(first)).toContain('no account without administrator rights yet');
    expect(link.textContent!.trim()).toBe('Open the people page');
    expect(link.getAttribute('href')).toBe('/config/person');
    expect(link.getAttribute('target')).toBe('_top');
  });

  it('creates no account', async () => {
    const { server } = await open({ accounts: false });

    const asked = server.writes.map((one) => one.type);

    expect(asked).toEqual(['zellige/accounts/summary']);
  });

  it('says it could not check, and still shows the way to the accounts', async () => {
    const { guide } = await open({ refused: true });

    expect(words(steps(guide)[0]!)).toContain('could not be checked');
    expect(steps(guide)[0]!.querySelector('a')).not.toBeNull();
  });

  it('lists the screens, the first one chosen, and says what the wait is for', async () => {
    const { guide, settle } = await open();

    const choice = root(guide).querySelector('select')!;
    expect(Array.from(choice.options).map((one) => one.textContent!.trim())).toEqual([
      'Salon',
      'Cuisine',
    ]);
    expect(words(steps(guide)[3]!)).toContain('Waiting for a panel that shows “Salon”.');

    choice.value = 'cuisine';
    choice.dispatchEvent(new Event('change'));
    await settle();

    expect(words(steps(guide)[3]!)).toContain('Waiting for a panel that shows “Cuisine”.');
  });

  it('tells that the screen is picked on the panel itself', async () => {
    const { guide } = await open();

    expect(words(steps(guide)[1]!)).toContain('touching its name in the list');
  });

  it('asks for a screen first when there is none, and waits for no screen', async () => {
    const { guide } = await open({ layout: layoutOf() });

    expect(root(guide).querySelector('select')).toBeNull();
    expect(words(steps(guide)[1]!)).toContain('Create a screen first');
    expect(words(steps(guide)[3]!)).not.toContain('Waiting for a panel that shows');
    expect(words(steps(guide)[3]!)).toContain('updates as soon as the panel connects');
  });

  it('gives the one address of the wall, whatever the screen', async () => {
    const { guide, settle } = await open();
    const field = () => root(guide).querySelector<HTMLInputElement>('.address input')!;
    const first = field().value;

    const choice = root(guide).querySelector('select')!;
    choice.value = 'cuisine';
    choice.dispatchEvent(new Event('change'));
    await settle();

    expect(first).toBe(`${window.location.origin}/zellige_wall`);
    expect(field().value).toBe(first);
    expect(field().readOnly).toBe(true);
    expect(words(steps(guide)[2]!)).toContain('Sign in once with the account of the panel');
  });

  it('copies the address, and says it did', async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { guide, settle } = await open();

    button(guide, 'Copy').click();
    await settle();

    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/zellige_wall`);
    expect(button(guide, 'Copied')).toBeDefined();

    await vi.advanceTimersByTimeAsync(2500);
    await guide.updateComplete;

    expect(button(guide, 'Copy')).toBeDefined();
  });

  it('selects the address when the page cannot copy, so that it can be copied by hand', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          throw new Error('not secure');
        },
      },
      configurable: true,
    });
    const { guide, settle } = await open();
    const field = root(guide).querySelector<HTMLInputElement>('.address input')!;
    const select = vi.spyOn(field, 'select');

    button(guide, 'Copy').click();
    await settle();

    expect(select).toHaveBeenCalled();
    expect(button(guide, 'Copy')).toBeDefined();
  });

  it('puts nothing of an installation in its words: no address, no name', async () => {
    const { guide } = await open();

    const written = words(root(guide) as unknown as Element);

    expect(written).not.toMatch(/https?:\/\/(?!localhost)/);
    expect(written).not.toMatch(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);
  });

  it('puts one action only forward: copying the address, then « Done »', async () => {
    const { guide, hear } = await open();
    const forward = () => Array.from(root(guide).querySelectorAll('.btn.primary'), words);

    expect(forward()).toEqual(['Copy']);
    await hear([seen(ONE, 1, 1, { screen_id: 'salon' })]);
    expect(forward()).toEqual(['Done']);
  });

  it('closes on « Later »', async () => {
    const { guide, routes, backs } = await open();

    button(guide, 'Later').click();

    // Back to the view that opened the guide (specs/007, FR-042).
    expect(backs).toHaveLength(1);
    expect(routes).toEqual([]);
  });
});

describe('the wait for the panel (FR-046, FR-048)', () => {
  it('names the screen of a panel that connects, without being reloaded', async () => {
    const { guide, hear } = await open();
    expect(words(steps(guide)[3]!)).toContain('Waiting for a panel');

    await hear([seen(ONE, 1, 2, { screen_id: 'cuisine' })]);

    expect(words(steps(guide)[3]!)).toContain('Panel 1 is connected and shows “Cuisine”.');
    expect(steps(guide)[3]!.classList.contains('done')).toBe(true);
    expect(button(guide, 'Done')).toBeDefined();
    expect(root(guide).querySelector('.spinner')).toBeNull();
  });

  it('says it is connected when it has no screen yet, and follows it when it picks one', async () => {
    const { guide, hear } = await open();

    await hear([seen(ONE, 1, 1)]);
    expect(words(steps(guide)[3]!)).toContain('Panel 1 is connected. Touch the name of a screen');

    await hear([seen(ONE, 1, 1, { screen_id: 'salon' })]);
    expect(words(steps(guide)[3]!)).toContain('Panel 1 is connected and shows “Salon”.');
  });

  it('does not take for new a panel it already knew when it opened', async () => {
    const known = [seen(ONE, 1, 3600, { screen_id: 'salon' })];
    const { guide, hear } = await open({ panels: known });

    expect(words(steps(guide)[3]!)).toContain('Waiting for a panel');

    await hear([seen(ONE, 1, 10, { screen_id: 'salon' })]);

    expect(words(steps(guide)[3]!)).toContain('Waiting for a panel');
  });

  it('takes for arrived a panel it knew that is now on another screen', async () => {
    const { guide, hear } = await open({ panels: [seen(ONE, 1, 3600, { screen_id: 'salon' })] });

    await hear([seen(ONE, 1, 2, { screen_id: 'cuisine' })]);

    expect(words(steps(guide)[3]!)).toContain('Panel 1 is connected and shows “Cuisine”.');
  });

  it('keeps to the first panel that arrives', async () => {
    const { guide, hear } = await open();

    await hear([seen(ONE, 1, 2, { screen_id: 'salon' })]);
    await hear([
      seen(ONE, 1, 2, { screen_id: 'salon' }),
      seen(TWO, 2, 1, { screen_id: 'cuisine' }),
    ]);

    expect(words(steps(guide)[3]!)).toContain('Panel 1 is connected and shows “Salon”.');
    expect(action(guide, 'Delete Panel 2')).toBeDefined();
    expect(action(guide, 'Delete Panel 1')).toBeUndefined();
  });

  it('proposes « Panel 1 » as its name, and renames it', async () => {
    const { guide, server, hear, settle } = await open();
    await hear([seen(ONE, 1, 2, { screen_id: 'salon' })]);
    const field = root(guide).querySelector<HTMLInputElement>('.name input')!;
    const save = button(guide, 'Save the name') as HTMLButtonElement;

    expect(field.placeholder).toBe('Panel 1');
    expect(field.value).toBe('');
    expect(field.maxLength).toBe(40);
    expect(save.disabled).toBe(true);

    field.value = '  Kitchen wall ';
    field.dispatchEvent(new Event('input'));
    await settle();
    expect(save.disabled).toBe(false);
    save.click();
    await settle();

    expect(server.writes).toContainEqual({
      type: 'zellige/panels/rename',
      panel_id: ONE,
      name: 'Kitchen wall',
    });
    expect(words(steps(guide)[3]!)).toContain('Kitchen wall is connected');
  });

  it('takes the name back with an empty field', async () => {
    const { guide, server, hear, settle } = await open();
    await hear([seen(ONE, 1, 2, { screen_id: 'salon', name: 'Kitchen wall' })]);
    const field = root(guide).querySelector<HTMLInputElement>('.name input')!;

    field.value = '';
    field.dispatchEvent(new Event('input'));
    await settle();
    (button(guide, 'Save the name') as HTMLButtonElement).click();
    await settle();

    expect(server.writes).toContainEqual({
      type: 'zellige/panels/rename',
      panel_id: ONE,
      name: null,
    });
  });

  it('says so when the name could not be saved, and keeps what was typed', async () => {
    const { guide, server, hear, settle } = await open();
    await hear([seen(ONE, 1, 2, { screen_id: 'salon' })]);
    server.callWS.mockRejectedValue({ code: 'not_loaded' });
    const field = root(guide).querySelector<HTMLInputElement>('.name input')!;

    field.value = 'Kitchen wall';
    field.dispatchEvent(new Event('input'));
    await settle();
    (button(guide, 'Save the name') as HTMLButtonElement).click();
    await settle();

    expect(root(guide).querySelector('[role="alert"]')!.textContent).toBe(
      'That did not work. Try again.',
    );
    expect(root(guide).querySelector<HTMLInputElement>('.name input')!.value).toBe('Kitchen wall');
  });

  it('closes on « Done » once the panel is there', async () => {
    const { guide, routes, backs, hear } = await open();
    await hear([seen(ONE, 1, 2, { screen_id: 'salon' })]);

    button(guide, 'Done').click();

    // Back to the view that opened the guide (specs/007, FR-042).
    expect(backs).toHaveLength(1);
    expect(routes).toEqual([]);
  });
});

describe('the panels it knows', () => {
  it('shows nothing when none is known', async () => {
    const { guide } = await open();

    expect(root(guide).querySelector('.known')).toBeNull();
  });

  it('lists them with their state, their screen and the ways to name or end them', async () => {
    const { guide } = await open({
      panels: [
        seen(ONE, 1, 12, { screen_id: 'salon', name: 'Kitchen wall' }),
        seen(TWO, 2, 7300, { screen_id: 'gone' }),
      ],
    });

    const rows = Array.from(root(guide).querySelectorAll('.known li'));

    expect(rows.map((row) => words(row.querySelector('p')!))).toEqual([
      'Shows “Salon”',
      'Shows no screen',
    ]);
    expect(
      rows.map((row) =>
        words(row.querySelector('zellige-ed-presence')!.shadowRoot as unknown as Element),
      ),
    ).toEqual(['Online Kitchen wall · seen 12 s ago', 'Offline for 2 h Panel 2']);
    expect(action(guide, 'Delete Kitchen wall')).toBeDefined();
    expect(action(guide, 'Delete Panel 2')).toBeDefined();
    // A panel that shows a screen can be unlinked from it.
    expect(action(guide, 'Unlink Kitchen wall')).toBeDefined();
    // Their name and their end are folded until the panel is opened.
    expect(rows.map((row) => row.querySelector('details')!.open)).toEqual([false, false]);
  });

  it('says « Home » for a panel that shows the generated screen', async () => {
    const { guide } = await open({ panels: [seen(ONE, 1, 12, { screen_id: '_home' })] });

    expect(words(root(guide).querySelector('.known li p')!)).toBe('Shows “Home”');
  });

  it('deletes a panel, even online, after a yes that says what it will show', async () => {
    const { guide, server, settle } = await open({
      panels: [seen(ONE, 1, 12, { screen_id: 'salon', name: 'Kitchen wall' })],
    });

    action(guide, 'Delete Kitchen wall')!.click();
    await settle();
    const question = asked(guide, 'Delete Kitchen wall');
    expect(words(question.querySelector('h2')!)).toBe('Delete “Kitchen wall”?');
    expect(words(question.querySelector('#lines')!)).toBe(
      'It will say “Panel removed”, with a way to connect it again. The screen “Salon” stays.',
    );
    expect(server.writes.filter((one) => one.type === 'zellige/panels/delete')).toEqual([]);

    (question.querySelector('.btn.danger') as HTMLButtonElement).click();
    await settle();

    expect(server.writes).toContainEqual({ type: 'zellige/panels/delete', panel_id: ONE });
    expect(root(guide).querySelector('.known')).toBeNull();
  });

  it('writes nothing when the question is answered with no', async () => {
    const { guide, server, settle } = await open({ panels: [seen(ONE, 1, 12)] });
    action(guide, 'Delete Panel 1')!.click();
    await settle();

    (asked(guide, 'Delete Panel 1').querySelector('.btn') as HTMLButtonElement).click();
    await settle();

    expect(server.writes.filter((one) => one.type === 'zellige/panels/delete')).toEqual([]);
  });

  it('unlinks a panel at once: it stays known, on no screen', async () => {
    const { guide, server, settle } = await open({
      panels: [seen(ONE, 1, 12, { screen_id: 'salon' })],
    });

    action(guide, 'Unlink Panel 1')!.click();
    await settle();

    expect(server.writes).toContainEqual({ type: 'zellige/panels/dissociate', panel_id: ONE });
    expect(words(root(guide).querySelector('.known li p')!)).toBe('Shows no screen');
    // It was there already: unlinked is not arrived.
    expect(words(steps(guide)[3]!)).toContain('Waiting for a panel');
  });

  it('says so when a panel could not be deleted', async () => {
    const { guide, server, settle } = await open({
      panels: [seen(ONE, 1, 12, { screen_id: 'salon' })],
    });
    server.callWS.mockRejectedValue({ code: 'not_found' });

    action(guide, 'Delete Panel 1')!.click();
    await settle();
    (asked(guide, 'Delete Panel 1').querySelector('.btn.danger') as HTMLButtonElement).click();
    await settle();

    expect(words(asked(guide, 'Delete Panel 1').querySelector('[role="alert"]')!)).toBe(
      'That did not work. Try again.',
    );
  });

  it('commands no device, and writes nothing but the panels', async () => {
    const { guide, server, hear, settle } = await open({
      panels: [seen(ONE, 1, 12, { screen_id: 'salon' })],
    });
    await hear([seen(ONE, 1, 12, { screen_id: 'salon' }), seen(TWO, 2, 1)]);

    for (const one of Array.from(root(guide).querySelectorAll('button'))) one.click();
    for (const one of actions(guide)) one.shadowRoot!.querySelector('button')?.click();
    await settle();

    expect(server.callService).not.toHaveBeenCalled();
    expect(
      server.writes
        .map((one) => one.type as string)
        .filter((type) => !type.startsWith('zellige/panels/')),
    ).toEqual(['zellige/accounts/summary']);
  });
});

describe('the guide in French', () => {
  it('uses the words of the mockups', async () => {
    const { guide, hear } = await open({ language: 'fr', accounts: false });

    expect(root(guide).querySelector('h1')!.textContent).toBe('Brancher un panneau');
    expect(steps(guide).map((step) => step.querySelector('h2')!.textContent)).toEqual([
      'Compte du panneau',
      'Écran à afficher',
      'Adresse à ouvrir sur le panneau',
      'En attente du panneau',
    ]);
    expect(words(steps(guide)[3]!)).toContain('On attend un panneau qui montre « Salon ».');
    expect(button(guide, 'Copier')).toBeDefined();
    expect(button(guide, 'Plus tard')).toBeDefined();
    expect(steps(guide)[0]!.querySelector('a')!.textContent!.trim()).toBe(
      'Ouvrir la page des personnes',
    );

    await hear([seen(ONE, 1, 2, { screen_id: 'salon' })]);

    expect(words(steps(guide)[3]!)).toContain('Panneau 1 est connecté et montre « Salon ».');
    expect(button(guide, 'Terminé')).toBeDefined();
  });
});
