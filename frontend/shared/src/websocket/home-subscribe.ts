// Twin of custom_components/zellige/websocket/home_subscribe.py: the generated « Maison ».
// Open to every account; only what it may read is sent. The row, the weather and the hidden
// rooms are read in `layout.home`.
export const HOME_SUBSCRIBE = { type: 'zellige/home/subscribe' } as const;

/** A recommended device, and the size it is drawn at. */
export interface HomeDevice {
  entity_id: string;
  size: 'small' | 'medium';
}

export interface HomeRoom {
  area_id: string;
  name: string;
  /** A temperature sensor. */
  temperature: string | null;
  /** Left out of « Maison »; the room can still be opened. */
  hidden: boolean;
  devices: HomeDevice[];
}

export interface HomeEvent {
  /** The rooms that have a device, in the order of Home Assistant. */
  rooms: HomeRoom[];
}
