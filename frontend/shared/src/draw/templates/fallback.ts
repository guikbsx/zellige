// A domain whose template is still to come: its name and state, and no action.
import { stateWord, type Template } from './types';

export const fallback: Template = ({ hass, state }) => ({
  word: stateWord(hass, state),
  active: false,
  sheet: false,
});
