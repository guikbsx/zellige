// @vitest-environment happy-dom
// The proposal of a room (tasks.md, T073, T075; FR-016, FR-018, FR-019, FR-057; mockup ED-8):
// the pages as the wall would show them, how the sizes are chosen, a reason by tile.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass } from '@zellige/shared/hass';
import type { Screen } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';
import type { Proposal, ReasonCode } from '@zellige/shared/websocket/proposal-get';
import { homeAssistantLocalize } from '../../shared/test/localize';

import { reasonText } from '../src/create/reasons';
import { ZelligeEdProposal } from '../src/create/proposal';
import { HOUSE, KITCHEN_SCREEN, salonProposal } from './fake-create';
import { FakeZellige, layoutOf, NO_ROOMS } from './fake-zellige';

const server = new FakeZellige();

interface Given {
  proposal?: Proposal;
  language?: 'en' | 'fr';
  mode?: Screen['mode'];
  busy?: boolean;
  failure?: string;
  connected?: boolean;
}

async function mount({
  proposal = salonProposal(),
  language = 'en',
  mode = 'auto',
  busy = false,
  failure,
  connected = true,
}: Given = {}) {
  const view = document.createElement('zellige-ed-proposal') as ZelligeEdProposal;
  view.hass = server.hass({
    language,
    connected,
    states: {
      // What Home Assistant calls the device wins over what the registry says.
      'light.ceiling': {
        entity_id: 'light.ceiling',
        state: 'on',
        attributes: { friendly_name: 'Ceiling lights' },
      },
    },
  }) as Hass;
  view.localize = homeAssistantLocalize(language);
  view.rooms = NO_ROOMS;
  view.layout = layoutOf(KITCHEN_SCREEN);
  view.catalog = HOUSE;
  view.proposal = proposal;
  // What the page draws is the draft: the proposal in the mode that was chosen.
  view.screen = { ...proposal.screen, mode };
  view.areaName = 'Salon';
  view.busy = busy;
  view.failure = failure as ZelligeEdProposal['failure'];
  document.body.append(view);
  await view.updateComplete;
  return view;
}

const root = (view: ZelligeEdProposal) => view.shadowRoot!;
const words = (node: Node | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim();
const button = (view: ZelligeEdProposal, label: string) =>
  Array.from(root(view).querySelectorAll('button')).find((one) =>
    one.textContent!.trim().startsWith(label),
  )!;
const rows = (view: ZelligeEdProposal) =>
  Array.from(root(view).querySelectorAll('.why tbody tr')).map((row) =>
    Array.from(row.querySelectorAll('td'), (cell) => words(cell)),
  );

function listen(view: ZelligeEdProposal, type: string) {
  const heard: unknown[] = [];
  view.addEventListener(type, (event) => heard.push((event as CustomEvent).detail));
  return heard;
}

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
});

describe('the proposal', () => {
  it('is called by the name of the screen, and says it is a proposal', async () => {
    const view = await mount();

    expect(words(root(view).querySelector('h1'))).toBe('Salon');
    expect(words(root(view).querySelector('.badge'))).toBe('Proposal');
  });

  it('counts the devices and the pages, and says nothing is sent yet', async () => {
    const view = await mount();

    expect(words(root(view).querySelector('.summary h2'))).toBe('12 devices, 2 pages');
    expect(words(root(view).querySelector('.summary p'))).toBe(
      'Here is the screen proposed for Salon. Nothing is sent to a panel until you validate it.',
    );
  });

  it('writes one device and one page when there is only one', async () => {
    const view = await mount({
      proposal: salonProposal({ summary: { devices: 1, pages: 1, by_domain: { light: 1 } } }),
    });

    expect(words(root(view).querySelector('.summary h2'))).toBe('1 device, 1 page');
  });

  it('shows each page as the wall would, read-only, in the mode that was chosen', async () => {
    const view = await mount({ mode: 'dark' });

    const previews = Array.from(root(view).querySelectorAll('zellige-ed-preview')) as unknown as {
      screen: Screen;
      index: number;
      layout: unknown;
    }[];
    expect(previews.map((preview) => preview.index)).toEqual([0, 1]);
    expect(previews.map((preview) => preview.screen.mode)).toEqual(['dark', 'dark']);
    expect(previews[0]!.screen.pages).toHaveLength(2);
    expect(previews[0]!.screen.name).toBe('Salon');
    expect(previews[0]!.layout).toBe((view as unknown as { layout: unknown }).layout);
  });

  it('draws the tiles of the proposal, not those of another screen', async () => {
    const view = await mount();

    const preview = root(view).querySelector('zellige-ed-preview') as unknown as {
      screen: Screen;
    };
    expect(preview.screen.pages[0]!.tiles[0]).toMatchObject({
      kind: 'entity',
      entity_id: 'light.ceiling',
      size: 'large',
    });
  });

  it('names each page, counts its tiles and its free places', async () => {
    const view = await mount();

    expect(
      Array.from(root(view).querySelectorAll('figcaption'), (caption) => words(caption)),
    ).toEqual(['Salon 1 8 tiles, full page', 'Salon 2 6 tiles, 5 free places']);
  });

  it('counts a free place as one place of twelve, a large tile taking four', async () => {
    const view = await mount({
      proposal: salonProposal({
        screen: {
          ...salonProposal().screen,
          pages: [
            { tiles: [{ col: 0, row: 0, size: 'large', kind: 'entity', entity_id: 'light.a' }] },
            { tiles: [{ col: 0, row: 0, size: 'small', kind: 'entity', entity_id: 'light.b' }] },
          ],
        },
      }),
    });

    expect(
      Array.from(root(view).querySelectorAll('figcaption'), (caption) => words(caption)),
    ).toEqual(['Salon 1 1 tile, 8 free places', 'Salon 2 1 tile, 11 free places']);
  });

  it('says how the sizes are chosen: large, medium, small', async () => {
    const view = await mount();

    expect(words(root(view).querySelector('.how h2'))).toBe('How the sizes are chosen');
    expect(Array.from(root(view).querySelectorAll('.how dt'), (term) => words(term))).toEqual([
      'Large',
      'Medium',
      'Small',
    ]);
    expect(words(root(view).querySelector('.how dd'))).toBe(
      'What is adjusted often: brightness, shutter, setpoint.',
    );
  });

  it.each([
    [
      'complete',
      'Sizes and order follow the last 30 days: in each page, the most used come first.',
    ],
    [
      'partial',
      'The last 30 days are only partly known: where there is no history, a device takes the size of its kind.',
    ],
    [
      'none',
      'There is no history to go by: each device takes the size of its kind, in alphabetical order.',
    ],
  ] as const)('says what the history was worth when it is %s', async (history, sentence) => {
    const view = await mount({ proposal: salonProposal({ history }) });

    expect(words(root(view).querySelector('.history'))).toBe(sentence);
  });

  it('promises only what is true after the validation: nothing moves by itself', async () => {
    const view = await mount();

    expect(words(root(view).querySelector('.after h2'))).toBe('After you validate');
    expect(words(root(view).querySelector('.after p'))).toBe(
      'The screen no longer changes without you: if a device joins or leaves the room, nothing moves.',
    );
    expect(words(root(view))!.toLowerCase()).not.toContain('suggestion');
  });
});

describe('why these sizes', () => {
  it('gives the five first tiles, with their size and their reason', async () => {
    const view = await mount();

    expect(words(root(view).querySelector('.why h2'))).toBe('Why these sizes');
    expect(rows(view)).toEqual([
      ['', 'Ceiling lights', 'Large', 'Adjusted 41 times in 30 days'],
      [
        '',
        'shutter',
        'Medium',
        'Adjusted 23 times in 30 days, but a page holds two large tiles at most',
      ],
      ['', 'TV plug', 'Small', 'On and off, nothing to adjust'],
      ['', 'tv', 'Small', 'Read at a glance, rarely adjusted'],
      ['', 'Corner lamp', 'Small', 'No history: the size of this kind of device'],
    ]);
  });

  it('takes the name Home Assistant gives, the registry next, the id last', async () => {
    const view = await mount();

    // « light.ceiling » has a state, « switch.plug » only a registry name, « cover.shutter » neither.
    expect(rows(view).map((row) => row[1]!)).toEqual([
      'Ceiling lights',
      'shutter',
      'TV plug',
      'tv',
      'Corner lamp',
    ]);
  });

  it('shows all of them on request, and takes them back', async () => {
    const view = await mount();

    expect(words(button(view, 'See all'))).toBe('See all 14');
    button(view, 'See all').click();
    await view.updateComplete;

    expect(rows(view)).toHaveLength(14);
    expect(rows(view).at(-1)).toEqual([
      '',
      'All lights off',
      'Small',
      'Turns off every light of the room',
    ]);
    expect(words(button(view, 'Show fewer'))).toBe('Show fewer');

    button(view, 'Show fewer').click();
    await view.updateComplete;

    expect(rows(view)).toHaveLength(5);
  });

  it('has no button when everything is already shown', async () => {
    const proposal = salonProposal();
    const view = await mount({
      proposal: { ...proposal, reasons: proposal.reasons.slice(0, 4) },
    });

    expect(rows(view)).toHaveLength(4);
    expect(root(view).querySelector('.why button')).toBeNull();
  });

  it('draws the size of each tile as the squares of a mockup', async () => {
    const view = await mount();

    const glyphs = Array.from(
      root(view).querySelectorAll('.why tbody tr'),
      (row) => Array.from(row.querySelectorAll('svg rect[data-filled]')).length,
    );
    expect(glyphs.slice(0, 4)).toEqual([4, 2, 1, 1]);
    // A square made in the page's own namespace would draw nothing.
    expect(root(view).querySelector('.why svg rect')!.namespaceURI).toBe(
      'http://www.w3.org/2000/svg',
    );
  });

  it('gives the name of a tile that is not a device: the scene, and « All lights off »', async () => {
    const view = await mount({
      proposal: salonProposal({
        reasons: [
          { ref: 'scene.evening', code: 'scene', count: null },
          { ref: 'lights_off', code: 'lights_off', count: 4 },
        ],
      }),
    });

    expect(rows(view)).toEqual([
      ['', 'Evening', 'Small', 'Scene or action of the room'],
      ['', 'All lights off', 'Small', 'Turns off every light of the room'],
    ]);
  });

  it('leaves out a reason whose tile is not on any page', async () => {
    const view = await mount({
      proposal: salonProposal({
        reasons: [{ ref: 'light.nowhere', code: 'adjusted_often', count: 9 }],
      }),
    });

    expect(rows(view)).toEqual([]);
  });
});

describe('the sentence of each reason', () => {
  const CODES: ReasonCode[] = [
    'adjusted_often',
    'state_glance',
    'toggle_only',
    'domain_shape',
    'large_limit',
    'scene',
    'lights_off',
  ];

  it.each(['en', 'fr'] as const)(
    'exists in %s for every code the server sends, and is no key',
    (language) => {
      const say = sayer(() => homeAssistantLocalize(language));

      for (const code of CODES) {
        const sentence = reasonText(say, { ref: 'light.a', code, count: 12 });
        expect(sentence, code).not.toBe('');
        expect(sentence, code).not.toContain('editor_reason');
        expect(sentence, code).not.toContain('Translation Error');
      }
    },
  );

  it('says the number of adjustments when it is the reason', () => {
    const say = sayer(() => homeAssistantLocalize('fr'));

    expect(reasonText(say, { ref: 'light.a', code: 'adjusted_often', count: 41 })).toBe(
      'Réglé 41 fois en 30 jours',
    );
    expect(reasonText(say, { ref: 'light.a', code: 'large_limit', count: 23 })).toBe(
      'Réglé 23 fois en 30 jours, mais une page ne tient que deux grandes cellules',
    );
  });

  it('never makes up a number: without one, it falls back on the size of the kind', () => {
    const say = sayer(() => homeAssistantLocalize('en'));

    expect(reasonText(say, { ref: 'light.a', code: 'adjusted_often', count: null })).toBe(
      'No history: the size of this kind of device',
    );
    expect(reasonText(say, { ref: 'light.a', code: 'large_limit', count: null })).toBe(
      'No history: the size of this kind of device',
    );
  });
});

describe('what did not fit', () => {
  it('says nothing about it when everything fits', async () => {
    const view = await mount();

    expect(root(view).querySelector('.unplaced')).toBeNull();
  });

  it('says the limit of five pages and names what waits', async () => {
    const view = await mount({
      proposal: salonProposal({
        unplaced: ['light.corner', 'cover.garage'],
        summary: { devices: 70, pages: 5, by_domain: {} },
      }),
    });

    expect(words(root(view).querySelector('.unplaced'))).toBe(
      '2 devices did not fit in five pages, the most a screen holds. ' +
        'They will wait in “Not placed yet”: Corner lamp, garage.',
    );
  });

  it('says one device in the singular', async () => {
    const view = await mount({
      proposal: salonProposal({ unplaced: ['light.corner'] }),
    });

    expect(words(root(view).querySelector('.unplaced'))).toBe(
      '1 device did not fit in five pages, the most a screen holds. ' +
        'It will wait in “Not placed yet”: Corner lamp.',
    );
  });
});

describe('the choices', () => {
  it('cancels by « Cancel » and by the arrow back', async () => {
    const view = await mount();
    const cancelled = listen(view, 'zellige-ed-proposal-cancel');

    button(view, 'Cancel').click();
    root(view).querySelector<HTMLElement>('button[aria-label="Back"]')!.click();

    expect(cancelled).toHaveLength(2);
  });

  it('validates', async () => {
    const view = await mount();
    const validated = listen(view, 'zellige-ed-proposal-validate');

    button(view, 'Validate').click();

    expect(validated).toHaveLength(1);
  });

  it('does not ask twice while the screen is being created', async () => {
    const view = await mount({ busy: true });
    const validated = listen(view, 'zellige-ed-proposal-validate');

    expect(words(button(view, 'Saving…'))).toBe('Saving…');
    button(view, 'Saving…').click();

    expect((button(view, 'Saving…') as HTMLButtonElement).disabled).toBe(true);
    expect((button(view, 'Cancel') as HTMLButtonElement).disabled).toBe(true);
    expect(validated).toEqual([]);
  });

  it('cannot validate while the connection is down', async () => {
    const view = await mount({ connected: false });

    expect((button(view, 'Validate') as HTMLButtonElement).disabled).toBe(true);
  });

  it('says what went wrong, and leaves the proposal where it is', async () => {
    const view = await mount({ failure: 'editor_error_name_taken' });

    const alert = root(view).querySelector('[role="alert"]')!;
    expect(words(alert)).toBe('Another screen already has this name.');
    expect(root(view).querySelectorAll('zellige-ed-preview')).toHaveLength(2);
    expect((button(view, 'Validate') as HTMLButtonElement).disabled).toBe(false);
  });

  it('offers « Touch up first » between « Cancel » and « Validate »', async () => {
    const view = await mount();

    expect(Array.from(root(view).querySelectorAll('.choices button'), (one) => words(one))).toEqual(
      ['Cancel', 'Touch up first', 'Validate'],
    );
  });

  it('asks the page of the creation to open the editor on the draft, and sends nothing', async () => {
    const view = await mount();
    const asked = vi.fn();
    view.addEventListener('zellige-ed-proposal-touch-up', asked);

    (button(view, 'Touch up first') as HTMLButtonElement).click();

    expect(asked).toHaveBeenCalledOnce();
  });
});

describe('in French', () => {
  it('says everything in French', async () => {
    const view = await mount({ language: 'fr' });

    expect(words(root(view).querySelector('.badge'))).toBe('Proposition');
    expect(words(root(view).querySelector('.summary h2'))).toBe('12 appareils, 2 pages');
    expect(
      Array.from(root(view).querySelectorAll('figcaption'), (caption) => words(caption)),
    ).toEqual(['Salon 1 8 cellules, page pleine', 'Salon 2 6 cellules, 5 places libres']);
    expect(words(root(view).querySelector('.how h2'))).toBe('Comment les tailles sont choisies');
    expect(words(root(view).querySelector('.why h2'))).toBe('Pourquoi ces tailles');
    expect(rows(view)[0]).toEqual(['', 'Ceiling lights', 'Grand', 'Réglé 41 fois en 30 jours']);
    expect(words(button(view, 'Voir les'))).toBe('Voir les 14');
    expect(words(button(view, 'Valider'))).toBe('Valider');
    expect(words(button(view, 'Annuler'))).toBe('Annuler');
  });

  it('says what did not fit in French', async () => {
    const view = await mount({
      language: 'fr',
      proposal: salonProposal({ unplaced: ['light.corner', 'cover.garage'] }),
    });

    expect(words(root(view).querySelector('.unplaced'))).toBe(
      "2 appareils n'ont pas tenu sur cinq pages, le maximum d'un écran. " +
        'Ils attendront dans « Pas encore placés » : Corner lamp, garage.',
    );
  });
});

describe('what the proposal never does', () => {
  it('commands no device and calls nothing', async () => {
    const view = await mount();

    for (const one of Array.from(root(view).querySelectorAll('button'))) one.click();

    expect(server.callService).not.toHaveBeenCalled();
    expect(server.callWS).not.toHaveBeenCalled();
  });
});
