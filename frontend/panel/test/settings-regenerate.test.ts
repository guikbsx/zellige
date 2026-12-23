// @vitest-environment happy-dom
// « Regenerate from the room » (tasks.md, T122; FR-020; mockup ED-12): the proposal first, with
// what would be lost; nothing is written until « Validate »; validated, only the pages change.
import './setup';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Page } from '@zellige/shared/layout';

import { lossOf } from '../src/settings/regenerate';
import { salonProposal } from './fake-create';
import { FakeSettings, GARAGE, KITCHEN, SALON } from './fake-settings';
import { layoutOf } from './fake-zellige';
import {
  button,
  clean,
  lastSaved,
  openSettings,
  page,
  prepare,
  press,
  saves,
  settle,
  view,
  words,
} from './settings-fixtures';

beforeEach(prepare);
afterEach(clean);

const asked = (panel: Parameters<typeof page>[0]) =>
  page(panel).querySelector('zellige-ed-ask')?.shadowRoot ?? undefined;

const proposalOf = (panel: Parameters<typeof page>[0]) =>
  view(panel).shadowRoot!.querySelector('zellige-ed-regenerate')!.shadowRoot!;

const shown = (panel: Parameters<typeof page>[0]) =>
  proposalOf(panel).querySelector('zellige-ed-proposal')?.shadowRoot ?? undefined;

const proposals = (server: FakeSettings) =>
  server.writes.filter((write) => write.type === 'zellige/proposal/get');

/** The panel on the proposal, after « Regenerate from the room » and « See the proposal ». */
async function proposed(server = new FakeSettings()) {
  const panel = await openSettings(server);
  await press(panel, page(panel), 'Regenerate from the room');
  await press(panel, asked(panel)!, 'See the proposal');
  return { server, panel };
}

describe('what the proposal takes from the pages', () => {
  const tile = (entity: string, extra = {}) =>
    ({ col: 0, row: 0, size: 'small', kind: 'entity', entity_id: entity, ...extra }) as const;

  it('counts the tiles that are not in it, and the names and icons chosen by hand', () => {
    const current: Page[] = [
      { tiles: [tile('light.a', { name: 'Reading' }), tile('light.b')] },
      {
        tiles: [
          tile('light.c', { icon: 'plug' }),
          { col: 1, row: 0, size: 'small', kind: 'screen', screen_id: 'x' },
        ],
      },
    ];
    const proposed: Page[] = [{ tiles: [tile('light.a'), tile('light.c')] }];

    const { gone, custom } = lossOf(current, proposed);

    expect(gone.map((one) => one.entity_id ?? one.screen_id)).toEqual(['light.b', 'x']);
    expect(custom).toBe(2);
  });

  it('loses nothing when the same devices come back', () => {
    const pages: Page[] = [
      {
        tiles: [tile('light.a'), { col: 2, row: 0, size: 'small', kind: 'screen', screen_id: 'x' }],
      },
    ];

    expect(lossOf(pages, structuredClone(pages))).toEqual({ gone: [], custom: 0 });
  });
});

describe('the way in', () => {
  it('is there for a screen that has a room, and not for one that has none', async () => {
    const panel = await openSettings(new FakeSettings());
    expect(() => button(page(panel), 'Regenerate from the room')).not.toThrow();
    clean();
    prepare();

    const garage = await openSettings(new FakeSettings(), 'garage');
    expect(() => button(page(garage), 'Regenerate from the room')).toThrow();
    expect(GARAGE.area_ids).toEqual([]);
  });

  it('asks first, and says that nothing changes on the panel before the proposal is validated', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    await press(panel, page(panel), 'Regenerate from the room');

    const question = words(asked(panel));
    expect(question).toContain('Regenerate from the room?');
    expect(question).toContain(
      'You will see a proposal first, without anything changing on the panel.',
    );
    expect(question).toContain(
      'If you validate it, it replaces your changes on Salon 1 and Salon 2. The row of actions stays as it is.',
    );
    expect(proposals(server)).toHaveLength(0);
  });

  it('asks for nothing when the person says no', async () => {
    const server = new FakeSettings();
    const panel = await openSettings(server);

    await press(panel, page(panel), 'Regenerate from the room');
    await press(panel, asked(panel)!, 'Cancel');

    expect(asked(panel)).toBeUndefined();
    expect(server.writes).toHaveLength(0);
  });
});

describe('the proposal', () => {
  it('is asked for the room of the screen, and written nowhere', async () => {
    const { server, panel } = await proposed();

    expect(proposals(server)).toEqual([{ type: 'zellige/proposal/get', area_ids: ['salon'] }]);
    expect(saves(server)).toHaveLength(0);
    expect(words(shown(panel)!.querySelector('h1'))).toBe('Salon');
    expect(words(shown(panel))).toContain('Proposal');
  });

  it('says what is lost before anything is validated', async () => {
    const { panel } = await proposed();

    const notice = words(proposalOf(panel).querySelector('.notice'));
    expect(notice).toContain(
      'Validating replaces the content of every page of “Salon”. Its name, rooms, mode, sleep, header and actions stay as they are.',
    );
    // The garden light is on the pages and not in the proposal.
    expect(notice).toContain(
      'One tile of your screen is not in the proposal and goes: light.garden.',
    );
    // The name written on the ceiling light and the icon of the plug.
    expect(notice).toContain('2 names or icons you chose are replaced.');
  });

  it('does not offer to touch it up: it is not a draft the editor of the screen can take', async () => {
    const { panel } = await proposed();

    expect(() => button(shown(panel)!, 'Touch up first')).toThrow();
    expect(() => button(shown(panel)!, 'Validate')).not.toThrow();
  });

  it('leaves the screen as it is when it is cancelled', async () => {
    const { server, panel } = await proposed();

    await press(panel, shown(panel)!, 'Cancel');

    expect(view(panel).localName).toBe('zellige-ed-screen-settings');
    expect(page(panel).querySelector('zellige-ed-regenerate')).toBeNull();
    expect(saves(server)).toHaveLength(0);
    expect(server.layout.screens[0]).toEqual(SALON);
  });

  it('is dropped when the person leaves before it comes', async () => {
    const server = new FakeSettings();
    let release!: () => void;
    server.hold = new Promise<void>((resolve) => (release = resolve));
    const panel = await openSettings(server);
    await press(panel, page(panel), 'Regenerate from the room');
    await press(panel, asked(panel)!, 'See the proposal');
    expect(words(proposalOf(panel))).toContain('Preparing the proposal');

    await press(panel, proposalOf(panel), 'Cancel');
    release();
    await settle(panel);

    expect(view(panel).localName).toBe('zellige-ed-screen-settings');
    expect(page(panel).querySelector('zellige-ed-regenerate')).toBeNull();
  });

  it.each([
    ['not_found', 'One of the rooms does not exist anymore.'],
    ['empty_area', 'The rooms chosen have no device'],
  ])('says so when the room cannot be proposed (%s)', async (code, sentence) => {
    const server = new FakeSettings();
    server.proposals.set('salon', { code });
    const panel = await openSettings(server);
    await press(panel, page(panel), 'Regenerate from the room');
    await press(panel, asked(panel)!, 'See the proposal');

    expect(words(proposalOf(panel))).toContain(sentence);
    expect(saves(server)).toHaveLength(0);
    await press(panel, proposalOf(panel), 'Cancel');
    expect(view(panel).localName).toBe('zellige-ed-screen-settings');
  });
});

describe('validating', () => {
  it('replaces the pages and only the pages', async () => {
    const actions = [{ kind: 'entity' as const, entity_id: 'scene.evening' }];
    const server = new FakeSettings(layoutOf({ ...SALON, actions }, KITCHEN, GARAGE));
    const { panel } = await proposed(server);

    await press(panel, shown(panel)!, 'Validate');

    expect(saves(server)).toHaveLength(1);
    expect(lastSaved(server)).toEqual({
      ...SALON,
      actions,
      pages: salonProposal().screen.pages,
    });
    expect(server.writes.at(-1)).toMatchObject({ base_rev: 4 });
    expect(server.layout.screens[0]!.rev).toBe(5);
    // The screen is shown again, with its new pages.
    expect(view(panel).localName).toBe('zellige-ed-screen');
  });

  it('keeps the name, the room, the mode, the sleep and the header chosen by the person', async () => {
    const mine = {
      ...SALON,
      name: 'Living',
      mode: 'dark',
      sleep_after: null,
      remind_lights: false,
    } as const;
    const server = new FakeSettings(layoutOf(mine, KITCHEN, GARAGE));
    const { panel } = await proposed(server);

    await press(panel, shown(panel)!, 'Validate');

    const saved = lastSaved(server);
    expect(saved).toMatchObject({
      name: 'Living',
      area_ids: ['salon'],
      mode: 'dark',
      sleep_after: null,
      remind_lights: false,
      header: SALON.header,
    });
    expect(saved.pages).toEqual(salonProposal().screen.pages);
  });

  it('never asks a device for anything', async () => {
    const { server, panel } = await proposed();

    await press(panel, shown(panel)!, 'Validate');

    expect(server.callService).not.toHaveBeenCalled();
  });
});
