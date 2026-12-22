// Twin of custom_components/zellige/websocket/display_subscribe.py. Open to every connected
// account: the wall runs with an account that has no administrator rights.
export const DISPLAY_SUBSCRIBE = { type: 'zellige/display/subscribe' } as const;

export interface DisplayEvent {
  /** The dimming level of each screen that has one, 0 to 100. A screen that is not there is at 100. */
  levels: Record<string, number>;
}
