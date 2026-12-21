// A template says what a tile of its domain shows and does, without drawing
// anything (research.md, R8): every domain and state can be tested at once.
import type { Hass, HassState } from '@zellige/shared/hass';
import type { TextKey } from '@zellige/shared/strings';

import type { Command } from '../commands';

export interface Context {
  hass: Hass;
  entityId: string;
  /** The state to show: the one asked for while a command waits. */
  state: HassState;
  /** The last intensity seen while it was on, in percent. */
  level: number | undefined;
  text: (key: TextKey) => string;
}

export interface Figure {
  value: string;
  unit: string;
}

export interface Gauge {
  label: string;
  /** From 0 to 1. */
  value: number;
  /** How far one press of − or + moves it. */
  step: number;
  figure: (value: number) => Figure;
  /** Nothing when letting go here asks nothing of the device. */
  set: (value: number) => Command | undefined;
}

/** What the circle of a tile does, in words and in a drawing. */
export interface Action {
  label: string;
  icon: string;
}

export interface View {
  word: string;
  /** The circle of the icon is filled with the colour. */
  active: boolean;
  /** The word is written in the warning colour. */
  alert?: boolean;
  /** Instead of the icon of the domain: a lock that stands open. */
  icon?: string;
  figure?: Figure;
  /** The figure is shown on a medium tile even when the circle is not lit. */
  reading?: boolean;
  gauge?: Gauge;
  /** What a tap does; 'sheet' opens the full screen, 'visit' the screen of a room. */
  tap?: Command | 'sheet' | 'visit';
  circle?: Command | 'sheet' | 'visit';
  /** Instead of "Turn on" or "Turn off". */
  action?: Action;
  /** The tile leads to a full screen where the risky way is: a chevron says so. */
  chevron?: boolean;
  /** An action, not a switch: its circle is drawn full and it is never "on". */
  go?: boolean;
  /** On a small tile the word stays hidden, unless something is on its way. */
  plain?: boolean;
  /** A long press opens the full screen; without one, it acts as a tap. */
  sheet: boolean;
}

export type Template = (context: Context) => View;

export interface Choice {
  label: string;
  selected: boolean;
  command: Command;
  /** A choice drawn as a dot of this colour. */
  swatch?: string;
  /** A round button with this drawing, its label read aloud. */
  icon?: string;
  /** Sent with the code typed on the keypad, which is never kept in the command. */
  coded?: boolean;
}

export interface Group {
  title: string;
  /** Dots side by side, round buttons in a row, or a list of words that scrolls. */
  style: 'swatches' | 'moves' | 'list';
  /** Dots with their name written under them. */
  named?: boolean;
  choices: Choice[];
}

export interface Reading {
  title: string;
  value: string;
  note?: string;
}

/** A gauge to push to the top: the way to a risky action (FR-011). */
export interface Push {
  /** What pushing it does: "Unlock". */
  label: string;
  icon: string;
  command: Command;
}

/** The numeric keypad of an alarm (FR-012). */
export interface Keypad {
  /** Above the field of the code: what is done with it. */
  heading: string;
  /** Under the field: what to do. */
  hint: string;
  /** Letters too, when Home Assistant wants them. */
  format: 'number' | 'text';
  /** The check mark sends it, with the typed code. */
  enter?: Command;
}

/** What a full screen offers beside the gauge and the switch of its tile. */
export interface Controls {
  groups: Group[];
  reading?: Reading;
  /** Written under the reading, in the card of its own. */
  help?: string[];
  push?: Push;
  keypad?: Keypad;
}

/** Only what the device declares (FR-013). */
export type Sheet = (context: Context) => Controls;

export const number = (value: unknown, otherwise: number) =>
  typeof value === 'number' ? value : otherwise;

export const stateWord = (hass: Hass, state: HassState) =>
  hass.formatEntityState?.(state) ?? state.state;
