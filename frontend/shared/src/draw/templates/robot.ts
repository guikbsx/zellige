// The vacuums and the lawn mowers (docs/produit/domaines.md). A tap starts the
// work, or sends the robot home when it is at work; the circle does the same.
import type { Command } from '../commands';
import { type Button, number, stateWord, type Template, type View } from './types';

// VacuumEntityFeature and LawnMowerEntityFeature of Home Assistant.
export const VACUUM_PAUSE = 4;
export const VACUUM_STOP = 8;
export const VACUUM_RETURN_HOME = 16;
export const VACUUM_FAN_SPEED = 32;
export const VACUUM_LOCATE = 512;
export const VACUUM_CLEAN_SPOT = 1024;
export const VACUUM_START = 8192;
export const VACUUM_CLEAN_AREA = 16384;
export const MOWER_START = 1;
export const MOWER_PAUSE = 2;
export const MOWER_DOCK = 4;
export const MOWER_STOP = 8;

export function order(
  entityId: string,
  domain: string,
  service: string,
  wanted: string[],
  data?: Record<string, unknown>,
): Command {
  return {
    entityId,
    domain,
    service,
    ...(data ? { data } : {}),
    expected: { state: wanted[0]! },
    done: (state) => wanted.includes(state.state),
  };
}

const supports = (state: { attributes: Record<string, unknown> }, flag: number) =>
  (number(state.attributes.supported_features, 0) & flag) !== 0;

interface Robot {
  word: string;
  working: boolean;
  failed: boolean;
  command: Command | undefined;
  buttons: Button[];
}

function view({ word, working, failed, command, buttons }: Robot): View {
  const result: View = { word, active: working || failed, sheet: true, tap: 'sheet' };
  if (failed) result.danger = true;
  if (command) {
    result.tap = command;
    result.circle = command;
  }
  if (buttons.length > 0) {
    result.buttons = buttons;
    result.beside = true;
  }
  return result;
}

export const vacuum: Template = ({ hass, entityId, state, text }) => {
  const failed = state.state === 'error';
  const working = state.state === 'cleaning' || state.state === 'returning';
  const send = (service: string, wanted: string[]) => order(entityId, 'vacuum', service, wanted);
  let command: Command | undefined;
  if (state.state === 'cleaning') {
    if (supports(state, VACUUM_RETURN_HOME)) {
      command = send('return_to_base', ['returning', 'docked']);
    }
  } else if (supports(state, VACUUM_START)) {
    command = send('start', ['cleaning']);
  }
  const buttons: Button[] = [];
  if (state.state === 'cleaning' && supports(state, VACUUM_PAUSE)) {
    buttons.push({
      label: text('wall_pause'),
      icon: 'media-pause',
      command: send('pause', ['paused']),
    });
  } else if (!working && !failed && supports(state, VACUUM_START)) {
    buttons.push({
      label: text('wall_start'),
      icon: 'media-play',
      command: send('start', ['cleaning']),
    });
  }
  const away = state.state === 'cleaning' || state.state === 'paused' || failed;
  if (away && supports(state, VACUUM_RETURN_HOME)) {
    buttons.push({
      label: text('wall_back_home'),
      icon: 'home',
      command: send('return_to_base', ['returning', 'docked']),
    });
  }
  const shown = view({ word: stateWord(hass, state), working, failed, command, buttons });
  // Without a gesture to start, it is the full screen that has the buttons.
  if (!command) delete shown.circle;
  return shown;
};

export const mower: Template = ({ hass, entityId, state, text }) => {
  const failed = state.state === 'error';
  const working = state.state === 'mowing' || state.state === 'returning';
  const send = (service: string, wanted: string[]) =>
    order(entityId, 'lawn_mower', service, wanted);
  let command: Command | undefined;
  if (state.state === 'mowing') {
    if (supports(state, MOWER_DOCK)) command = send('dock', ['returning', 'docked']);
  } else if (supports(state, MOWER_START)) {
    command = send('start_mowing', ['mowing']);
  }
  const buttons: Button[] = [];
  if (state.state === 'mowing' && supports(state, MOWER_PAUSE)) {
    buttons.push({
      label: text('wall_pause'),
      icon: 'media-pause',
      command: send('pause', ['paused']),
    });
  } else if (state.state === 'paused' && supports(state, MOWER_START)) {
    buttons.push({
      label: text('wall_start'),
      icon: 'media-play',
      command: send('start_mowing', ['mowing']),
    });
  }
  if (
    (state.state === 'mowing' || state.state === 'paused' || failed) &&
    supports(state, MOWER_DOCK)
  ) {
    buttons.push({
      label: text('wall_back_home'),
      icon: 'home',
      command: send('dock', ['returning', 'docked']),
    });
  }
  return view({ word: stateWord(hass, state), working, failed, command, buttons });
};
