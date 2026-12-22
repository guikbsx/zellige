// Twin of custom_components/zellige/websocket/home_save.py. Administrators only.
import type { Hass } from '../hass';
import type { Format, HomePage } from '../layout';
import { call } from './call';

export interface HomeSaveResult {
  rev: number;
}

/**
 * Writes the shared « Maison » of one format and keeps those of the others: for `square`, the
 * page itself; else `home.tiles` becomes the page of that format. Rejects with `conflict` or
 * `invalid_home` (the message says where).
 */
export function saveHome(
  hass: Hass,
  baseRev: number,
  home: HomePage,
  format: Format = 'square',
): Promise<HomeSaveResult> {
  const which = format === 'square' ? {} : { format };
  return call(hass, { type: 'zellige/home/save', base_rev: baseRev, home, ...which });
}
