import type { Sheet } from '@zellige/shared/draw/templates/types';
import { actionSheet } from './action';
import { alarmSheet } from './alarm';
import { climateSheet, waterHeaterSheet } from './climate';
import { coverSheet } from './cover';
import { fanSheet, humiditySheet } from './fan';
import { calendarSheet, todoSheet, weatherSheet } from './list';
import { lightSheet } from './light';
import { imagePanel } from './image';
import { lockSheet, sirenSheet } from './lock';
import { mediaPanel } from './media';
import type { PanelOf } from './panel';
import { mowerPanel, vacuumPanel } from './robot';
import { selectorSheet } from './selector';
import { clockSheet, timerSheet } from './time';

const SHEETS: Record<string, Sheet> = {
  alarm_control_panel: alarmSheet,
  button: actionSheet,
  calendar: calendarSheet,
  climate: climateSheet,
  cover: coverSheet,
  fan: fanSheet,
  humidifier: humiditySheet,
  input_datetime: clockSheet,
  input_select: selectorSheet,
  light: lightSheet,
  lock: lockSheet,
  select: selectorSheet,
  siren: sirenSheet,
  switch: () => ({ groups: [], plug: true }),
  time: clockSheet,
  timer: timerSheet,
  todo: todoSheet,
  valve: coverSheet,
  water_heater: waterHeaterSheet,
  weather: weatherSheet,
};

export const sheetFor = (domain: string): Sheet => SHEETS[domain] ?? (() => ({ groups: [] }));

const PANELS: Record<string, PanelOf> = {
  camera: imagePanel,
  image: imagePanel,
  lawn_mower: mowerPanel,
  media_player: mediaPanel,
  vacuum: vacuumPanel,
};

/** The families that draw their own full screen. */
export const panelFor = (domain: string): PanelOf | undefined => PANELS[domain];
