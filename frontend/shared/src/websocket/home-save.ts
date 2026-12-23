// Twin of custom_components/zellige/websocket/home_save.py. Administrators only.
import type { Hass } from '../hass';
import type { RowAction } from '../layout';
import { call } from './call';

export interface HomeSaveResult {
  rev: number;
}

/** What is chosen for the generated « Maison »; what is not sent is kept. */
export interface HomeSettings {
  weather?: string | null;
  /** `null` goes back to « Tout éteindre ». */
  actions?: RowAction[] | null;
  hidden_areas?: string[];
}

/**
 * Writes what is chosen for « Maison ». Rejects with `conflict` or `invalid_home` (the message
 * says where).
 */
export function saveHome(hass: Hass, baseRev: number, home: HomeSettings): Promise<HomeSaveResult> {
  return call(hass, { type: 'zellige/home/save', base_rev: baseRev, home });
}
