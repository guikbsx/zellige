import type { Sheet } from '@zellige/shared/draw/templates/types';
import { actionSheet } from './action';
import { alarmSheet } from './alarm';
import { climateSheet, waterHeaterSheet } from './climate';
import { coverSheet } from './cover';
import { fanSheet, humiditySheet } from './fan';
import { calendarPanel, todoPanel } from './list';
import { lightSheet } from './light';
import { imagePanel } from './image';
import { lockSheet, sirenSheet } from './lock';
import { mediaPanel } from './media';
import type { PanelOf } from './panel';
import { mowerPanel, vacuumPanel } from './robot';
import { numberPanel } from './number';
import { counterPanel, readingPanel, updatePanel } from './readings';
import { selectorPanel } from './selector';
import { clockPanel, timerPanel } from './time';
import { weatherPanel } from './weather';

const SHEETS: Record<string, Sheet> = {
  alarm_control_panel: alarmSheet,
  button: actionSheet,
  climate: climateSheet,
  cover: coverSheet,
  fan: fanSheet,
  humidifier: humiditySheet,
  light: lightSheet,
  lock: lockSheet,
  siren: sirenSheet,
  switch: () => ({ groups: [], plug: true }),
  valve: coverSheet,
  water_heater: waterHeaterSheet,
};

export const sheetFor = (domain: string): Sheet => SHEETS[domain] ?? (() => ({ groups: [] }));

const PANELS: Record<string, PanelOf> = {
  binary_sensor: readingPanel,
  counter: counterPanel,
  sensor: readingPanel,
  update: updatePanel,
  calendar: calendarPanel,
  camera: imagePanel,
  image: imagePanel,
  input_datetime: clockPanel,
  input_number: numberPanel,
  input_select: selectorPanel,
  lawn_mower: mowerPanel,
  media_player: mediaPanel,
  number: numberPanel,
  select: selectorPanel,
  time: clockPanel,
  timer: timerPanel,
  todo: todoPanel,
  vacuum: vacuumPanel,
  weather: weatherPanel,
};

/** The families that draw their own full screen. */
export const panelFor = (domain: string): PanelOf | undefined => PANELS[domain];
