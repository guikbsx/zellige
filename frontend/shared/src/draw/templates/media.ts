// The media players (docs/produit/domaines.md): the tile opens the remote, the
// circle switches the device on and off, or plays and pauses when it has no
// power of its own, and a large tile is a volume gauge.
import type { Command } from '../commands';
import type { HassState } from '../../hass';

import {
  type Button,
  type Context,
  number,
  onOff,
  stateWord,
  type Template,
  type View,
} from './types';

// MediaPlayerEntityFeature of Home Assistant.
export const PAUSE = 1;
export const SEEK = 2;
export const VOLUME_SET = 4;
export const VOLUME_MUTE = 8;
export const PREVIOUS_TRACK = 16;
export const NEXT_TRACK = 32;
export const TURN_ON = 128;
export const TURN_OFF = 256;
export const PLAY_MEDIA = 512;
export const VOLUME_STEP = 1024;
export const SELECT_SOURCE = 2048;
export const STOP = 4096;
export const CLEAR_PLAYLIST = 8192;
export const PLAY = 16384;
export const SHUFFLE_SET = 32768;
export const SELECT_SOUND_MODE = 65536;
export const BROWSE_MEDIA = 131072;
export const REPEAT_SET = 262144;
export const GROUPING = 524288;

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

/** One step of the volume: the device's own, or five percent of what it says. */
export function volumeStep(entityId: string, state: HassState, way: 1 | -1): Command | undefined {
  const supported = features(state.attributes);
  if (supported & VOLUME_STEP) {
    return press(entityId, way > 0 ? 'volume_up' : 'volume_down');
  }
  if (!(supported & VOLUME_SET)) return undefined;
  const level = number(state.attributes.volume_level, 0);
  return volume(entityId, Math.min(1, Math.max(0, level + way * 0.05)));
}

export function mute(entityId: string, state: HassState): Command {
  return press(entityId, 'volume_mute', {
    is_volume_muted: state.attributes.is_volume_muted !== true,
  });
}

/** A screen or an amplifier: what is chosen there is the input, not the track. */
export const isScreen = (state: HassState) =>
  state.attributes.device_class === 'tv' || state.attributes.device_class === 'receiver';

const written = (value: unknown) => (typeof value === 'string' && value ? value : undefined);

/** What the tile says of a player: muted, what it plays, where it takes it from. */
function wordOf(
  { hass, state, text }: Pick<Context, 'hass' | 'state' | 'text'>,
  off: boolean,
): string {
  const { attributes } = state;
  if (off) return stateWord(hass, state);
  if (attributes.is_volume_muted === true) return text('wall_muted');
  const track = written(attributes.media_title);
  const source = written(attributes.source) ?? written(attributes.app_name);
  return (isScreen(state) ? (source ?? track) : (track ?? source)) ?? stateWord(hass, state);
}

export const media: Template = ({ hass, entityId, state, text }) => {
  const supported = features(state.attributes);
  const off = isOff(state.state);
  const running = playing(state.state);
  const muted = state.attributes.is_volume_muted === true;
  const view: View = {
    word: wordOf({ hass, state, text }, off),
    quiet: onOff(state),
    active: !off && !muted && state.state !== 'idle' && state.state !== 'unknown',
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
    const add = (label: string, icon: string, command: Command | undefined) => {
      if (command) buttons.push({ label, icon, command });
    };
    // A screen or an amplifier is turned up, down and off; a speaker changes track.
    if (!isScreen(state)) {
      if (supported & PREVIOUS_TRACK) {
        add(text('wall_previous'), 'media-previous', press(entityId, 'media_previous_track'));
      }
      if (supported & (PLAY | PAUSE)) {
        add(
          text(running ? 'wall_pause' : 'wall_play'),
          running ? 'media-pause' : 'media-play',
          playPause(entityId, running),
        );
      }
      if (supported & NEXT_TRACK) {
        add(text('wall_next'), 'media-next', press(entityId, 'media_next_track'));
      }
    }
    if (buttons.length === 0) {
      // A tile turns the volume only of a player that counts in steps of its own.
      const stepped = !!(supported & VOLUME_STEP);
      if (stepped) add(text('wall_lower'), 'ui-minus', volumeStep(entityId, state, -1));
      if (stepped) add(text('wall_raise'), 'ui-plus', volumeStep(entityId, state, 1));
      if (supported & VOLUME_MUTE) add(text('wall_mute'), 'media-mute', mute(entityId, state));
    }
    if (buttons.length > 0) view.buttons = buttons;
    // Wide, the name and what plays stand beside the circle, the buttons below.
    view.beside = buttons.length > 0;
    // Over the fill of a large tile: the track, or the mute beside the gauge.
    view.low = isScreen(state)
      ? buttons.filter((button) => button.icon === 'media-mute')
      : buttons.filter((button) => button.icon.startsWith('media-'));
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
