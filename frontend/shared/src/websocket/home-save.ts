// Twin of custom_components/zellige/websocket/home_save.py. Administrators only.
import type { Hass } from '../hass';
import type { HomePage } from '../layout';
import { call } from './call';

export interface HomeSaveResult {
  rev: number;
}

/** Rejects with `conflict` or `invalid_home` (the message says where). */
export function saveHome(hass: Hass, baseRev: number, home: HomePage): Promise<HomeSaveResult> {
  return call(hass, { type: 'zellige/home/save', base_rev: baseRev, home });
}
