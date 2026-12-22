import type { Hass } from '../hass';

/**
 * Whether Home Assistant is in dark mode, for the tab of the editor: its own mode, never the
 * one of the browser (B-29). The screens the wall draws have their own mode (`isDark`).
 *
 * Not documented: `hass.themes.darkMode` is read by Home Assistant's own interface and by
 * Spook. This is the one place that reads it; without it, the tab is light.
 */
export const haDarkMode = (hass: Hass | undefined): boolean => hass?.themes?.darkMode === true;
