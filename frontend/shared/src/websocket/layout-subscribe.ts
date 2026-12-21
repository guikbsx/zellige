// Twin of custom_components/zellige/websocket/layout_subscribe.py.
import type { Layout } from '../layout';

export const LAYOUT_SUBSCRIBE = { type: 'zellige/layout/subscribe' } as const;

export interface LayoutEvent {
  layout: Layout;
  /** Fingerprint of the wall script Home Assistant serves. */
  wall: string | null;
}
