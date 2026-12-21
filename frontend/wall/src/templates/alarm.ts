// The alarm panels (docs/produit/domaines.md). A tap only opens the full screen,
// which asks for the code, or for a push when Home Assistant has no code.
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

export const alarm: Template = ({ hass, state }) => ({
  word: stateWord(hass, state),
  active: state.state !== 'disarmed',
  alert: state.state === 'triggered',
  icon: ICONS[state.state] ?? 'alarm',
  tap: 'sheet',
  circle: 'sheet',
  chevron: true,
  sheet: true,
});
