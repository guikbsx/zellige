// The document of the screens, as custom_components/zellige/layout.py checks it
// (specs/002-wall-display/data-model.md, specs/003-editor/data-model.md for the fields of
// version 1.2, and specs/004-screen-formats for those of 1.3). The server always sends the
// fields of 1.2 and 1.3; they are optional here because a document of 1.1 reads the same
// without them, which is how the wall reads it.
export type Size = 'small' | 'medium' | 'large';

/** How a screen lays out its tiles (see `./formats`). */
export type Format = 'square' | 'portrait' | 'landscape' | 'adaptive';

/** The formats that place their tiles on a fixed grid. */
export type GridFormat = Exclude<Format, 'adaptive'>;

export type Mode = 'light' | 'dark' | 'auto';

export interface Tile {
  /** Its place on a grid; absent on an adaptive page, where the order of the list says it. */
  col?: number;
  row?: number;
  size: Size;
  kind: 'entity' | 'screen' | 'lights_off';
  entity_id?: string;
  screen_id?: string;
  name?: string;
  icon?: string;
}

/** A tile with its place, as it is drawn. */
export type PlacedTile = Tile & {
  col: number;
  row: number;
  /** For a tile of an adaptive page, its rank in the list: it names it wherever it lands. */
  rank?: number;
};

export interface Page {
  tiles: Tile[];
}

/** A "Home" page: the shared one, or the own page of a screen. */
export interface HomePage {
  weather: string | null;
  tiles: Tile[];
}

export interface Screen {
  id: string;
  /** The version of the screen, moved by the server only: it rises with each write. */
  rev?: number;
  name: string;
  area_id: string | null;
  /** `square` when absent. */
  format?: Format;
  /** Its own colour, `#RRGGBB`; `null` or absent: the one of the settings. */
  color?: string | null;
  mode: Mode;
  sleep_after: number | null;
  /** Whether the sleeping screen shows the lights that are on. `true` when absent. */
  remind_lights?: boolean;
  header: { temperature: string | null; humidity: string | null; third: string | null };
  pages: Page[];
  /** The own "Home" page of the screen; `null` when it shows the shared one. */
  home?: HomePage | null;
}

/** A screen to create: the server gives its `id` and its `rev`. */
export type NewScreen = Omit<Screen, 'id' | 'rev'>;

export interface Settings {
  rev?: number;
  color: string;
  icons: 'zellige' | 'home_assistant';
}

/** The shared « Maison »: its `tiles` are those of the square format. */
export interface SharedHome extends HomePage {
  rev?: number;
  /** The pages of the other formats; one that is not there is the square one. */
  formats?: Partial<Record<Exclude<Format, 'square'>, Page>>;
}

export interface Layout {
  screens: Screen[];
  home: SharedHome;
  settings: Settings;
}

/** The tiles left out when reading, by screen and for the shared "Home" page. */
export interface Unreadable {
  screens: Record<string, number>;
  home: number;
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
