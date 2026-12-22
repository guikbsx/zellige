// Twin of custom_components/zellige/websocket/screens_delete.py. Administrators only.
import type { Hass } from '../hass';
import { call } from './call';

/**
 * Removes the screen and, in the same write, the tiles that show it on every page.
 * Rejects with `conflict` or `not_found`.
 */
export async function deleteScreen(hass: Hass, screenId: string, baseRev: number): Promise<void> {
  await call(hass, { type: 'zellige/screens/delete', screen_id: screenId, base_rev: baseRev });
}
