// The lock and the siren (docs/produit/domaines.md). The safe way starts at a
// tap; the risky one (unlock, sound) only opens the full screen, where a gauge
// has to be pushed to the top (FR-011).
import type { Command } from '../commands';
import { number, stateWord, type Template, type View } from './types';

// SirenEntityFeature of Home Assistant.
const SIREN_TURN_ON = 1;
const SIREN_TURN_OFF = 2;

export function lockCommand(entityId: string, lock: boolean): Command {
  const wanted = lock ? 'locked' : 'unlocked';
  return {
    entityId,
    domain: 'lock',
    service: lock ? 'lock' : 'unlock',
    expected: { state: wanted },
    done: (state) => state.state === wanted,
  };
}

export const lock: Template = ({ hass, entityId, state, text }) => {
  const locked = state.state === 'locked';
  const view: View = {
    word: stateWord(hass, state),
    active: ['unlocked', 'unlocking', 'open', 'opening'].indexOf(state.state) >= 0,
    alert: state.state === 'jammed',
    danger: state.state === 'jammed',
    icon: locked ? 'lock' : state.state === 'jammed' ? 'lock-jammed' : 'lock-open',
    sheet: true,
    beside: true,
  };
  if (locked) {
    // Unlocking is the way that asks for a push: a tap only opens the screen.
    view.tap = 'sheet';
    view.circle = 'sheet';
    view.chevron = true;
    view.ask = text('wall_push_to', {
      verb: text('wall_unlock').toLocaleLowerCase(hass.language),
    });
    return view;
  }
  const command = lockCommand(entityId, true);
  view.tap = command;
  view.circle = command;
  view.action = { label: text('wall_lock'), icon: 'lock' };
  return view;
};

function sirenCommand(entityId: string, on: boolean): Command {
  const wanted = on ? 'on' : 'off';
  return {
    entityId,
    domain: 'siren',
    service: `turn_${wanted}`,
    expected: { state: wanted },
    done: (state) => state.state === wanted,
  };
}

export const sirenOn = (entityId: string) => sirenCommand(entityId, true);

export const siren: Template = ({ hass, entityId, state, text }) => {
  const features = number(state.attributes.supported_features, 0);
  const sounding = state.state === 'on';
  const view: View = {
    word: stateWord(hass, state),
    // Sounding is a warning: it is written.
    quiet: state.state === 'off',
    active: sounding,
    alert: sounding,
    danger: sounding,
    icon: sounding ? 'siren' : 'siren-off',
    sheet: true,
    beside: true,
  };
  if (!sounding) {
    // Sounding it is the way that asks for a push.
    if (features & SIREN_TURN_ON) {
      view.tap = 'sheet';
      view.circle = 'sheet';
      view.chevron = true;
      view.ask = text('wall_push_to', {
        verb: text('wall_trigger').toLocaleLowerCase(hass.language),
      });
    }
    return view;
  }
  if (features & SIREN_TURN_OFF) {
    const command = sirenCommand(entityId, false);
    view.tap = command;
    view.circle = command;
    view.action = { label: text('wall_stop'), icon: 'media-stop' };
  }
  return view;
};
