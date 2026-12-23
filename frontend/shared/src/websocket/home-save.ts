// Twin of custom_components/zellige/websocket/home_save.py. Administrators only.
import type { Hass } from '../hass';
import type { Format, HomePage, RowAction } from '../layout';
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
 * says where). The page of 0.3.0 and its `format` are of no use any more: the server refuses a
 * page with a tile.
 */
export function saveHome(
  hass: Hass,
  baseRev: number,
  home: HomeSettings | HomePage,
  format: Format = 'square',
): Promise<HomeSaveResult> {
  const which = format === 'square' ? {} : { format };
  return call(hass, { type: 'zellige/home/save', base_rev: baseRev, home, ...which });
}
