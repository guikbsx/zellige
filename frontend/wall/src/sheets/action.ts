// The full screen of a button that restarts something: the gauge to push
// (FR-011). The other buttons have no full screen.
import { restarts, run } from '../templates/action';
import type { Sheet } from '../templates/types';

export const actionSheet: Sheet = ({ entityId, state, text }) => {
  if (!restarts(state)) return { groups: [] };
  return {
    groups: [],
    push: { label: text('wall_restart'), icon: 'restart', command: run(entityId, state) },
    help: [text('wall_help_restart'), text('wall_help_restarting')],
  };
};
