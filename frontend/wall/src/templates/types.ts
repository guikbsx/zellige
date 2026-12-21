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
  set: (value: number) => Command;
}

export interface View {
  word: string;
  /** The circle of the icon is filled with the colour. */
  active: boolean;
  figure?: Figure;
  gauge?: Gauge;
  /** What a tap does; 'sheet' when it opens the full screen. */
  tap?: Command | 'sheet';
  circle?: Command;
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
}

export interface Group {
  title: string;
  /** Dots side by side, or a list of words that scrolls. */
  style: 'swatches' | 'list';
  /** Dots with their name written under them. */
  named?: boolean;
  choices: Choice[];
}

export interface Reading {
  title: string;
  value: string;
  note?: string;
}

/** What a full screen offers beside the gauge and the switch of its tile. */
export interface Controls {
  groups: Group[];
  reading?: Reading;
}

/** Only what the device declares (FR-013). */
export type Sheet = (context: Context) => Controls;

export const number = (value: unknown, otherwise: number) =>
  typeof value === 'number' ? value : otherwise;

export const stateWord = (hass: Hass, state: HassState) =>
  hass.formatEntityState?.(state) ?? state.state;
