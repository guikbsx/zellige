// The document of the screens, as custom_components/zellige/layout.py sends it: version 1.4
// (specs/006-home-screens), an older file being brought to it on reading. The fields added since
// the version 1.1 are optional here: a screen reads the same without them.

/** Small 1 × 1, medium 2 × 1, tall 1 × 2 and large 2 × 2. */
export type Size = 'small' | 'medium' | 'tall' | 'large';

/** The id of the generated « Maison », which a panel may be given; no screen ever has it. */
export const HOME_SCREEN_ID = '_home';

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
  kind: 'entity' | 'screen';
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

/** One capsule of the row of actions of a screen or of « Maison » (`./actions`). */
export interface RowAction {
  kind: 'lights' | 'covers_open' | 'covers_close' | 'media_pause' | 'entity';
  /** For `entity`: the scene, script, automation or button to run. */
  entity_id?: string;
  name?: string;
  icon?: string;
}

export interface Screen {
  id: string;
  /** The version of the screen, moved by the server only: it rises with each write. */
  rev?: number;
  name: string;
  /** Its rooms, none to several. Read them with `roomsOf`. */
  area_ids?: string[];
  /** `square` when absent. */
  format?: Format;
  /** Its own colour, `#RRGGBB`; `null` or absent: the one of the settings. */
  color?: string | null;
  mode: Mode;
  sleep_after: number | null;
  /** Whether the sleeping screen shows the lights that are on. `true` when absent. */
  remind_lights?: boolean;
  header: { temperature: string | null; humidity: string | null; third: string | null };
  /** The row above the tiles; `null` or absent: the one of its own accord (`rowOf`). */
  actions?: RowAction[] | null;
  pages: Page[];
}

/** A screen to create: the server gives its `id` and its `rev`. */
export type NewScreen = Omit<Screen, 'id' | 'rev'>;

export interface Settings {
  rev?: number;
  color: string;
  icons: 'zellige' | 'home_assistant';
}

/** What is chosen for the generated « Maison ». */
export interface SharedHome {
  rev?: number;
  /** The weather of its header; `null`: the first the house has. */
  weather: string | null;
  /** Its row; `null` or absent: « Tout éteindre ». */
  actions?: RowAction[] | null;
  /** The rooms « Maison » leaves out. */
  hidden_areas?: string[];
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
  /** What the actions of a row reach, sent from 0.4.0. */
  covers?: Array<{ entity_id: string; area_id: string | null }>;
  players?: Array<{ entity_id: string; area_id: string | null }>;
  locks?: Array<{ entity_id: string; area_id: string | null }>;
  openings: Array<{ entity_id: string; area_id: string | null }>;
  safety: Array<{ entity_id: string; area_id: string | null; kind: string }>;
  alarms: Array<{ entity_id: string; area_id: string | null }>;
  /** The vacuums that clean by room, and the rooms each is set up for. */
  cleaners: Array<{ entity_id: string; area_ids: string[] }>;
  persons: string[];
  weather: string[];
}

/** The rooms of a screen: none for one of the whole house. */
export const roomsOf = (screen: Pick<Screen, 'area_ids'>): readonly string[] =>
  screen.area_ids ?? NO_ROOM;

// The same list for the same screen: what is given it is not drawn again for nothing.
const NO_ROOM: readonly string[] = [];
