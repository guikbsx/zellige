// The full screen of a button that restarts a device or updates it: the gauge to
// push (FR-011). The other buttons have no full screen.
import { needsPush, run } from '@zellige/shared/draw/templates/action';
import type { Sheet } from '@zellige/shared/draw/templates/types';

export const actionSheet: Sheet = ({ entityId, state, text }) => {
  if (!needsPush(state)) return { groups: [] };
  if (state.attributes.device_class === 'update') {
    return {
      groups: [],
      push: { label: text('wall_update'), icon: 'restart', command: run(entityId, state) },
      help: [text('wall_help_update'), text('wall_help_updating')],
    };
  }
  return {
    groups: [],
    push: { label: text('wall_restart'), icon: 'restart', command: run(entityId, state) },
    help: [text('wall_help_restart'), text('wall_help_restarting')],
  };
};
