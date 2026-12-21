// The document of the screens, as custom_components/zellige/layout.py checks it
// (specs/002-wall-display/data-model.md).
export type Size = 'small' | 'medium' | 'large';

export type Mode = 'light' | 'dark' | 'auto';

export interface Tile {
  col: number;
  row: number;
  size: Size;
  kind: 'entity' | 'screen' | 'lights_off';
  entity_id?: string;
  screen_id?: string;
  name?: string;
  icon?: string;
}

export interface Page {
  tiles: Tile[];
}

export interface Screen {
  id: string;
  name: string;
  area_id: string | null;
  mode: Mode;
  sleep_after: number | null;
  header: { temperature: string | null; humidity: string | null; third: string | null };
  pages: Page[];
}

export interface Layout {
  screens: Screen[];
  home: { weather: string | null; tiles: Tile[] };
  settings: { color: string; icons: 'zellige' | 'home_assistant' };
}

/** What `zellige/rooms/subscribe` sends: the rooms, never stored. */
export interface Rooms {
  areas: Array<{ id: string; name: string }>;
  lights: Array<{ entity_id: string; area_id: string | null }>;
  openings: Array<{ entity_id: string; area_id: string | null }>;
  safety: Array<{ entity_id: string; area_id: string | null; kind: string }>;
  alarms: Array<{ entity_id: string; area_id: string | null }>;
  /** The vacuums that clean by room, and the rooms each is set up for. */
  cleaners: Array<{ entity_id: string; area_ids: string[] }>;
  persons: string[];
  weather: string[];
}
