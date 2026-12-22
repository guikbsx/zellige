// @vitest-environment happy-dom
// The suggestions (tasks.md, T158; FR-006, FR-009, FR-010, FR-049 to FR-052, SC-004; mockups
// ED-1, ED-3, ED-4): the banner of an open screen and the same count on the list, the cards with
// their buttons, the place in dashes in the preview, what « Ignorer » and « Garder » remember,
// and no screen that changes without a gesture.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Layout } from '@zellige/shared/layout';
import { ignoreSuggestion } from '@zellige/shared/websocket/suggestions-ignore';
import { restoreSuggestion } from '@zellige/shared/websocket/suggestions-restore';
import type { Suggestion } from '@zellige/shared/websocket/suggestions-subscribe';

import { homeAssistantLocalize } from '../../shared/test/localize';
import { GO, type Route } from '../src/route';
import { EditorStore } from '../src/store/store';
import type { ZelligeEdList } from '../src/list/list';
import type { ZelligeEdSuggest } from '../src/suggestions/suggest';
import type { ZelligePanel } from '../src/zellige-panel';
import { FakeZellige, layoutOf, NO_ROOMS, screenOf } from './fake-zellige';
import {
  cleanScreenTests,
  click,
  DAY,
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
  words,
} from './screen-fixtures';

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
const GONE: Suggestion = {
  screen_id: 'salon',
  kind: 'gone',
  entity_id: 'cover.shutter',
  since: null,
};

const tell = (...suggestions: Suggestion[]) => {
  server.suggestions = { suggestions, ignored: [] };
};

const FULL = Array.from({ length: 12 }, (_, at) =>
  tile(`light.l${at}`, at % 4, Math.floor(at / 4), 'small'),
);

const suggest = (panel: ZelligePanel) =>
  inside<ZelligeEdSuggest>(parts(panel).root, 'zellige-ed-suggest');
const suggestRoot = (panel: ZelligePanel) => suggest(panel).shadowRoot!;
const cards = (panel: ZelligePanel) =>
  Array.from(suggestRoot(panel).querySelectorAll<HTMLElement>('article'));
const card = (panel: ZelligePanel, name: string) =>
  cards(panel).find((one) => one.getAttribute('aria-label') === name)!;
const buttons = (scope: ParentNode) =>
  Array.from(scope.querySelectorAll<HTMLButtonElement>('button')).map((one) =>
    one.textContent!.trim(),
  );
const press = (panel: ZelligePanel, scope: ParentNode, label: string) =>
  click(
    panel,
    Array.from(scope.querySelectorAll('button')).find((one) => one.textContent!.trim() === label)!,
  );
const saves = () => server.writes.filter((write) => write.type === 'zellige/screens/save');
const target = (panel: ZelligePanel) =>
  parts(panel).stage.shadowRoot!.querySelector<HTMLElement>('.target.dashed');

async function seeSuggestions(panel: ZelligePanel) {
  await press(panel, suggestRoot(panel), 'See');
}

beforeEach(() => {
  resetScreenTests();
  tell();
});
afterEach(() => {
  cleanScreenTests();
  tell();
});

describe('the banner of an open screen', () => {
  it('says how many suggestions wait for this screen, with the way to see them', async () => {
    tell(NEW, SILENT);
    const panel = await open();

    expect(words(suggestRoot(panel))).toBe(
      '2 suggestions for this screen 1 new device, 1 unreachable See',
    );
    expect(cards(panel)).toHaveLength(0);
  });

  it('says what the count is made of, in the order of the mockup, and each kind only when it waits', async () => {
    tell(NEW, { ...NEW, entity_id: 'light.shelf' }, GONE, { ...GONE, entity_id: 'cover.door' });
    const panel = await open();

    expect(words(suggestRoot(panel))).toBe(
      '4 suggestions for this screen 2 new devices, 2 left the room See',
    );

    tell(SILENT, { ...SILENT, entity_id: 'switch.lamp' });
    server.push('zellige/suggestions/subscribe');
    await settle(panel);

    expect(words(suggestRoot(panel))).toBe('2 suggestions for this screen 2 unreachable See');
  });

  it('counts one suggestion in the singular, and the ones of this screen only', async () => {
    tell(NEW, { ...SILENT, screen_id: 'cuisine' });
    const panel = await open();

    expect(words(suggestRoot(panel))).toBe('1 suggestion for this screen 1 new device See');
  });

  it('says nothing when there is nothing to say, nor before the server has spoken', async () => {
    const panel = await open();

    expect(words(suggestRoot(panel))).toBe('');
  });

  it('opens the suggestions of the screen, and writes nothing', async () => {
    tell(NEW, SILENT);
    const panel = await open();

    await seeSuggestions(panel);

    expect(view(panel).localName).toBe('zellige-ed-screen');
    expect(cards(panel)).toHaveLength(2);
    expect(parts(panel).root.querySelector('zellige-ed-tile')).toBeNull();
    expect(server.writes).toEqual([]);
  });

  it('closes the suggestions on the screen, with the tile settings back', async () => {
    tell(NEW);
    const panel = await open();
    await seeSuggestions(panel);

    await press(panel, suggestRoot(panel), 'Back to the screen');

    expect(cards(panel)).toHaveLength(0);
    expect(parts(panel).root.querySelector('zellige-ed-tile')).not.toBeNull();
    expect(words(suggestRoot(panel))).toBe('1 suggestion for this screen 1 new device See');
  });

  it('gives the tile settings back when a tile of the preview is touched', async () => {
    tell(NEW);
    const panel = await open();
    await seeSuggestions(panel);

    await click(
      panel,
      parts(panel).stage.shadowRoot!.querySelector<HTMLButtonElement>('.layer button'),
    );

    expect(cards(panel)).toHaveLength(0);
    expect(parts(panel).root.querySelector('zellige-ed-tile')).not.toBeNull();
  });
});

describe('the cards', () => {
  it('say what a new device is, where it would go, and offer to add, resize or ignore it', async () => {
    tell(NEW);
    const panel = await open();
    await seeSuggestions(panel);

    const one = card(panel, 'Éclairage d’angle');

    expect(words(one)).toContain('New');
    expect(words(one)).toContain('In the room for 2 d');
    expect(words(one)).toContain('In small, on the free place of Salon 1.');
    expect(buttons(one)).toEqual(['Add', 'Other size', 'Ignore']);
  });

  it('say what a device that no longer answers costs the screen, and offer to remove or keep', async () => {
    tell(SILENT);
    const panel = await open();
    await seeSuggestions(panel);

    const one = card(panel, 'Plug');

    expect(words(one)).toContain('No answer');
    expect(words(one)).toContain('No answer for 3 d. The tile stays on Salon 1, greyed out.');
    expect(buttons(one)).toEqual(['Remove from the page', 'Keep']);
  });

  it('say that a device left the room, on the page where its tile is', async () => {
    tell(GONE);
    const panel = await open();
    await seeSuggestions(panel);

    const one = card(panel, 'Shutter');

    expect(words(one)).toContain('Left the room');
    expect(words(one)).toContain(
      'No longer in the room, or no longer exists. The tile stays on Salon 2.',
    );
    expect(buttons(one)).toEqual(['Remove from the page', 'Keep']);
  });

  it('say that nothing is left to report once every suggestion is gone', async () => {
    tell(NEW);
    const panel = await open();
    await seeSuggestions(panel);

    server.setSuggestions({ suggestions: [], ignored: [] });
    await settle(panel);

    expect(words(suggestRoot(panel))).toContain('Nothing to report');
    expect(cards(panel)).toHaveLength(0);
  });

  it('offer no other size to a device that has only one', async () => {
    tell({ ...NEW, sizes: ['small'] });
    const panel = await open();
    await seeSuggestions(panel);

    expect(buttons(card(panel, 'Éclairage d’angle'))).toEqual(['Add', 'Ignore']);
  });
});

describe('the place in dashes', () => {
  it('shows in the preview where the new device would go, and says it', async () => {
    tell(NEW);
    const panel = await open();
    await seeSuggestions(panel);

    expect(target(panel)).not.toBeNull();
    expect(words(parts(panel).root)).toContain(
      'The dashed place shows where Éclairage d’angle would go.',
    );
  });

  it('is not shown on a screen that is not looking at suggestions', async () => {
    tell(NEW);
    const panel = await open();

    expect(target(panel)).toBeNull();
  });

  it('moves with « Other size »: the card and the preview follow', async () => {
    tell(NEW);
    const panel = await open();
    await seeSuggestions(panel);
    const small = target(panel)!.getAttribute('style');

    await press(panel, card(panel, 'Éclairage d’angle'), 'Other size');

    expect(words(card(panel, 'Éclairage d’angle'))).toContain(
      'In medium, on the free place of Salon 1.',
    );
    expect(target(panel)!.getAttribute('style')).not.toBe(small);
  });

  it('goes to the page that has the place', async () => {
    tell({ ...NEW, place: { page: 1, col: 1, row: 0 } });
    const panel = await open(salon([FULL, [tile('cover.shutter', 0, 0, 'small')]]));
    await seeSuggestions(panel);

    expect(target(panel)).not.toBeNull();
    expect(words(card(panel, 'Éclairage d’angle'))).toContain(
      'In small, on the free place of Salon 2.',
    );
  });

  it('follows the card that is looked at', async () => {
    tell(NEW, { ...NEW, entity_id: 'light.kitchen', size: 'medium', sizes: ['medium', 'small'] });
    const panel = await open();
    await seeSuggestions(panel);
    const first = target(panel)!.getAttribute('style');

    card(panel, 'Kitchen light').dispatchEvent(new Event('pointerenter'));
    await settle(panel);

    expect(words(parts(panel).root)).toContain('Kitchen light would go');
    expect(target(panel)!.getAttribute('style')).not.toBe(first);
  });
});

describe('adding a new device', () => {
  it('puts it on the free place shown, in the size proposed, and writes only that', async () => {
    tell(NEW);
    const panel = await open();
    await seeSuggestions(panel);

    await press(panel, card(panel, 'Éclairage d’angle'), 'Add');

    expect(saves()).toHaveLength(1);
    expect(lastWrite().pages[0]!.tiles.at(-1)).toEqual({
      col: 3,
      row: 0,
      size: 'small',
      kind: 'entity',
      entity_id: 'light.corner',
    });
    expect(lastWrite().pages[0]!.tiles).toHaveLength(3);
    expect(server.callService).not.toHaveBeenCalled();
  });

  it('puts it in the size that was chosen', async () => {
    tell(NEW);
    const panel = await open();
    await seeSuggestions(panel);
    await press(panel, card(panel, 'Éclairage d’angle'), 'Other size');

    await press(panel, card(panel, 'Éclairage d’angle'), 'Add');

    expect(lastWrite().pages[0]!.tiles.at(-1)).toMatchObject({
      size: 'medium',
      entity_id: 'light.corner',
    });
  });

  it('puts it on the page that has a place, not on the one in front', async () => {
    tell({ ...NEW, place: { page: 1, col: 1, row: 0 } });
    const panel = await open(salon([FULL, [tile('cover.shutter', 0, 0, 'small')]]));
    await seeSuggestions(panel);

    await press(panel, card(panel, 'Éclairage d’angle'), 'Add');

    expect(lastWrite().pages[0]!.tiles).toHaveLength(12);
    expect(lastWrite().pages[1]!.tiles.at(-1)).toMatchObject({ entity_id: 'light.corner' });
  });

  it('asks where to put it when no page has a place, and writes nothing yet', async () => {
    tell({ ...NEW, place: null });
    const panel = await open(salon([FULL]));
    await seeSuggestions(panel);

    expect(words(card(panel, 'Éclairage d’angle'))).toContain('No free place left');

    await press(panel, card(panel, 'Éclairage d’angle'), 'Add');

    expect(parts(panel).root.querySelector('zellige-ed-page-full')).not.toBeNull();
    expect(saves()).toEqual([]);
  });
});

describe('ignoring, keeping, removing', () => {
  it('« Ignore » is remembered by the server, and the card goes to the ones set aside', async () => {
    tell(NEW, SILENT);
    const panel = await open();
    await seeSuggestions(panel);

    await press(panel, card(panel, 'Éclairage d’angle'), 'Ignore');

    expect(server.writes.at(-1)).toEqual({
      type: 'zellige/suggestions/ignore',
      screen_id: 'salon',
      kind: 'new_device',
      entity_id: 'light.corner',
    });
    expect(cards(panel).map((one) => one.getAttribute('aria-label'))).toEqual(['Plug']);
    expect(words(suggestRoot(panel))).toContain('1 suggestion set aside');
    expect(saves()).toEqual([]);
  });

  it('shows the ones set aside on demand, and takes one back into account', async () => {
    tell(NEW, SILENT);
    const panel = await open();
    await seeSuggestions(panel);
    await press(panel, card(panel, 'Éclairage d’angle'), 'Ignore');

    await press(panel, suggestRoot(panel), '1 suggestion set aside');
    expect(words(suggestRoot(panel))).toContain('Éclairage d’angle');

    await press(panel, suggestRoot(panel), 'Take back into account');

    expect(server.writes.at(-1)).toEqual({
      type: 'zellige/suggestions/restore',
      screen_id: 'salon',
      kind: 'new_device',
      entity_id: 'light.corner',
    });
    expect(cards(panel).map((one) => one.getAttribute('aria-label'))).toEqual([
      'Éclairage d’angle',
      'Plug',
    ]);
  });

  it('counts several ones set aside in the plural, for this screen only', async () => {
    tell(NEW, SILENT);
    server.suggestions.ignored = [
      { ...GONE, marked_at: since(1) },
      { ...GONE, entity_id: 'light.kitchen', marked_at: since(1) },
      { ...GONE, screen_id: 'cuisine', marked_at: since(1) },
    ];
    const panel = await open();
    await seeSuggestions(panel);

    expect(words(suggestRoot(panel))).toContain('2 suggestions set aside');
  });

  it('« Keep » is remembered like « Ignore », with the kind of the suggestion', async () => {
    tell(SILENT);
    const panel = await open();
    await seeSuggestions(panel);

    await press(panel, card(panel, 'Plug'), 'Keep');

    expect(server.writes.at(-1)).toEqual({
      type: 'zellige/suggestions/ignore',
      screen_id: 'salon',
      kind: 'unreachable',
      entity_id: 'switch.plug',
    });
    expect(saves()).toEqual([]);
  });

  it('« Remove from the page » takes the tile off the screen, as the editor does, and can be undone', async () => {
    tell(SILENT);
    const panel = await open();
    await seeSuggestions(panel);

    await press(panel, card(panel, 'Plug'), 'Remove from the page');

    expect(saves()).toHaveLength(1);
    expect(lastWrite().pages[0]!.tiles.map((one) => one.entity_id)).toEqual(['light.desk']);
    expect(lastWrite().pages[1]!.tiles).toHaveLength(1);
    expect(parts(panel).root.querySelector('zellige-ed-undo')).not.toBeNull();
    expect(server.callService).not.toHaveBeenCalled();
  });

  it('tells when the server refuses', async () => {
    tell(NEW);
    const panel = await open();
    await seeSuggestions(panel);
    server.callWS.mockRejectedValueOnce({ code: 'unknown_error' });

    await press(panel, card(panel, 'Éclairage d’angle'), 'Ignore');

    expect(words(suggestRoot(panel))).toContain('That did not work. Try again.');
    expect(cards(panel)).toHaveLength(1);
  });
});

describe('no screen changes by itself (FR-006, SC-004)', () => {
  it('keeps every tile where it is, whatever the server finds, and commands no device', async () => {
    const panel = await open();
    const before = JSON.stringify(server.layout);

    server.setSuggestions({ suggestions: [NEW, SILENT, GONE], ignored: [] });
    await settle(panel);
    await seeSuggestions(panel);
    server.setSuggestions({ suggestions: [GONE], ignored: [] });
    await settle(panel);
    server.setSuggestions({ suggestions: [], ignored: [] });
    await settle(panel);

    expect(server.writes).toEqual([]);
    expect(JSON.stringify(server.layout)).toBe(before);
    expect(server.callService).not.toHaveBeenCalled();
  });

  it('follows the server when a suggestion goes away because the situation is solved', async () => {
    tell(NEW, SILENT);
    const panel = await open();
    await seeSuggestions(panel);

    server.setSuggestions({ suggestions: [SILENT], ignored: [] });
    await settle(panel);

    expect(cards(panel).map((one) => one.getAttribute('aria-label'))).toEqual(['Plug']);
    expect(target(panel)).toBeNull();
  });
});

describe('the feed of the suggestions', () => {
  it('is followed by the editor, with the words of the twins that write', async () => {
    tell(NEW);
    const store = new EditorStore(() => {});
    store.update(server.hass());
    await vi.waitFor(() => expect(store.state.suggestions).toEqual(server.suggestions));

    await ignoreSuggestion(server.hass(), NEW);
    await restoreSuggestion(server.hass(), NEW);

    expect(server.writes.map((write) => write.type)).toEqual([
      'zellige/suggestions/ignore',
      'zellige/suggestions/restore',
    ]);
    store.stop();
  });

  it('writes nothing when there is no connection', async () => {
    const lost = { ...server.hass(), callWS: undefined } as unknown as Hass;

    await expect(ignoreSuggestion(lost, NEW)).rejects.toThrow('No connection');
  });
});

describe('in French', () => {
  it('says the banner and the buttons with the words of the mockups', async () => {
    const element = document.createElement('zellige-ed-suggest') as ZelligeEdSuggest;
    const french = homeAssistantLocalize('fr');
    Object.assign(element, {
      hass: new FakeZellige().hass({ language: 'fr' }),
      localize: french,
      screenId: 'salon',
      screen: salon(),
      state: { rooms: NO_ROOMS, connected: true, suggestions: { suggestions: [NEW], ignored: [] } },
      banner: true,
    });
    document.body.append(element);
    await element.updateComplete;

    expect(words(element.shadowRoot!)).toBe('1 suggestion pour cet écran 1 nouvel appareil Voir');

    element.banner = false;
    await element.updateComplete;

    const one = element.shadowRoot!.querySelector('article')!;
    expect(buttons(one)).toEqual(['Ajouter', 'Autre taille', 'Ignorer']);
    expect(words(element.shadowRoot!)).toContain(
      "L'écran ne change jamais tout seul. Ce qui bouge dans la pièce arrive ici, et c'est toi qui décides.",
    );
  });
});

describe('on the list', () => {
  const SALON = screenOf('salon', 'Salon');
  const CUISINE = screenOf('cuisine', 'Cuisine');
  const CHAMBRE = screenOf('chambre', 'Chambre');

  async function list(
    layout: Layout,
    suggestions: { suggestions: Suggestion[]; ignored: [] } | undefined,
    language: 'en' | 'fr' = 'en',
  ) {
    const element = document.createElement('zellige-ed-list') as ZelligeEdList;
    element.hass = new FakeZellige().hass({ language });
    element.localize = homeAssistantLocalize(language);
    element.state = {
      layout,
      unreadable: { screens: {}, home: 0 },
      rooms: NO_ROOMS,
      catalog: undefined,
      connected: true,
      suggestions,
    };
    document.body.append(element);
    await element.updateComplete;
    return element;
  }

  const lines = (element: ZelligeEdList) =>
    Array.from(element.shadowRoot!.querySelectorAll('.card')).map((one) => ({
      name: one.querySelector('h2')!.textContent,
      suggestions: one.querySelector('.suggestions')?.textContent!.trim(),
    }));
  const filter = (element: ZelligeEdList, label: string) =>
    Array.from(element.shadowRoot!.querySelectorAll<HTMLButtonElement>('.filter button')).find(
      (one) => one.textContent!.trim() === label,
    )!;

  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
  });

  it('says how many suggestions wait on each card, and « Nothing to report » on the others', async () => {
    const element = await list(layoutOf(SALON, CUISINE, CHAMBRE), {
      suggestions: [NEW, SILENT, { ...GONE, screen_id: 'chambre' }],
      ignored: [],
    });

    expect(lines(element)).toEqual([
      { name: 'Salon', suggestions: '2 suggestions waiting' },
      { name: 'Cuisine', suggestions: 'Nothing to report' },
      { name: 'Chambre', suggestions: '1 suggestion waiting' },
    ]);
  });

  it('says in the header how many suggestions wait, the same count as the banners', async () => {
    const element = await list(layoutOf(SALON, CUISINE, CHAMBRE), {
      suggestions: [NEW, SILENT, { ...GONE, screen_id: 'chambre' }],
      ignored: [],
    });

    expect(element.shadowRoot!.querySelector('.count')!.textContent).toBe(
      '3 wall screens · 3 suggestions waiting',
    );
  });

  it('says nothing of suggestions when none wait, in the header and on the cards alike', async () => {
    const element = await list(layoutOf(SALON, CUISINE), { suggestions: [], ignored: [] });

    expect(element.shadowRoot!.querySelector('.count')!.textContent).toBe('2 wall screens');
    expect(lines(element).map((one) => one.suggestions)).toEqual([
      'Nothing to report',
      'Nothing to report',
    ]);
  });

  it('draws nothing about suggestions while the server has not said', async () => {
    const element = await list(layoutOf(SALON, CUISINE), undefined);

    expect(element.shadowRoot!.querySelector('.count')!.textContent).toBe('2 wall screens');
    expect(element.shadowRoot!.querySelector('.filter')).toBeNull();
    expect(lines(element).map((one) => one.suggestions)).toEqual([undefined, undefined]);
  });

  it('keeps the screens that have suggestions with « With suggestions », and all with « All »', async () => {
    const element = await list(layoutOf(SALON, CUISINE, CHAMBRE), {
      suggestions: [NEW],
      ignored: [],
    });
    expect(filter(element, 'All').getAttribute('aria-pressed')).toBe('true');

    filter(element, 'With suggestions').click();
    await element.updateComplete;

    expect(lines(element).map((one) => one.name)).toEqual(['Salon']);
    expect(filter(element, 'With suggestions').getAttribute('aria-pressed')).toBe('true');

    filter(element, 'All').click();
    await element.updateComplete;

    expect(lines(element).map((one) => one.name)).toEqual(['Salon', 'Cuisine', 'Chambre']);
  });

  it('says that no screen has suggestions when the filter finds none', async () => {
    const element = await list(layoutOf(SALON, CUISINE), { suggestions: [], ignored: [] });

    filter(element, 'With suggestions').click();
    await element.updateComplete;

    expect(lines(element)).toEqual([]);
    expect(element.shadowRoot!.textContent).toContain('Nothing to report');
  });

  it('opens the suggestions of a screen from its card', async () => {
    const element = await list(layoutOf(SALON, CUISINE), { suggestions: [NEW], ignored: [] });
    const routes: Route[] = [];
    element.addEventListener(GO, (event) => routes.push((event as CustomEvent<Route>).detail));

    element.shadowRoot!.querySelector<HTMLButtonElement>('.suggestions')!.click();

    expect(routes).toEqual([{ view: 'suggestions', id: 'salon' }]);
  });

  it('is in French', async () => {
    const element = await list(
      layoutOf(SALON, CUISINE),
      { suggestions: [NEW, SILENT], ignored: [] },
      'fr',
    );

    expect(element.shadowRoot!.querySelector('.count')!.textContent).toBe(
      '2 écrans muraux · 2 suggestions en attente',
    );
    expect(lines(element)[1]!.suggestions).toBe('Rien à signaler');
    expect(filter(element, 'Avec suggestions')).toBeDefined();
  });
});
