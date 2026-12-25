// The alarm panels (docs/produit/domaines.md). A tap only opens the full screen,
// which asks for the code, or for a push when Home Assistant has no code.
import type { PlainKey } from '../../strings';
import type { Template } from './types';
import { stateWord } from './types';

const ICONS: Record<string, string> = {
  disarmed: 'alarm-disarmed',
  armed_home: 'alarm-home',
  armed_away: 'alarm-away',
  armed_night: 'alarm-night',
  armed_vacation: 'alarm-vacation',
  armed_custom_bypass: 'alarm-custom',
  arming: 'alarm-arming',
  pending: 'alarm-arming',
  disarming: 'alarm-disarmed',
  triggered: 'alarm-triggered',
};

// What a small tile has the room to say of an armed alarm: its mode.
const MODES: Record<string, PlainKey> = {
  armed_home: 'wall_arm_home',
  armed_away: 'wall_arm_away',
  armed_night: 'wall_arm_night',
  armed_vacation: 'wall_arm_vacation',
  armed_custom_bypass: 'wall_arm_custom',
};

export const alarm: Template = ({ hass, state, text }) => {
  const word = stateWord(hass, state);
  const mode = MODES[state.state];
  return {
    word,
    // Filled once it is armed, not while it is on its way there.
    active: mode !== undefined || state.state === 'triggered',
    alert: state.state === 'triggered',
    danger: state.state === 'triggered',
    icon: ICONS[state.state] ?? 'alarm',
    tap: 'sheet',
    circle: 'sheet',
    chevron: true,
    sheet: true,
    beside: true,
    bold: true,
    written: true,
    wide: word,
    ...(mode ? { note: text(mode) } : {}),
  };
};
