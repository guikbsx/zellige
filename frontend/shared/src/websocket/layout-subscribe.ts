// Twin of custom_components/zellige/websocket/layout_subscribe.py.
import type { Layout, Unreadable } from '../layout';

export const LAYOUT_SUBSCRIBE = { type: 'zellige/layout/subscribe' } as const;

export interface LayoutEvent {
  layout: Layout;
  /** Fingerprint of the wall script Home Assistant serves. */
  wall: string | null;
  /** Always there from version 1.2 of the document. */
  unreadable?: Unreadable;
}
