// @vitest-environment happy-dom
// The row of actions (specs/006-home-screens, FR-001 to FR-005): what its capsules say and run,
// and how the page draws it above its grid.
import '../setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Sender } from '../../src/draw/commands';
import { geometryOf, gridStyle, rowArea, withRow } from '../../src/draw/geometry';
import { capsuleCount, capsulesOf, type Row, rowPlace } from '../../src/draw/row';
import { ZelligePage } from '../../src/draw/page';
import type { WallPage } from '../../src/draw/pages';
import type { RowAction, Rooms, Screen } from '../../src/layout';
import { sayer } from '../../src/strings';
import { fakeHass, pointer, state, states, tileOf } from './samples';

const text = sayer(() => undefined);

const ROOMS: Rooms = {
  areas: [{ id: 'salon', name: 'Salon' }],
  lights: [
    { entity_id: 'light.ceiling', area_id: 'salon' },
    { entity_id: 'light.lamp', area_id: 'salon' },
    { entity_id: 'light.hall', area_id: 'hall' },
  ],
  covers: [
    { entity_id: 'cover.blind', area_id: 'salon' },
    { entity_id: 'cover.garage', area_id: 'salon' },
  ],
  players: [{ entity_id: 'media_player.speaker', area_id: 'salon' }],
  openings: [],
  safety: [],
  alarms: [],
  cleaners: [],
  persons: [],
  weather: [],
};

const STATES = states(
  state('light.ceiling', 'on'),
  state('light.lamp', 'off'),
  state('light.hall', 'on'),
  state('cover.blind', 'open', { supported_features: 15, device_class: 'blind' }),
  state('cover.garage', 'closed', { supported_features: 15, device_class: 'garage' }),
  state('media_player.speaker', 'playing', { supported_features: 1 }),
  state('scene.movie', '2027-01-01T00:00:00+00:00', { friendly_name: 'Salon Cinéma' }),
  state('script.night', 'off', { friendly_name: 'Night' }),
  state('automation.leave', 'on', { friendly_name: 'Leave' }),
  state('button.ring', 'unknown', { friendly_name: 'Ring' }),
  state('button.reboot', 'unknown', { friendly_name: 'Reboot', device_class: 'restart' }),
  state('lock.front', 'locked'),
);

const hassOf = (all = STATES) => {
  const { hass, callService } = fakeHass(all);
  hass.formatEntityName = (entity, name) =>
    name[0]!.type === 'area' ? 'Salon' : (entity.attributes.friendly_name as string);
  return { hass, callService };
};

const row = (actions: RowAction[] | null, areas = ['salon'], count = 8): Row => ({
  actions,
  areas,
  place: 'salon',
  count,
});

const entity = (id: string): RowAction => ({ kind: 'entity', entity_id: id });

const capsules = (actions: RowAction[] | null, areas?: string[], all = STATES) =>
  capsulesOf(hassOf(all).hass, ROOMS, row(actions, areas), text);

/** What a command of a capsule asks of Home Assistant. */
const asked = (actions: RowAction[], all = STATES) => {
  const { command } = capsules(actions, ['salon'], all)[0]!;
  return command && [command.domain, command.service, command.data];
};

describe('the capsules of a row', () => {
  it('hold « All lights off » while nobody set it, and nothing without a light', () => {
    expect(capsules(null).map((one) => one.name)).toEqual(['All lights off']);
    expect(capsules(null, ['nowhere'])).toEqual([]);
    expect(capsules([])).toEqual([]);
  });

  it('turn the lights of the rooms off, or all on once all are off', () => {
    expect(asked([{ kind: 'lights' }])).toEqual([
      'light',
      'turn_off',
      { entity_id: ['light.ceiling'] },
    ]);

    const dark = states(...Object.values(STATES).map((one) => one!), state('light.ceiling', 'off'));
    expect(capsules(null, ['salon'], dark)[0]!.name).toBe('All lights on');
    expect(asked([{ kind: 'lights' }], dark)).toEqual([
      'light',
      'turn_on',
      { entity_id: ['light.ceiling', 'light.lamp'] },
    ]);
  });

  it('reach the whole house on a screen without a room', () => {
    expect(capsules([{ kind: 'lights' }], [])[0]!.command!.data).toEqual({
      entity_id: ['light.ceiling', 'light.hall'],
    });
  });

  it('keep a name that was chosen, which then never turns anything on', () => {
    const named: RowAction = { kind: 'lights', name: 'Bonne nuit' };
    const dark = states(...Object.values(STATES).map((one) => one!), state('light.ceiling', 'off'));

    expect(capsules([named], ['salon'], dark)[0]).toMatchObject({
      name: 'Bonne nuit',
      command: undefined,
    });
  });

  it('open or close the shutters of the rooms, never the garage', () => {
    expect(asked([{ kind: 'covers_close' }])).toEqual([
      'cover',
      'close_cover',
      { entity_id: ['cover.blind'] },
    ]);
    expect(asked([{ kind: 'covers_open' }])).toEqual([
      'cover',
      'open_cover',
      { entity_id: ['cover.blind'] },
    ]);
  });

  it('pause the music that plays, and do nothing while none does', () => {
    expect(asked([{ kind: 'media_pause' }])).toEqual([
      'media_player',
      'media_pause',
      { entity_id: ['media_player.speaker'] },
    ]);

    const quiet = states(
      ...Object.values(STATES).map((one) => one!),
      state('media_player.speaker', 'paused', { supported_features: 1 }),
    );
    expect(asked([{ kind: 'media_pause' }], quiet)).toBeUndefined();
  });

  it('run a scene, a script, an automation or a button, under the name of each', () => {
    expect(asked([entity('scene.movie')])).toEqual([
      'scene',
      'turn_on',
      { entity_id: 'scene.movie' },
    ]);
    expect(asked([entity('script.night')])).toEqual([
      'script',
      'turn_on',
      { entity_id: 'script.night' },
    ]);
    expect(asked([entity('automation.leave')])).toEqual([
      'automation',
      'trigger',
      { entity_id: 'automation.leave' },
    ]);
    expect(asked([entity('button.ring')])).toEqual([
      'button',
      'press',
      { entity_id: 'button.ring' },
    ]);
    // The room of the screen is not said again.
    expect(capsules([entity('scene.movie')])[0]!.name).toBe('Cinéma');
    expect(capsules([entity('scene.movie')], [])[0]!.name).toBe('Salon Cinéma');
  });

  it('never hold a lock, a garage or a button that restarts (FR-004)', () => {
    const risky = [entity('lock.front'), entity('button.reboot'), entity('cover.garage')];

    expect(capsules(risky)).toEqual([]);
  });

  it('leave out what is gone, and grey what does not answer', () => {
    const lost = states(
      ...Object.values(STATES).map((one) => one!),
      state('scene.movie', 'unavailable'),
    );

    expect(capsules([entity('scene.gone'), entity('scene.movie')], ['salon'], lost)).toEqual([
      expect.objectContaining({ unavailable: true, command: undefined }),
    ]);
  });

  it('are three on a square page, more where the width allows it', () => {
    expect(capsuleCount(geometryOf('square'))).toBe(3);
    expect(capsuleCount(geometryOf('landscape', { width: 1280, height: 800 }))).toBe(4);
    // A phone shares its width between three, in smaller words.
    const phone = geometryOf('adaptive', { width: 390, height: 844 });
    expect(capsuleCount(phone)).toBe(3);
    expect(rowPlace(phone, 3)).toEqual({ style: 'left:19px;width:352px', narrow: true });
    const many = [
      { kind: 'lights' },
      entity('scene.movie'),
      entity('script.night'),
      entity('automation.leave'),
    ] as RowAction[];
    expect(capsulesOf(hassOf().hass, ROOMS, row(many, ['salon'], 3), text)).toHaveLength(3);
  });

  // A grid of two columns is narrower than three capsules: the row takes the page instead.
  it.each([
    [360, 'left:17px;width:326px'],
    [320, 'left:17px;width:286px'],
  ])('are three on a phone of %d px, each wide enough for a finger', (width, style) => {
    const phone = geometryOf('adaptive', { width, height: 740 });

    expect(phone.columns).toBe(2);
    expect(capsuleCount(phone)).toBe(3);
    expect(rowPlace(phone, 3)).toEqual({ style, narrow: true, tight: true });
    // Three of them, and two spaces of 10 px.
    expect((rowArea(phone).width - 20) / 3).toBeGreaterThanOrEqual(44);
  });
});

const SALON: Screen = {
  id: 'salon',
  name: 'Salon',
  area_ids: ['salon'],
  mode: 'light',
  sleep_after: null,
  header: { temperature: null, humidity: null, third: null },
  pages: [],
};

const pageOf = (screen: Screen): WallPage => ({
  key: 'salon:0',
  kind: 'screen',
  screen,
  tiles: [tileOf('light.ceiling')],
});

async function mount(screen: Screen, properties: Partial<ZelligePage> = {}) {
  const { hass, callService } = hassOf();
  const page = new ZelligePage();
  const readonly = !properties.commands;
  Object.assign(page, { hass, rooms: ROOMS, page: pageOf(screen), readonly, ...properties });
  page.head = { name: 'Salon', phrase: '', time: '10:30' };
  document.body.append(page);
  await page.updateComplete;
  return { page, hass, callService };
}

function sender() {
  const send = vi.fn();
  const commands: Sender = {
    revision: 0,
    view: (_entityId, one) => ({ state: one, status: undefined }),
    pending: () => undefined,
    send,
  };
  return { commands, send };
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe('the row on a page', () => {
  it('stands above the grid, which moves down, with the page as large as before', async () => {
    const { page } = await mount(SALON);

    expect(page.classList).toContain('rowed');
    expect(page.querySelector('.row')!.getAttribute('aria-label')).toBe('Actions');
    expect(page.querySelector('.grid')!.getAttribute('style')).toBe('top:116px');
    expect(page.querySelector('.tile, zellige-tile')).not.toBeNull();
  });

  it('writes smaller where three capsules share a narrow window', async () => {
    const box = geometryOf('adaptive', { width: 390, height: 844 });
    const actions = [{ kind: 'lights' }, entity('scene.movie'), entity('script.night')];
    const { page } = await mount({ ...SALON, actions: actions as RowAction[] }, { box });

    expect(page.querySelector('.row')!.className).toBe('row narrow');
    expect(page.querySelector('.row')!.getAttribute('style')).toBe('left:19px;width:352px');
  });

  it('takes no place when it is empty', async () => {
    const { page } = await mount({ ...SALON, actions: [] });

    expect(page.classList).not.toContain('rowed');
    expect(page.querySelector('.row')).toBeNull();
    expect(page.querySelector('.grid')!.getAttribute('style')).toBeNull();
  });

  it('runs at a tap what the states say then', async () => {
    const { commands, send } = sender();
    const { page, hass } = await mount(SALON, { commands });
    const button = page.querySelector<HTMLButtonElement>('.row button')!;

    pointer(button, 'pointerdown');
    page.hass = { ...hass, states: { ...hass.states, ...states(state('light.lamp', 'on')) } };
    pointer(button, 'pointerup');

    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]![1].data).toEqual({ entity_id: ['light.ceiling', 'light.lamp'] });
  });

  it('runs nothing for a finger that slid away', async () => {
    const { commands, send } = sender();
    const { page } = await mount(SALON, { commands });
    const button = page.querySelector<HTMLButtonElement>('.row button')!;

    pointer(button, 'pointerdown', 40, 20);
    pointer(button, 'pointermove', 90, 20);
    pointer(button, 'pointerup', 90, 20);

    expect(send).not.toHaveBeenCalled();
  });

  it('is drawn and no more in the preview of the editor', async () => {
    const { commands, send } = sender();
    const { page } = await mount(SALON, { commands, readonly: true });

    expect(page.querySelector('.row .capsule')!.textContent!.trim()).toBe('All lights off');
    expect(page.querySelector('.row button')).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it('gives the editor where it stands, and where the tiles stand under it', () => {
    const box = geometryOf('square');

    expect(rowArea(box)).toEqual({ left: 17, top: 61, width: 446, height: 46 });
    expect(withRow(box).top).toBe(116);
    expect(withRow(withRow(box)).top).toBe(116);
    expect(gridStyle(withRow(box))).toBe('top:116px');
  });
});
