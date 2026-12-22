// Twin of custom_components/zellige/websocket/settings_save.py. Administrators only.
import type { Hass } from '../hass';
import type { Settings } from '../layout';
import { call } from './call';

export interface SettingsSaveResult {
  rev: number;
}

/** Rejects with `conflict` or `invalid_settings` (the message says where). */
export function saveSettings(
  hass: Hass,
  baseRev: number,
  settings: Omit<Settings, 'rev'>,
): Promise<SettingsSaveResult> {
  return call(hass, { type: 'zellige/settings/save', base_rev: baseRev, settings });
}
