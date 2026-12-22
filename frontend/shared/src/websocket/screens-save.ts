// Twin of custom_components/zellige/websocket/screens_save.py. Administrators only.
import type { Hass } from '../hass';
import type { Screen } from '../layout';
import { call } from './call';

export interface ScreensSaveResult {
  rev: number;
}

/**
 * Replaces the screen of the same `id`, if it is still at `baseRev`. Rejects with
 * `conflict` when it is not (nothing is written), `not_found`, `name_taken` or
 * `invalid_screen`.
 */
export function saveScreen(
  hass: Hass,
  baseRev: number,
  screen: Screen,
): Promise<ScreensSaveResult> {
  return call(hass, { type: 'zellige/screens/save', base_rev: baseRev, screen });
}
