// The times of day and the timers (docs/produit/domaines.md). A time opens its
// full screen; a timer starts and pauses at a tap, and counts down on its tile.
import { domainOf } from '../../domains';
import type { Hass, HassState } from '../../hass';

import type { Command } from '../commands';
import { clockText } from '../clock';
import { stateWord, type Template, type View } from './types';

const pad = (value: number) => String(value).padStart(2, '0');

export function parseClock(state: string): { hours: number; minutes: number } | undefined {
  const match = /^(\d{1,2}):(\d{2})/.exec(state);
  return match ? { hours: Number(match[1]), minutes: Number(match[2]) } : undefined;
}

/** A time of day as the account writes it. */
export function written(hass: Hass, hours: number, minutes: number) {
  return clockText(hass, new Date(2000, 0, 1, hours, minutes));
}

export function setClock(entityId: string, hours: number, minutes: number): Command {
  const domain = domainOf(entityId);
  const time = `${pad(hours)}:${pad(minutes)}:00`;
  return {
    entityId,
    domain,
    service: domain === 'time' ? 'set_value' : 'set_datetime',
    data: { time },
    expected: { state: time },
    done: (state) => state.state === time,
  };
}

export const clock: Template = ({ hass, state, text }) => {
  const at = parseClock(state.state);
  // A date is no business of a wall: there is no picker for it.
  if (state.attributes.has_date === true || !at) {
    return { word: stateWord(hass, state), active: false, sheet: false };
  }
  const word = written(hass, at.hours, at.minutes);
  return {
    word,
    active: false,
    figure: { value: word, unit: '' },
    reading: true,
    tap: 'sheet',
    circle: 'sheet',
    action: { label: text('wall_adjust'), icon: 'clock' },
    sheet: true,
  };
};

/** "0:05:00" or "00:05:00", in seconds. */
export function seconds(duration: unknown): number {
  const match = typeof duration === 'string' ? /^(\d+):(\d{2}):(\d{2})/.exec(duration) : null;
  return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) : 0;
}

export function countdown(total: number): string {
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = pad(total % 60);
  return hours > 0 ? `${hours}:${pad(minutes)}:${rest}` : `${minutes}:${rest}`;
}

/** What is left on a timer: it runs on the clock of the device, not of its state. */
export function remaining(state: HassState, now = Date.now()): number {
  if (state.state === 'active') {
    const end = Date.parse(String(state.attributes.finishes_at));
    if (!Number.isNaN(end)) return Math.max(0, Math.ceil((end - now) / 1000));
  }
  return seconds(state.attributes.remaining ?? state.attributes.duration);
}

export function ask(entityId: string, service: 'start' | 'pause' | 'cancel'): Command {
  const wanted = { start: 'active', pause: 'paused', cancel: 'idle' }[service];
  return {
    entityId,
    domain: 'timer',
    service,
    expected: { state: wanted },
    done: (state) => state.state === wanted,
  };
}

export function lasting(entityId: string, minutes: number): Command {
  const duration = `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}:00`;
  return {
    entityId,
    domain: 'timer',
    service: 'start',
    data: { duration },
    expected: { state: 'active' },
    done: (state) =>
      state.state === 'active' && seconds(state.attributes.duration) === minutes * 60,
  };
}

export const timer: Template = ({ hass, entityId, state, text }) => {
  const running = state.state === 'active';
  const paused = state.state === 'paused';
  const command = ask(entityId, running ? 'pause' : 'start');
  const view: View = {
    word: stateWord(hass, state),
    // Running or not is the colour; paused is something else.
    quiet: running || state.state === 'idle',
    active: running,
    figure: { value: countdown(remaining(state)), unit: '' },
    reading: true,
    tap: command,
    circle: command,
    action: {
      label: text(running ? 'wall_pause' : paused ? 'wall_resume' : 'wall_start'),
      icon: running ? 'media-pause' : 'media-play',
    },
    sheet: true,
  };
  if (running) view.ticking = true;
  const minutes = Math.round(seconds(state.attributes.duration) / 60);
  view.gauge = {
    label: text('wall_duration'),
    value: Math.min(1, minutes / 60),
    step: 5 / 60,
    figure: (part) => ({ value: String(Math.max(1, Math.round(part * 60))), unit: 'min' }),
    // Letting go starts it for that long; nothing at the very bottom.
    set: (part) =>
      Math.round(part * 60) >= 1 ? lasting(entityId, Math.round(part * 60)) : undefined,
  };
  return view;
};
