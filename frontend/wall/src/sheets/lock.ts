// The full screens of the lock and the siren: the gauge to push for the risky
// way (FR-011). The safe way is the button of the tile.
import { lockCommand, sirenOn } from '@zellige/shared/draw/templates/lock';
import { number, type Sheet } from '@zellige/shared/draw/templates/types';

// SirenEntityFeature of Home Assistant.
const TURN_ON = 1;

export const lockSheet: Sheet = ({ entityId, state, text }) => {
  // An unlocked door has its button, big, in the place of a gauge.
  if (state.state !== 'locked' && state.state !== 'jammed') return { groups: [] };
  return {
    groups: [],
    push: { label: text('wall_unlock'), icon: 'lock-open', command: lockCommand(entityId, false) },
  };
};

export const sirenSheet: Sheet = ({ entityId, state, text }) => {
  if (state.state === 'on' || !(number(state.attributes.supported_features, 0) & TURN_ON)) {
    return { groups: [] };
  }
  return {
    groups: [],
    push: { label: text('wall_trigger'), icon: 'siren', command: sirenOn(entityId) },
  };
};
