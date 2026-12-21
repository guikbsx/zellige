import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Hass, HassState } from '@zellige/shared/hass';

import { type Command, Commands } from '../src/commands';

const state = (value: string): HassState => ({
  entity_id: 'light.desk',
  state: value,
  attributes: {},
});

const command = (value: 'on' | 'off'): Command => ({
  entityId: 'light.desk',
  domain: 'light',
  service: `turn_${value}`,
  expected: { state: value },
  done: (current) => current.state === value,
});

function setup(initial = 'off', answer: () => Promise<unknown> = async () => {}) {
  const changed = vi.fn();
  const commands = new Commands(changed);
  const callService = vi.fn(answer);
  const hass: Hass = { connected: true, states: { 'light.desk': state(initial) }, callService };
  const shown = () => commands.view('light.desk', hass.states!['light.desk']);
  return { commands, hass, callService, changed, shown };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('Commands', () => {
  it('calls the action without the message of Home Assistant, and shows the answer at once', () => {
    const { commands, hass, callService, changed, shown } = setup();

    commands.send(hass, command('on'));

    expect(callService).toHaveBeenCalledWith(
      'light',
      'turn_on',
      { entity_id: 'light.desk' },
      undefined,
      false,
    );
    expect(shown()).toMatchObject({ state: { state: 'on' }, status: 'sending' });
    expect(changed).toHaveBeenCalled();
  });

  it('sends the values of the command with the entity', () => {
    const { commands, hass, callService } = setup();

    commands.send(hass, { ...command('on'), data: { brightness_pct: 40 } });

    expect(callService.mock.calls[0]).toContainEqual({
      entity_id: 'light.desk',
      brightness_pct: 40,
    });
  });

  it('stops waiting once Home Assistant confirms', () => {
    const { commands, hass, shown } = setup();
    commands.send(hass, command('on'));

    commands.update({ ...hass, states: { 'light.desk': state('on') } });
    hass.states!['light.desk'] = state('on');
    vi.advanceTimersByTime(10_000);

    expect(shown().status).toBeUndefined();
  });

  it('goes back after five seconds without an answer, and says so for three', () => {
    const { commands, hass, shown } = setup();
    commands.send(hass, command('on'));

    vi.advanceTimersByTime(4_999);
    expect(shown().status).toBe('sending');
    vi.advanceTimersByTime(1);
    expect(shown()).toMatchObject({ state: { state: 'off' }, status: 'no_reply' });
    vi.advanceTimersByTime(3_000);
    expect(shown().status).toBeUndefined();
  });

  it('goes back when Home Assistant refuses', async () => {
    const { commands, hass, shown } = setup('off', async () => {
      throw new Error('refused');
    });

    commands.send(hass, command('on'));
    await vi.advanceTimersByTimeAsync(0);

    expect(shown()).toMatchObject({ state: { state: 'off' }, status: 'failed' });
    await vi.advanceTimersByTimeAsync(3_000);
    expect(shown().status).toBeUndefined();
  });

  it('keeps the last wish of two quick ones', () => {
    const { commands, hass, shown } = setup();
    commands.send(hass, command('on'));
    vi.advanceTimersByTime(2_000);
    commands.send(hass, command('off'));

    // The first command is confirmed: the second one still waits.
    commands.update({ ...hass, states: { 'light.desk': state('on') } });
    expect(shown()).toMatchObject({ state: { state: 'off' }, status: 'sending' });
    vi.advanceTimersByTime(4_999);
    expect(shown().status).toBe('sending');
  });

  it('does not wait for a change when the entity is already there', () => {
    const { commands, hass, callService, shown } = setup('on');

    commands.send(hass, command('on'));

    expect(callService).toHaveBeenCalled();
    expect(shown().status).toBeUndefined();
  });

  it('sends nothing, and keeps nothing for later, without a connection', () => {
    const { commands, hass, callService, shown } = setup();

    commands.send({ ...hass, connected: false }, command('on'));

    expect(callService).not.toHaveBeenCalled();
    expect(shown().status).toBeUndefined();
  });
});
