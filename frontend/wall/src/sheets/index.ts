import type { Sheet } from '@zellige/shared/draw/templates/types';
import { actionSheet } from './action';
import { alarmSheet } from './alarm';
import { climateSheet, waterHeaterSheet } from './climate';
import { coverSheet } from './cover';
import { fanSheet, humiditySheet } from './fan';
import { imageSheet } from './image';
import { calendarSheet, todoSheet, weatherSheet } from './list';
import { lightSheet } from './light';
import { lockSheet, sirenSheet } from './lock';
import { mediaSheet } from './media';
import { mowerSheet, vacuumSheet } from './robot';
import { selectorSheet } from './selector';
import { clockSheet, timerSheet } from './time';

const SHEETS: Record<string, Sheet> = {
  alarm_control_panel: alarmSheet,
  button: actionSheet,
  calendar: calendarSheet,
  camera: imageSheet,
  climate: climateSheet,
  cover: coverSheet,
  fan: fanSheet,
  humidifier: humiditySheet,
  image: imageSheet,
  input_datetime: clockSheet,
  input_select: selectorSheet,
  lawn_mower: mowerSheet,
  light: lightSheet,
  lock: lockSheet,
  media_player: mediaSheet,
  select: selectorSheet,
  siren: sirenSheet,
  switch: () => ({ groups: [], plug: true }),
  time: clockSheet,
  timer: timerSheet,
  todo: todoSheet,
  vacuum: vacuumSheet,
  valve: coverSheet,
  water_heater: waterHeaterSheet,
  weather: weatherSheet,
};

export const sheetFor = (domain: string): Sheet => SHEETS[domain] ?? (() => ({ groups: [] }));
