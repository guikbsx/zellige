import type { Sheet } from '../templates/types';
import { climateSheet } from './climate';
import { lightSheet } from './light';

const SHEETS: Record<string, Sheet> = { climate: climateSheet, light: lightSheet };

export const sheetFor = (domain: string): Sheet => SHEETS[domain] ?? (() => ({ groups: [] }));
