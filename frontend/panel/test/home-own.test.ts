// @vitest-environment happy-dom
// « Shared » and « Own to this screen » (tasks.md, T111; FR-039; US4; mockup ED-9): the sentence
// and the list « Shown on », the copy that « own » starts from, the confirmation of the way back
// that loses the own page, and the header of the page.
import './setup';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Layout, Screen } from '@zellige/shared/layout';

import { screenOf } from './fake-zellige';
import {
  acceptHomeSaves,
  home,
  houseOf,
  openHome,
  room,
  rowNames,
  section,
  SHARED,
  settings,
} from './home-fixtures';
import {
  cleanScreenTests,
  click,
  inside,
  lastWrite,
  parts,
  resetScreenTests,
  server,
  settle,
  words,
} from './screen-fixtures';

let restore = () => {};

beforeEach(() => {
  resetScreenTests();
  restore = acceptHomeSaves();
});

afterEach(() => {
  restore();
  cleanScreenTests();
});

/** Four screens: the living room and two others show the shared page, the office has its own. */
const house = (own: Partial<Screen> = {}): Layout => {
  const layout = houseOf(SHARED, own);
  layout.screens.push(
    screenOf('bureau', 'Bureau', { home: home([room('cuisine', 0, 0, 'small')]) }),
  );
  return layout;
};

const mode = (panel: Parameters<typeof settings>[0], at: number) =>
  settings(panel).querySelectorAll<HTMLButtonElement>('.mode button')[at]!;
const writes = (type: string) => server.writes.filter((write) => write.type === type);

describe('the shared page', () => {
  it('is the starting choice, with a sentence and the screens that show it', async () => {
    const panel = await openHome(house());

    expect(mode(panel, 0).getAttribute('aria-pressed')).toBe('true');
    expect(mode(panel, 1).getAttribute('aria-pressed')).toBe('false');
    expect(words(settings(panel))).toContain(
      'What you change here also changes the Home page of the screens Cuisine and Chambre.',
    );
    expect(
      Array.from(settings(panel).querySelectorAll('.chips li')).map((chip) => words(chip)),
    ).toEqual(['Salon', 'Cuisine', 'Chambre']);
  });

  it('says how many other screens there are, which the header of the page does not (R130)', async () => {
    const panel = await openHome(house());

    expect(words(settings(panel))).toContain('3 other screens');
  });

  it('says that each panel hides its own room, and which one is hidden here (ED-9)', async () => {
    const panel = await openHome(house());

    expect(words(settings(panel))).toContain(
      'Each panel hides its own room. Here it is Salon: the button at the top leads back to it.',
    );

    await click(panel, mode(panel, 1));

    expect(words(settings(panel))).toContain(
      'Each panel hides its own room. Here it is Salon: the button at the top leads back to it.',
    );
  });

  it('is written alone when it changes, and the screen is left as it is', async () => {
    const panel = await openHome(house());

    await click(panel, inside(section(panel, 'On this page').querySelectorAll('li')[1]!, '.row'));
    await click(panel, inside(parts(panel).tile, '.remove'));

    expect(writes('zellige/home/save')).toHaveLength(1);
    expect(writes('zellige/screens/save')).toEqual([]);
  });
});

describe('the page of this screen alone', () => {
  it('starts as a copy of the shared page, writes the screen and not the shared page', async () => {
    const panel = await openHome(house());

    await click(panel, mode(panel, 1));

    expect(writes('zellige/home/save')).toEqual([]);
    expect(lastWrite().home).toEqual({ weather: null, tiles: SHARED.tiles });
    expect(mode(panel, 1).getAttribute('aria-pressed')).toBe('true');
    expect(words(settings(panel))).toContain(
      'This screen has its own Home page. The other screens keep the shared one.',
    );
    expect(settings(panel).querySelector('.chips')).toBeNull();
    expect(rowNames(panel, 'On this page')).toEqual(['Cuisine', 'Evening']);
  });

  it('is independent afterwards: a change goes to the screen, the shared page keeps what it had', async () => {
    const panel = await openHome(house());
    await click(panel, mode(panel, 1));

    await click(panel, inside(section(panel, 'On this page').querySelectorAll('li')[1]!, '.row'));
    await click(panel, inside(parts(panel).tile, '.remove'));

    expect(lastWrite().home!.tiles).toHaveLength(2);
    expect(writes('zellige/home/save')).toEqual([]);
    expect((server.layout.home as { tiles: unknown[] }).tiles).toHaveLength(3);
  });

  it('is the one shown when the screen has it already, without the list of screens', async () => {
    const panel = await openHome(house({ home: home([room('chambre', 0, 0)]) }));

    expect(mode(panel, 1).getAttribute('aria-pressed')).toBe('true');
    expect(rowNames(panel, 'On this page')).toEqual(['Chambre']);
    expect(settings(panel).querySelector('.chips')).toBeNull();
  });

  it('asks before the shared page replaces it, and says that the own page is lost', async () => {
    const panel = await openHome(house({ home: home([room('chambre', 0, 0)]) }));

    await click(panel, mode(panel, 0));

    const dialog = settings(panel).querySelector('zellige-ed-confirm')!;
    expect(words(dialog.shadowRoot!)).toContain('will be lost');
    expect(server.writes).toEqual([]);

    await click(panel, inside(dialog.shadowRoot!, '.cancel'));
    expect(settings(panel).querySelector('zellige-ed-confirm')).toBeNull();
    expect(server.writes).toEqual([]);
    expect(mode(panel, 1).getAttribute('aria-pressed')).toBe('true');
  });

  it('goes back to the shared page when it is confirmed, and the own page is gone', async () => {
    const panel = await openHome(house({ home: home([room('chambre', 0, 0)]) }));
    await click(panel, mode(panel, 0));

    await click(
      panel,
      inside(settings(panel).querySelector('zellige-ed-confirm')!.shadowRoot!, '.confirm'),
    );

    expect(lastWrite().home).toBeNull();
    expect(mode(panel, 0).getAttribute('aria-pressed')).toBe('true');
    expect(rowNames(panel, 'On this page')).toEqual(['Cuisine', 'Evening']);
  });
});

interface Drawn extends HTMLElement {
  head: { name: string; extras: { back: { name: string } } };
  page: { kind: string; weather?: string | null; tiles: Array<{ screen_id?: string }> };
}

describe('the header of the page', () => {
  const drawn = async (panel: Parameters<typeof settings>[0]) => {
    await settle(panel);
    const preview = inside(parts(panel).stage.shadowRoot!, 'zellige-ed-preview').shadowRoot!;
    return inside<Drawn>(preview, 'zellige-page');
  };

  it('is the page Home as the wall draws it, with the room of this panel left out and the way back to it', async () => {
    const panel = await openHome(house());
    const page = await drawn(panel);

    expect(page.page.kind).toBe('home');
    expect(page.head.name).toBe('Home');
    expect(page.head.extras.back.name).toBe('Salon');
    expect(page.page.tiles.map((one) => one.screen_id)).toEqual(['cuisine', undefined]);
  });

  it('shows the weather chosen for the page', async () => {
    const panel = await openHome(houseOf(home([room('cuisine', 0, 0)], 'weather.cabin')));
    const page = await drawn(panel);

    expect(page.page.weather).toBe('weather.cabin');
  });
});
