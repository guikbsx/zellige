// The media players (docs/produit/domaines.md): the tile opens the remote, the
// circle switches the device on and off, or plays and pauses when it has no
// power of its own, and a large tile is a volume gauge.
import type { Command } from '../commands';
import { type Button, number, onOff, stateWord, type Template, type View } from './types';

// MediaPlayerEntityFeature of Home Assistant.
export const PAUSE = 1;
export const VOLUME_SET = 4;
export const VOLUME_MUTE = 8;
export const PREVIOUS_TRACK = 16;
export const NEXT_TRACK = 32;
export const TURN_ON = 128;
export const TURN_OFF = 256;
export const SELECT_SOURCE = 2048;
export const STOP = 4096;
export const PLAY = 16384;

const OFF = ['off', 'standby'];

export const isOff = (state: string) => OFF.includes(state);

export const playing = (state: string) => state === 'playing' || state === 'buffering';

export const features = (attributes: Record<string, unknown>) =>
  number(attributes.supported_features, 0);

export function power(entityId: string, on: boolean): Command {
  const value = on ? 'on' : 'off';
  return {
    entityId,
    domain: 'media_player',
    service: `turn_${value}`,
    expected: { state: value },
    done: (state) => isOff(state.state) !== on,
  };
}

export function playPause(entityId: string, running: boolean): Command {
  return {
    entityId,
    domain: 'media_player',
    service: 'media_play_pause',
    expected: { state: running ? 'paused' : 'playing' },
    done: (state) => playing(state.state) !== running,
  };
}

/** A button that sends and waits for nothing: the track changes, the state may not. */
export function press(entityId: string, service: string, data?: Record<string, unknown>): Command {
  return {
    entityId,
    domain: 'media_player',
    service,
    ...(data ? { data } : {}),
    expected: {},
    done: () => true,
  };
}

export function volume(entityId: string, level: number): Command {
  const rounded = Math.round(level * 100) / 100;
  return {
    entityId,
    domain: 'media_player',
    service: 'volume_set',
    data: { volume_level: rounded },
    expected: { attributes: { volume_level: rounded } },
    done: (state) => Math.abs(number(state.attributes.volume_level, -1) - rounded) <= 0.02,
  };
}

export const media: Template = ({ hass, entityId, state, text }) => {
  const supported = features(state.attributes);
  const off = isOff(state.state);
  const running = playing(state.state);
  const view: View = {
    word: stateWord(hass, state),
    quiet: onOff(state),
    active: !off && state.state !== 'idle' && state.state !== 'unknown',
    tap: 'sheet',
    sheet: true,
  };
  if (supported & (off ? TURN_ON : TURN_OFF)) {
    view.circle = power(entityId, off);
  } else if (!off && supported & (PLAY | PAUSE)) {
    view.circle = playPause(entityId, running);
    view.action = {
      label: text(running ? 'wall_pause' : 'wall_play'),
      icon: running ? 'media-pause' : 'media-play',
    };
  }
  if (!off) {
    const buttons: Button[] = [];
    if (supported & PREVIOUS_TRACK) {
      buttons.push({
        label: text('wall_previous'),
        icon: 'media-previous',
        command: press(entityId, 'media_previous_track'),
      });
    }
    if (supported & (PLAY | PAUSE)) {
      buttons.push({
        label: text(running ? 'wall_pause' : 'wall_play'),
        icon: running ? 'media-pause' : 'media-play',
        command: playPause(entityId, running),
      });
    }
    if (supported & NEXT_TRACK) {
      buttons.push({
        label: text('wall_next'),
        icon: 'media-next',
        command: press(entityId, 'media_next_track'),
      });
    }
    if (buttons.length > 0) view.buttons = buttons;
  }
  // From what it can set, not from what it says just now: off, Home Assistant gives no volume,
  // and the gauge stays at the bottom (specs/006-home-screens, FR-033).
  if (supported & VOLUME_SET) {
    const level = number(state.attributes.volume_level, 0);
    view.gauge = {
      label: text('wall_volume'),
      value: Math.min(1, Math.max(0, level)),
      step: 0.05,
      figure: (value) => ({ value: String(Math.round(value * 100)), unit: '%' }),
      // Off, no answer could ever come back: nothing is asked.
      set: (value) => (state.state === 'off' ? undefined : volume(entityId, value)),
    };
  }
  return view;
};
