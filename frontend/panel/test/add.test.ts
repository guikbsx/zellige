// @vitest-environment happy-dom
// Adding a device to the page (tasks.md, T089, T090; FR-028, FR-030; mockup ED-7): it goes to
// the first free place in the size proposed; with no place, the window « page full » offers
// three ways out, and says what each costs.
import './setup';
import { GRIDS } from '@zellige/shared/formats';
import { afterEach, describe, expect, it } from 'vitest';

import type { Screen, Tile } from '@zellige/shared/layout';

import { freeCells } from '../src/place';
import { applyAdd, planFor, ZelligeEdPageFull, type PageFullInput } from '../src/screen/add';
import { homeAssistantLocalize } from '../../shared/test/localize';
import { screenOf } from './fake-zellige';

const SQUARE = GRIDS.square;

const tile = (id: string, col: number, row: number, size: Tile['size']): Tile => ({
  col,
  row,
  size,
  kind: 'entity',
  entity_id: id,
});

const smalls = (count: number, from = 0): Tile[] =>
  Array.from({ length: count }, (_, at) =>
    tile(`switch.s${from + at}`, at % 4, Math.floor(at / 4), 'small'),
  );

const screenWith = (...pages: Tile[][]): Screen =>
  screenOf('salon', 'Salon', { pages: pages.map((tiles) => ({ tiles })) });

// A large tile, and a small one on each of the eight places left: no place is free.
const crowded = (): Tile[] => [
  tile('cover.a', 0, 0, 'large'),
  ...[
    [2, 0],
    [3, 0],
    [2, 1],
    [3, 1],
    [0, 2],
    [1, 2],
    [2, 2],
    [3, 2],
  ].map(([col, row], at) => tile(`switch.c${at}`, col!, row!, 'small')),
];

describe('where a device goes', () => {
  it('goes to the first free place of the page that is open, in the size its domain proposes', () => {
    const screen = screenWith([tile('light.a', 0, 0, 'medium')], []);

    expect(planFor(screen, 0, 'light.b')).toMatchObject({
      kind: 'direct',
      page: 0,
      size: 'medium',
      spot: { col: 2, row: 0 },
    });
    expect(planFor(screen, 1, 'switch.c')).toMatchObject({
      kind: 'direct',
      page: 1,
      size: 'small',
      spot: { col: 0, row: 0 },
    });
  });

  it('puts a plain tile there, with nothing else, and leaves the screen it was given alone', () => {
    const screen = screenWith([tile('light.a', 0, 0, 'medium')]);
    const before = JSON.stringify(screen);

    const plan = planFor(screen, 0, 'light.b');
    const next = applyAdd(screen, 'light.b', plan.kind === 'direct' ? plan : undefined);

    expect(next.pages[0]!.tiles).toHaveLength(2);
    expect(next.pages[0]!.tiles[1]).toEqual({
      col: 2,
      row: 0,
      size: 'medium',
      kind: 'entity',
      entity_id: 'light.b',
    });
    expect(JSON.stringify(screen)).toBe(before);
  });

  it('never places a device twice on a screen, on whatever page it already is', () => {
    const screen = screenWith([], [tile('light.a', 0, 0, 'small')]);

    expect(planFor(screen, 0, 'light.a')).toEqual({ kind: 'placed', page: 1 });
  });

  it('asks when the page has no place, with the way out of each kind', () => {
    const screen = screenWith(crowded(), smalls(10, 20));
    expect(freeCells(SQUARE, crowded())).toBe(0);

    const plan = planFor(screen, 0, 'light.new');

    expect(plan.kind).toBe('ask');
    if (plan.kind !== 'ask') return;
    expect(plan.free).toBe(0);
    expect(plan.options.map((option) => option.kind)).toEqual(['page', 'shrink', 'new_page']);
  });

  it('puts the device on the page chosen, in the size that fits there', () => {
    const screen = screenWith(smalls(12), smalls(11, 20));
    const plan = planFor(screen, 0, 'light.new');
    if (plan.kind !== 'ask') throw new Error('should ask');

    const option = plan.options.find((one) => one.kind === 'page')!;
    const next = applyAdd(screen, 'light.new', option);

    expect(option).toMatchObject({ page: 1, size: 'small' });
    expect(next.pages[1]!.tiles.at(-1)).toMatchObject({
      entity_id: 'light.new',
      size: 'small',
      col: 3,
      row: 2,
    });
    expect(next.pages[0]!.tiles).toHaveLength(12);
  });

  it('makes a tile smaller, and puts the device in the room that frees', () => {
    const screen = screenWith(crowded());
    const plan = planFor(screen, 0, 'light.new');
    if (plan.kind !== 'ask') throw new Error('should ask');
    const option = plan.options.find((one) => one.kind === 'shrink')!;

    const next = applyAdd(screen, 'light.new', option);

    expect(option).toMatchObject({ kind: 'shrink', page: 0, tile: 0, from: 'large', to: 'medium' });
    expect(next.pages[0]!.tiles[0]).toMatchObject({ entity_id: 'cover.a', size: 'medium' });
    expect(next.pages[0]!.tiles.at(-1)).toMatchObject({
      entity_id: 'light.new',
      size: 'medium',
      col: 0,
      row: 1,
    });
    expect(next.pages[0]!.tiles).toHaveLength(crowded().length + 1);
    expect(freeCells(SQUARE, next.pages[0]!.tiles)).toBe(0);
  });

  it('starts a new page for the device', () => {
    const screen = screenWith(smalls(12));
    const plan = planFor(screen, 0, 'light.new');
    if (plan.kind !== 'ask') throw new Error('should ask');
    const option = plan.options.find((one) => one.kind === 'new_page')!;

    const next = applyAdd(screen, 'light.new', option);

    expect(next.pages).toHaveLength(2);
    expect(next.pages[1]!.tiles).toEqual([
      { col: 0, row: 0, size: 'medium', kind: 'entity', entity_id: 'light.new' },
    ]);
  });

  it('offers no new page on a screen that has five', () => {
    const screen = screenWith(smalls(12), smalls(12), smalls(12), smalls(12), smalls(12));

    const plan = planFor(screen, 0, 'light.new');

    expect(plan.kind).toBe('ask');
    if (plan.kind !== 'ask') return;
    expect(plan.options).toEqual([]);
  });

  it('keeps what the screen holds beyond its pages when a device is added', () => {
    const screen = screenOf('salon', 'Salon', { pages: [{ tiles: [] }], name: 'Salon' });
    const plan = planFor(screen, 0, 'light.new');

    const next = applyAdd(screen, 'light.new', plan.kind === 'direct' ? plan : undefined);

    expect({ ...next, pages: screen.pages }).toEqual(screen);
  });
});

describe('the window « page full »', () => {
  const root = (dialog: ZelligeEdPageFull) => dialog.shadowRoot!;
  const words = (node: ParentNode) => node.textContent!.replace(/\s+/g, ' ').trim();

  async function mount(screen: Screen, language: 'en' | 'fr' = 'en') {
    const plan = planFor(screen, 0, 'light.new');
    if (plan.kind !== 'ask') throw new Error('should ask');
    const dialog = document.createElement('zellige-ed-page-full') as ZelligeEdPageFull;
    const input: PageFullInput = {
      plan,
      name: 'Floor lamp',
      pages: screen.pages.map((_, at) => `Salon ${at + 1}`),
      page: 0,
      tileNames: screen.pages[0]!.tiles.map((one) => one.entity_id ?? ''),
    };
    Object.assign(dialog, { localize: homeAssistantLocalize(language), input });
    document.body.append(dialog);
    await dialog.updateComplete;
    return dialog;
  }

  const radios = (dialog: ZelligeEdPageFull) =>
    Array.from(root(dialog).querySelectorAll<HTMLInputElement>('input[type="radio"]'));

  function heard(dialog: ZelligeEdPageFull, type: string) {
    const details: unknown[] = [];
    dialog.addEventListener(type, (event) => details.push((event as CustomEvent).detail));
    return details;
  }

  afterEach(() => document.body.replaceChildren());

  it('says which page is full and what to do, in the words of ED-7', async () => {
    const dialog = await mount(screenWith(crowded(), smalls(10, 20)));

    expect(words(root(dialog))).toContain('Salon 1 is full');
    expect(words(root(dialog))).toContain(
      'All 12 places of Salon 1 are taken. Where should Floor lamp go?',
    );
    expect(radios(dialog)).toHaveLength(3);
  });

  it('says where each choice leads and what it costs', async () => {
    const dialog = await mount(screenWith(smalls(12), smalls(10, 20)));
    const said = words(root(dialog));

    expect(said).toContain('On Salon 2');
    expect(said).toContain('Places left there: 2. Floor lamp fits in as medium.');
    expect(said).toContain('On a new page');
  });

  it('says what is lost when a tile is made smaller', async () => {
    const dialog = await mount(screenWith(crowded()));

    expect(words(root(dialog))).toContain('You lose its gauge.');
  });

  it('is in French', async () => {
    const dialog = await mount(screenWith(smalls(12)), 'fr');

    expect(words(root(dialog))).toContain('Salon 1 est pleine');
    expect(words(root(dialog))).toContain('Placer Floor lamp');
  });

  it('has the first choice picked, and places the device where the choice leads', async () => {
    const dialog = await mount(screenWith(smalls(12), smalls(10, 20)));
    const chosen = heard(dialog, 'zellige-ed-place-choose');

    expect(radios(dialog).map((radio) => radio.checked)).toEqual([true, false]);
    radios(dialog)[1]!.click();
    root(dialog).querySelector<HTMLButtonElement>('.confirm')!.click();

    expect(chosen).toHaveLength(1);
    expect(chosen[0]).toMatchObject({ option: { kind: 'new_page' } });
  });

  it('cancels, and Escape cancels too', async () => {
    const dialog = await mount(screenWith(smalls(12)));
    const cancelled = heard(dialog, 'zellige-ed-place-cancel');

    root(dialog).querySelector<HTMLButtonElement>('.cancel')!.click();
    root(dialog)
      .querySelector('[role="dialog"]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(cancelled).toHaveLength(2);
  });

  it('says there is no room at all when the screen has five full pages', async () => {
    const dialog = await mount(
      screenWith(smalls(12), smalls(12), smalls(12), smalls(12), smalls(12)),
    );

    expect(words(root(dialog))).toContain(
      'There is no room left on this screen. Remove a tile first.',
    );
    expect(root(dialog).querySelector('.confirm')).toBeNull();
  });
});
