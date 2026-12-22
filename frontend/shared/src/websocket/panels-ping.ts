// Twin of custom_components/zellige/websocket/panels_ping.py. Open to every connected account:
// the wall runs with an account that has no administrator rights.
import type { Hass } from '../hass';
import { call } from './call';

/** What a wall says of how it shows its screen (research.md, R21). */
export interface Shown {
  /** `1` to `5` for the pages of the screen, `home` for « Home », `null` when it shows none of them. */
  page: string | null;
  /** The panel is dark: nobody has touched it for a while. */
  asleep: boolean;
}

/**
 * Says that the panel `panelId` is there and shows `screenId` (or none: `null`), and how. Rejects
 * with `not_loaded` while Zellige is not set up, and `limit_reached` when fifty panels are known.
 */
export function pingPanel(
  hass: Hass,
  panelId: string,
  screenId: string | null,
  shown: Shown,
): Promise<null> {
  return call(hass, {
    type: 'zellige/panels/ping',
    panel_id: panelId,
    screen_id: screenId,
    page: shown.page,
    asleep: shown.asleep,
  });
}
