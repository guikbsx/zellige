// Twin of custom_components/zellige/websocket/panels_subscribe.py. Administrators only.
export const PANELS_SUBSCRIBE = { type: 'zellige/panels/subscribe' } as const;

/** A wall panel, as the server keeps it. */
export interface WallPanel {
  id: string;
  /** In the order of arrival, never used twice. */
  number: number;
  /** `null` until an administrator gives it one. */
  name: string | null;
  /** `null` when the panel shows no screen, or one that is gone; `_home` for « Maison ». */
  screen_id: string | null;
  /** The server's time of the last signal, with its zone. */
  seen_at: string;
}

export interface PanelsEvent {
  /** The server's time when the event left: what each `seen_at` is compared with. */
  now: string;
  panels: WallPanel[];
}
