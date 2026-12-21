import type { Sheet } from '../templates/types';
import { actionSheet } from './action';
import { alarmSheet } from './alarm';
import { climateSheet } from './climate';
import { coverSheet } from './cover';
import { lightSheet } from './light';
import { lockSheet, sirenSheet } from './lock';

const SHEETS: Record<string, Sheet> = {
  alarm_control_panel: alarmSheet,
  button: actionSheet,
  climate: climateSheet,
  cover: coverSheet,
  light: lightSheet,
  lock: lockSheet,
  siren: sirenSheet,
  valve: coverSheet,
};

export const sheetFor = (domain: string): Sheet => SHEETS[domain] ?? (() => ({ groups: [] }));
