// The vacuums and the lawn mowers (docs/produit/domaines.md). A tap starts the
// work, or sends the robot home when it is at work; the circle does the same.
import type { Command } from '../commands';
import { number, stateWord, type Template, type View } from './types';

// VacuumEntityFeature and LawnMowerEntityFeature of Home Assistant.
export const VACUUM_PAUSE = 4;
export const VACUUM_STOP = 8;
export const VACUUM_RETURN_HOME = 16;
export const VACUUM_FAN_SPEED = 32;
export const VACUUM_START = 8192;
export const VACUUM_CLEAN_AREA = 16384;
export const MOWER_START = 1;
export const MOWER_PAUSE = 2;
export const MOWER_DOCK = 4;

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

function view(word: string, working: boolean, failed: boolean, command: Command | undefined): View {
  const result: View = { word, active: working, sheet: true, tap: 'sheet' };
  if (failed) result.alert = true;
  if (command) {
    result.tap = command;
    result.circle = command;
  }
  return result;
}

export const vacuum: Template = ({ hass, entityId, state }) => {
  const working = state.state === 'cleaning' || state.state === 'returning';
  let command: Command | undefined;
  if (state.state === 'cleaning') {
    if (supports(state, VACUUM_RETURN_HOME)) {
      command = order(entityId, 'vacuum', 'return_to_base', ['returning', 'docked']);
    }
  } else if (supports(state, VACUUM_START)) {
    command = order(entityId, 'vacuum', 'start', ['cleaning']);
  }
  const shown = view(stateWord(hass, state), working, state.state === 'error', command);
  // Without a gesture to start, it is the full screen that has the buttons.
  if (!command) delete shown.circle;
  return shown;
};

export const mower: Template = ({ hass, entityId, state }) => {
  const working = state.state === 'mowing' || state.state === 'returning';
  let command: Command | undefined;
  if (state.state === 'mowing') {
    if (supports(state, MOWER_DOCK))
      command = order(entityId, 'lawn_mower', 'dock', ['returning', 'docked']);
  } else if (supports(state, MOWER_START)) {
    command = order(entityId, 'lawn_mower', 'start_mowing', ['mowing']);
  }
  return view(stateWord(hass, state), working, state.state === 'error', command);
};
