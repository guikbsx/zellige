// Citron, the one theme, in light and in dark: the values of the mockups.
import type { States } from '../hass';
import type { Mode, Screen, Settings } from '../layout';
import { accentOf } from './accent';

export const DEFAULT_COLOR = '#FFE14D';

const LIGHT = {
  '--ink': '#111210',
  '--sub': '#63645e',
  '--tile': '#fdfdfb',
  '--edge': '#ffffff',
  '--line': '#dcdcd5',
  '--paper': '#f1f2ee',
  '--off-num': '#85867f',
  '--warn': '#c2341f',
  '--hatch-a': '#ecece6',
  '--hatch-b': '#deded7',
  '--tint-b': 'rgba(201, 206, 255, 0.5)',
};

const DARK: typeof LIGHT = {
  '--ink': '#f4f4ee',
  '--sub': '#a9aaa2',
  '--tile': '#1d1e1a',
  '--edge': '#2a2b26',
  '--line': '#44453f',
  '--paper': '#111210',
  '--off-num': '#7f8079',
  '--warn': '#ff7b66',
  '--hatch-a': '#262722',
  '--hatch-b': '#31322c',
  '--tint-b': 'rgba(201, 206, 255, 0.12)',
};

/** The mode of the screen, never the theme of the account or of the browser. */
export function isDark(mode: Mode, states: States | undefined): boolean {
  if (mode === 'auto') return states?.['sun.sun']?.state === 'below_horizon';
  return mode === 'dark';
}

/** The colour a screen is drawn in: its own, else the one of the installation. */
export const colorOf = (
  screen?: Pick<Screen, 'color'>,
  settings?: Pick<Settings, 'color'>,
): string => screen?.color || settings?.color || DEFAULT_COLOR;

export function themeTokens(dark: boolean, color: string): Record<string, string> {
  const accent = accentOf(color);
  return {
    ...(dark ? DARK : LIGHT),
    '--accent': accent.color,
    '--accent-stripe': accent.stripe,
    '--on-accent': accent.ink,
    '--on-accent-sub': accent.soft,
    '--tint-a': accent.halo(dark ? 0.1 : 0.32),
    // Warm and cold, for temperatures only; the same in both modes, under the same dark ink.
    '--hot': '#ff9f4a',
    '--cold': '#6fb7ff',
    '--on-tone': '#111210',
  };
}
