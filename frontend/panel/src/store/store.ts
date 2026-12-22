// What the editor follows from Home Assistant: the screens, the rooms and the devices of the
// house. Each is one subscription that lives as long as the page does (B-18, B-19); the state
// is replaced, never changed, so that a view only draws again when what it reads has moved.
import type { Hass } from '@zellige/shared/hass';
import type { Layout, Rooms, Unreadable } from '@zellige/shared/layout';
import { Subscription } from '@zellige/shared/subscription';
import { CATALOG_SUBSCRIBE, type Catalog } from '@zellige/shared/websocket/catalog-subscribe';
import { LAYOUT_SUBSCRIBE, type LayoutEvent } from '@zellige/shared/websocket/layout-subscribe';
import { ROOMS_SUBSCRIBE } from '@zellige/shared/websocket/rooms-subscribe';

export interface EditorState {
  layout: Layout | undefined;
  /** How many tiles could not be read, per screen: they go at the next write of that screen. */
  unreadable: Unreadable | undefined;
  rooms: Rooms | undefined;
  catalog: Catalog | undefined;
  /** False from the moment Home Assistant says the connection is down. */
  connected: boolean;
}

export class EditorStore {
  state: EditorState = {
    layout: undefined,
    unreadable: undefined,
    rooms: undefined,
    catalog: undefined,
    connected: true,
  };

  private stopped = false;

  private readonly layoutFeed = new Subscription<LayoutEvent>(LAYOUT_SUBSCRIBE, (event) =>
    this.set('layout', {
      layout: event.layout,
      unreadable: event.unreadable ?? { screens: {}, home: 0 },
    }),
  );

  private readonly roomsFeed = new Subscription<Rooms>(ROOMS_SUBSCRIBE, (rooms) =>
    this.set('rooms', { rooms }),
  );

  // Until the integration brings the devices, Home Assistant refuses the command and the feed
  // asks again every few seconds: the rest of the editor does not wait for it.
  private readonly catalogFeed = new Subscription<Catalog>(CATALOG_SUBSCRIBE, (catalog) =>
    this.set('catalog', { catalog }),
  );

  /** `changed` is told what moved, after the state was replaced. */
  constructor(private readonly changed: (what: keyof EditorState) => void) {}

  /** To call with every new `hass`. */
  update(hass: Hass | undefined) {
    if (this.stopped || !hass) return;
    const connected = hass.connected !== false;
    if (connected !== this.state.connected) this.set('connected', { connected });
    this.layoutFeed.update(hass);
    this.roomsFeed.update(hass);
    this.catalogFeed.update(hass);
  }

  /** When the element leaves the page. */
  stop() {
    this.stopped = true;
    this.layoutFeed.stop();
    this.roomsFeed.stop();
    this.catalogFeed.stop();
  }

  private set(what: keyof EditorState, next: Partial<EditorState>) {
    if (this.stopped) return;
    this.state = { ...this.state, ...next };
    this.changed(what);
  }
}
