// Citron, the one theme, in light and in dark: the values of the mockups.
import type { States } from '../hass';
import type { Mode } from '../layout';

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
  '--tint-a': 'rgba(255, 225, 77, 0.32)',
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
  '--tint-a': 'rgba(255, 225, 77, 0.1)',
  '--tint-b': 'rgba(201, 206, 255, 0.12)',
};

/** The mode of the screen, never the theme of the account or of the browser. */
export function isDark(mode: Mode, states: States | undefined): boolean {
  if (mode === 'auto') return states?.['sun.sun']?.state === 'below_horizon';
  return mode === 'dark';
}

export function themeTokens(dark: boolean, color: string): Record<string, string> {
  const yellow = color.toUpperCase() === DEFAULT_COLOR;
  return {
    ...(dark ? DARK : LIGHT),
    '--accent': color,
    // The stripes and the text of another colour are worked out with the colour
    // choice (FR-033).
    '--accent-stripe': yellow ? '#F2CC1F' : color,
    '--on-accent': '#111210',
    '--on-accent-sub': '#4a4a3e',
  };
}
