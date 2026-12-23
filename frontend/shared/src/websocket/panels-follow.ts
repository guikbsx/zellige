// Twin of custom_components/zellige/websocket/panels_follow.py. Every account: the wall follows
// its own identifier.
export const followPanel = (panelId: string) =>
  ({ type: 'zellige/panels/follow', panel_id: panelId }) as const;

/**
 * `deleted`: show « Panneau supprimé », with « Le rebrancher » (`restorePanel`). `dissociated`:
 * forget the screen, show the list, and signal `screen_id: null`. An unknown panel is `linked`.
 */
export type PanelState = 'linked' | 'dissociated' | 'deleted';

export interface PanelStateEvent {
  state: PanelState;
}
