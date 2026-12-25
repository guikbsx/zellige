// A template says what a tile of its domain shows and does, without drawing
// anything (research.md, R8): every domain and state can be tested at once.
import type { Hass, HassState } from '../../hass';
import type { Say } from '../../strings';

import type { Command } from '../commands';
import type { Scene } from '../scene';

export interface Context {
  hass: Hass;
  entityId: string;
  /** The state to show: the one asked for while a command waits. */
  state: HassState;
  /** The last intensity seen while it was on, in percent. */
  level: number | undefined;
  text: Say;
  /** What a full screen asked Home Assistant for: a list, a forecast, a day of events. */
  data?: unknown;
  /** The room of the page the tile is on; none on the page of the house. */
  area?: string | undefined;
  /** The rooms a vacuum is set up to clean. */
  cleans?: string[] | undefined;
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
  /** A closed garage or valve: only the large tile opens it, pushed to the top (FR-011). */
  pushOnly?: boolean;
  /** What the device measures, on the same scale: a dashed line. */
  mark?: number | undefined;
  /** A device with a few steps only: that many, each cut by a line. */
  cuts?: number;
}

export type Tone = 'hot' | 'cold';

/** One setpoint of a dial: where it stands, how it reads, and its steps. */
export interface DialEnd {
  /** From 0 to 1. */
  at: number;
  text: string;
  tone?: Tone | undefined;
  less?: Command | undefined;
  more?: Command | undefined;
}

/** The setpoint of a heating or a cooling as an arc: one end, or the low and the high. */
export interface Dial {
  word: string;
  note?: string;
  /** Where the temperature of the room stands, from 0 to 1. */
  room?: number | undefined;
  ends: DialEnd[];
  off: boolean;
}

/** A value said large beside its « less » and « more ». */
export interface Stepper {
  title: string;
  value: string;
  unit?: string;
  note?: string;
  less?: Command | undefined;
  more?: Command | undefined;
}

/** A round button of a wide tile (specs/006-home-screens, FR-032). */
export interface Button {
  label: string;
  icon: string;
  /** Nothing when a press would change nothing; 'sheet' asks on the full screen. */
  command: Command | 'sheet' | undefined;
  /** Written in the button instead of a drawing: « I », « O ». */
  text?: string;
}

/** What the circle of a tile does, in words and in a drawing. */
export interface Action {
  label: string;
  icon: string;
}

export interface View {
  word: string;
  /** The word only says what the colour says already: it is heard, not written. */
  quiet?: boolean;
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
  /** On a wide tile, beside its name. */
  buttons?: Button[];
  /** Over the fill of a large tile, in the place of its figure. */
  low?: Button[];
  /** A small red mark at the top right of a tile: it records. */
  dot?: boolean;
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
  /** The figure counts time: draw the tile again every second. */
  ticking?: boolean;
  /** No round switch on the large tile nor on the full screen: « off » is a mode. */
  noSwitch?: boolean;
  /** The icon of the circle turns: the device runs. */
  spins?: boolean;
  /** Tiles without a gauge write their state too, whether on or off (specs/008, FR-007). */
  written?: boolean;
  /** What those tiles write in the place of the word: the intensity of a lamp. */
  note?: string;
  /** Written at the bottom right of a wide tile: what a tap does now. */
  cue?: string;
  /** A ring turns at the top right of a wide tile: it is running. */
  busy?: boolean;
  /** The buttons of a wide tile stand at its top right, as keys. */
  keys?: boolean;
  /** The wide tile draws a switch, on or off. */
  toggle?: boolean;
  /** The circle is lit and the tile is not filled: enabled, not running. */
  unlit?: boolean;
  /** The colour of the lamp, which fills its tile and its gauge. */
  tint?: [number, number, number];
  /** The tint is for the gauge alone: a flat tile keeps the colour of the screen. */
  tintGauge?: boolean;
  /** A large tile draws this dial in the place of its gauge. */
  dial?: Dial;
  /** Written in the place of the word on a wide tile. */
  wide?: string | undefined;
  /** The picture of what opens, in the place of the fill of a gauge. */
  scene?: Scene;
  /** The name of a wide tile stands beside its circle, not below it. */
  beside?: boolean;
  /** Written under it, with a chevron: what a push on the full screen does. */
  ask?: string;
  /** The word is written large at the bottom of a wide tile. */
  bold?: boolean;
  /** Something is wrong or sounds: the whole tile is filled with the warning colour. */
  danger?: boolean;
  /** Written in the place of the word under the name of a tile two cells tall. */
  head?: string | undefined;
  /** The figure stands on small and medium tiles too, on or off. */
  shows?: boolean;
}

export type Template = (context: Context) => View;

/** A device that is not there: nothing to show, nothing to do. */
export const NOTHING: View = { word: '', active: false, sheet: false };

export interface Choice {
  label: string;
  selected: boolean;
  command: Command;
  /** Filled warm or cold rather than in the colour, for what is about temperatures. */
  tone?: Tone | 'off';
  /** A choice drawn as a dot of this colour. */
  swatch?: string;
  /** A round button with this drawing, its label read aloud. */
  icon?: string;
  /** What stands for none of them: in force, it rings no button. */
  idle?: boolean;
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
  /** Not what one comes for: it waits behind a button that carries its title. */
  folded?: boolean;
  /** The drawing of that button; dots of colour draw their own. */
  icon?: string;
  /** The title is written even alone: what it holds does not say what it does. */
  titled?: boolean;
  /** Many names: two columns that scroll, beside a narrow gauge. */
  grid?: boolean;
}

export interface Reading {
  title: string;
  value: string;
  /** Written small after the value. */
  unit?: string;
  note?: string;
  /** The value says what it is by itself: the title is only read aloud. */
  quiet?: boolean;
}

/** A gauge to push to the top: the way to a risky action (FR-011). */
export interface Push {
  /** What pushing it does: "Unlock". */
  label: string;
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
  /** Buttons that take the code with them: a latch, a mode. */
  choices?: Choice[];
}

/** One line of a list: a thing to tick, an event, a day of forecast. */
export interface Row {
  label: string;
  note?: string;
  icon?: string;
  /** A box to tick: what its tap sends. */
  check?: { done: boolean; command: Command };
}

/** A list the device keeps, read and not written, but for its boxes. */
export interface Rows {
  title: string;
  rows: Row[];
  /** Written when there is nothing to list. */
  empty: string;
  /** The rows say what they are by themselves: the title is only read aloud. */
  quiet?: boolean;
}

/** An image the device makes, shown whole; brought again every `refresh` ms. */
export interface Picture {
  url: string;
  label: string;
  refresh: number;
}

/** What a lamp shows in front: its members, its colours, its whites or its effects. */
export type LampTab = 'lamps' | 'colour' | 'white' | 'effects';

/** What the full screen of a light offers, as the light declares it (specs/008, FR-014). */
export interface Lamp {
  /** In the order they are offered; more than one draws a bar of tabs. */
  tabs: Array<{ key: LampTab; title: string }>;
  /** The one in front until another is asked for. */
  first: LampTab | undefined;
  subtitle: (tab: LampTab | undefined) => string;
  wheel?: {
    /** Degrees, and percent; nothing when the lamp shows no colour. */
    hue: number | undefined;
    saturation: number;
    pick: (hue: number, saturation: number) => Command;
  };
  /** The white of a colour strip that has no temperature. */
  pure?: Choice;
  temperature?: {
    min: number;
    max: number;
    value: number | undefined;
    set: (kelvin: number) => Command;
  };
  whites?: Choice[];
  effects?: Choice[];
  /** The lamps of a group. */
  members?: string[];
}

/** A narrow gauge of a stage: it sends once the finger lets go. */
export interface Bar {
  title: string;
  /** From 0 to 1; nothing while nothing was chosen. */
  value: number | undefined;
  step: number;
  figure: (value: number) => Figure;
  set: (value: number) => Command;
  /** The buttons under it: « Closed » and « Open » of the slats. */
  foot?: Choice[];
}

/**
 * What opens, locks or sounds (specs/008, FR-010): its picture or a card on the left, what
 * moves it beside it or below, then the narrow gauges and the gauges to push.
 */
export interface Stage {
  scene?: Scene;
  /** The picture follows the finger, as the gauge of the tile does. */
  drag?: boolean;
  /** Written large on the picture. */
  figure?: Figure;
  /** In the place of a picture, a drawing with a line under it. */
  card?: { icon: string; note?: string; on?: boolean };
  /** The buttons under the picture or beside it: the labels are written under the drawings. */
  moves: Choice[];
  bars: Bar[];
  /** How to push, written under the picture. */
  hint?: string;
}

/** What is chosen before a siren sounds: it goes with the push, never on its own. */
export interface SirenOptions {
  tones: Array<{ value: string | number; label: string }>;
  durations: number[];
  volume: boolean;
}

/** What a full screen offers beside the gauge and the switch of its tile. */
export interface Controls {
  lamp?: Lamp;
  /** A switch in large, with the measures and the other sockets of its device. */
  plug?: boolean;
  /** In the place of the state, under the name. */
  subtitle?: string;
  groups: Group[];
  rows?: Rows;
  picture?: Picture;
  reading?: Reading;
  /** Written under the reading, in the card of its own. */
  help?: string[];
  push?: Push;
  /** A second gauge to push: the latch of a door. */
  latch?: Push;
  keypad?: Keypad;
  stage?: Stage;
  siren?: SirenOptions;
  /** An alarm that rings fills the screen with the warning colour. */
  triggered?: boolean;
  /** No round switch in the header: the screen has its own buttons. */
  noPower?: boolean;
  /** Its modes in large, in one column. */
  modes?: Choice[];
  /** What stands beside the gauge fits in a column: the gauge takes the rest. */
  narrow?: boolean;
  /**
   * Heat and air (specs/008, FR-010): one column that scrolls, under what is named here,
   * with every group in the open.
   */
  top?: 'dial' | 'gauge' | 'tank' | 'fan' | 'list';
  /** The modes, in a bar that stays at the bottom. */
  bar?: Choice[];
  stepper?: Stepper;
  /** Nothing but names to choose from: large tiles, two by two. */
  big?: boolean;
}

/** Only what the device declares (FR-013). */
export type Sheet = (context: Context) => Controls;

export const number = (value: unknown, otherwise: number) =>
  typeof value === 'number' ? value : otherwise;

/** On and off are told by the colour of the tile. */
export const onOff = (state: HassState) => state.state === 'on' || state.state === 'off';

export const stateWord = (hass: Hass, state: HassState) =>
  hass.formatEntityState?.(state) ?? state.state;
