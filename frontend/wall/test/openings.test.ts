// @vitest-environment happy-dom
// What opens, locks and sounds (specs/008, FR-010, FR-011): the full screen offers only what
// the device declares, and nothing risky leaves on one tap.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { templateFor } from '@zellige/shared/draw/templates';
import type { HassState } from '@zellige/shared/hass';

import { sheetFor } from '../src/sheets';
import { codeKind } from '../src/sheets/lock';
import { entity, tile } from './fake';
import { mountWall } from './mount';

const context = (state: HassState) => ({
  hass: {} as never,
  entityId: state.entity_id,
  state,
  level: undefined,
  text: ((key: string) => key) as never,
});
const sheet = (state: HassState) => sheetFor(state.entity_id.split('.')[0]!)(context(state));
const view = (state: HassState) => templateFor(state.entity_id.split('.')[0]!)(context(state));

const cover = (state: string, attributes: Record<string, unknown>) =>
  entity('cover.one', state, attributes);

const ways = (state: HassState) => sheet(state).stage!.moves.map((move) => move.label);

describe('a shutter', () => {
  const full = { supported_features: 15, current_position: 40 };

  it('drags on its picture and offers only the movements it declares', () => {
    const open = cover('open', full);
    expect(sheet(open).stage).toMatchObject({
      drag: true,
      scene: { kind: 'shutter', closed: 0.6 },
    });
    expect(ways(open)).toEqual(['wall_open', 'wall_stop', 'wall_close']);
    const bare = cover('open', { supported_features: 3 });
    expect(ways(bare)).toEqual(['wall_open', 'wall_close']);
    expect(sheet(bare).stage!.drag).toBeFalsy();
    expect(sheet(bare).stage!.figure).toEqual({ value: 'open', unit: '' });
  });

  it('with slats, has a height, slats and their two ends', () => {
    const blind = cover('open', {
      device_class: 'blind',
      supported_features: 255,
      current_position: 20,
      current_tilt_position: 40,
    });
    const { stage } = sheet(blind);
    expect(stage!.bars.map((bar) => [bar.title, bar.value])).toEqual([
      ['wall_height', 0.2],
      ['wall_slats', 0.4],
    ]);
    expect(stage!.bars[1]!.set(0.5)).toMatchObject({
      service: 'set_cover_tilt_position',
      data: { tilt_position: 50 },
    });
    expect(stage!.bars[1]!.foot!.map((choice) => choice.command)).toMatchObject([
      { service: 'close_cover_tilt' },
      { service: 'open_cover_tilt' },
    ]);
    expect(stage!.drag).toBe(false);
  });

  it('with slats only, stops them', () => {
    const pergola = cover('open', { supported_features: 240, current_tilt_position: 60 });
    expect(sheet(pergola).stage!.bars.map((bar) => bar.title)).toEqual(['wall_slats']);
    expect(sheet(pergola).stage!.moves[0]!.command).toMatchObject({ service: 'stop_cover_tilt' });
  });

  it('is an awning that covers as it opens', () => {
    const awning = cover('open', { device_class: 'awning', ...full });
    expect(view(awning).scene!.closed).toBe(0.4);
  });
});

describe('a garage', () => {
  const attributes = { device_class: 'garage', supported_features: 15, current_position: 0 };

  it('shut, is pushed open: no position to drag, no button that opens', () => {
    const shut = cover('closed', attributes);
    expect(sheet(shut).push!.command).toMatchObject({ service: 'open_cover' });
    expect(sheet(shut).stage).toMatchObject({ drag: false, scene: { kind: 'garage', closed: 1 } });
    expect(ways(shut)).toEqual(['wall_stop']);
    expect(view(shut)).toMatchObject({ ask: 'wall_push_to', chevron: true });
    expect(view(shut).buttons).toBeUndefined();
  });

  it('on its way, is stopped or closed by a tap and opened further by a push', () => {
    const moving = cover('opening', { ...attributes, current_position: 30 });
    expect(view(moving).buttons!.map((button) => button.icon)).toEqual(['media-stop', 'ui-down']);
    expect(sheet(moving).push).toBeDefined();
  });

  it('open, is free', () => {
    const open = cover('open', { ...attributes, current_position: 100 });
    expect(sheet(open).push).toBeUndefined();
    expect(sheet(open).stage!.drag).toBe(true);
  });
});

describe('a valve', () => {
  it('of water, is blue, with its position and « Close » standing out', () => {
    const water = entity('valve.water', 'open', {
      device_class: 'water',
      supported_features: 15,
      current_position: 60,
    });
    expect(view(water).tint).toBeDefined();
    const { stage } = sheet(water);
    expect(stage!.scene).toMatchObject({ kind: 'valve', water: true });
    expect(stage!.bars.map((bar) => bar.value)).toEqual([0.6]);
    expect(stage!.moves.map((move) => [move.label, move.selected])).toEqual([
      ['wall_stop', false],
      ['wall_close', true],
    ]);
  });
});

describe('a lock', () => {
  it('locked, is pushed; unlocked, has « Lock »; with a latch, a second push', () => {
    const locked = entity('lock.one', 'locked', { supported_features: 1, changed_by: 'Camille' });
    expect(sheet(locked).push!.command.service).toBe('unlock');
    expect(sheet(locked).latch!.command.service).toBe('open');
    expect(sheet(locked).stage!.card!.note).toBe('wall_changed_by');
    const unlocked = entity('lock.one', 'unlocked', {});
    expect(sheet(unlocked).push).toBeUndefined();
    expect(sheet(unlocked).stage!.moves[0]!.command).toMatchObject({ service: 'lock' });
  });

  it('with a code, asks for it on the keypad and offers no gauge', () => {
    const coded = entity('lock.one', 'locked', { supported_features: 1, code_format: '^\\d{4}$' });
    const { keypad, push, latch } = sheet(coded);
    expect(keypad).toMatchObject({ format: 'number', enter: { service: 'unlock' } });
    expect(keypad!.choices).toMatchObject([{ coded: true, command: { service: 'open' } }]);
    expect([push, latch]).toEqual([undefined, undefined]);
    expect(codeKind('.*')).toBe('text');
    expect(codeKind('[0-9]{4}')).toBe('number');
  });

  it('jammed, fills its tile with the warning colour', () => {
    expect(view(entity('lock.one', 'jammed', {})).danger).toBe(true);
  });
});

describe('an alarm', () => {
  const alarm = (state: string, attributes: Record<string, unknown> = {}) =>
    entity('alarm_control_panel.one', state, { supported_features: 15, ...attributes });

  it('disarmed, offers its modes, and a push to set it off', () => {
    const { modes, push } = sheet(alarm('disarmed'));
    expect(modes!.map((choice) => choice.icon)).toEqual([
      'alarm-away',
      'alarm-home',
      'alarm-night',
    ]);
    expect(push!.command.service).toBe('alarm_trigger');
  });

  it('armed, only disarms, and fills the screen once it rings', () => {
    expect(sheet(alarm('armed_away')).modes).toBeUndefined();
    expect(sheet(alarm('armed_away')).push!.command.service).toBe('alarm_disarm');
    expect(sheet(alarm('triggered')).triggered).toBe(true);
    expect(view(alarm('triggered')).danger).toBe(true);
    expect(view(alarm('armed_night'))).toMatchObject({ note: 'wall_arm_night', active: true });
    expect(view(alarm('arming')).active).toBe(false);
  });
});

describe('a siren on the wall', () => {
  const SIREN = entity('siren.hall', 'off', {
    friendly_name: 'Siren',
    supported_features: 31,
    available_tones: ['fire', 'alarm'],
  });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('sends the chosen tone and duration with the push, and nothing before it', async () => {
    const wall = await mountWall([SIREN], [tile('siren.hall', { col: 0 })]);
    await wall.hold(0);
    await wall.press('fire');
    await wall.press('30 s');
    expect(wall.callService).not.toHaveBeenCalled();

    wall
      .sheet()!
      .shadowRoot!.querySelector('zellige-push')!
      .dispatchEvent(new CustomEvent('zellige-pushed', { bubbles: true }));
    await wall.settle();

    expect(wall.callService).toHaveBeenCalledWith(
      'siren',
      'turn_on',
      { entity_id: 'siren.hall', tone: 'fire', duration: 30 },
      undefined,
      false,
    );
  });
});
