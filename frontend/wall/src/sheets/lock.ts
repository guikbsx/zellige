// The full screens of the lock and the siren: the gauge to push for the risky
// way (FR-011). The safe way is the button of the tile.
import { lockCommand, sirenOn } from '@zellige/shared/draw/templates/lock';
import { type Controls, number, type Sheet, stateWord } from '@zellige/shared/draw/templates/types';

// SirenEntityFeature of Home Assistant.
const TURN_ON = 1;

export const lockSheet: Sheet = ({ hass, entityId, state, text }) => {
  // An unlocked door has its button, big, in the place of a gauge.
  if (state.state !== 'locked' && state.state !== 'jammed') return { groups: [] };
  const controls: Controls = {
    groups: [],
    push: { label: text('wall_unlock'), icon: 'lock-open', command: lockCommand(entityId, false) },
    reading: { title: text('wall_state'), value: stateWord(hass, state) },
    help: [text('wall_help_unlock'), text('wall_help_tap_to_lock')],
  };
  return controls;
};

export const sirenSheet: Sheet = ({ hass, entityId, state, text }) => {
  if (state.state === 'on' || !(number(state.attributes.supported_features, 0) & TURN_ON)) {
    return { groups: [] };
  }
  return {
    groups: [],
    push: { label: text('wall_trigger'), icon: 'siren', command: sirenOn(entityId) },
    reading: { title: text('wall_state'), value: stateWord(hass, state) },
    help: [text('wall_help_trigger'), text('wall_help_tap_to_stop')],
  };
};
