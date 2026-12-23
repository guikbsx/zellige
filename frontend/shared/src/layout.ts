// The document of the screens, as custom_components/zellige/layout.py checks it
// (specs/002-wall-display/data-model.md, specs/003-editor/data-model.md for the fields of
// version 1.2, specs/004-screen-formats for those of 1.3 and specs/006-home-screens for those
// of 1.4). The server always sends the fields of 1.2 to 1.4; they are optional here because a
// document of 1.1 reads the same without them, which is how the wall reads it.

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
  /** `lights_off` is 0.3.0's: the server turns it into the action of the row. */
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

/** One capsule of the row of actions of a screen or of « Maison » (`./actions`). */
export interface RowAction {
  kind: 'lights' | 'covers_open' | 'covers_close' | 'media_pause' | 'entity';
  /** For `entity`: the scene, script, automation or button to run. */
  entity_id?: string;
  name?: string;
  icon?: string;
}

/**
 * A "Home" page of 0.3.0: the server sends none any more. Still read by the wall and the editor
 * until they draw the generated « Maison » (specs/006-home-screens).
 */
export interface HomePage {
  weather: string | null;
  tiles: Tile[];
}

export interface Screen {
  id: string;
  /** The version of the screen, moved by the server only: it rises with each write. */
  rev?: number;
  name: string;
  /** Its rooms, none to several. Read them with `roomsOf`. */
  area_ids?: string[];
  /** @deprecated 0.3.0's one room: the server sends `area_ids`. */
  area_id?: string | null;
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
  /** @deprecated The own "Home" page of 0.3.0: the server sends none any more. */
  home?: HomePage | null;
}

/** A screen to create: the server gives its `id` and its `rev`. */
export type NewScreen = Omit<Screen, 'id' | 'rev'>;

export interface Settings {
  rev?: number;
  color: string;
  icons: 'zellige' | 'home_assistant';
}

/** What is chosen for the generated « Maison » (and, in `tiles`, nothing any more). */
export interface SharedHome extends HomePage {
  rev?: number;
  /** Its row; `null` or absent: « Tout éteindre ». */
  actions?: RowAction[] | null;
  /** The rooms « Maison » leaves out. */
  hidden_areas?: string[];
  /** @deprecated The pages of the formats of 0.3.0: the server sends none any more. */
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
export const roomsOf = (screen: Pick<Screen, 'area_ids' | 'area_id'>): readonly string[] => {
  if (screen.area_ids) return screen.area_ids;
  return screen.area_id ? [screen.area_id] : NO_ROOM;
};

// The same list for the same screen: what is given it is not drawn again for nothing.
const NO_ROOM: readonly string[] = [];
