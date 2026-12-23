// What the search of an open screen finds (specs/007-search-dashboards-motion, FR-003 to FR-013):
// pure functions over the catalog, no element. Filters add up between fields and widen inside one;
// they live in memory only.
import { nameOf } from '@zellige/shared/draw/shown';
import { DOMAINS, domainOf } from '@zellige/shared/domains';
import type { Hass } from '@zellige/shared/hass';
import type { Screen } from '@zellige/shared/layout';
import { roomsOf } from '@zellige/shared/layout';
import { fold } from '@zellige/shared/search';
import type {
  Catalog,
  CatalogArea,
  CatalogEntity,
  CatalogFloor,
} from '@zellige/shared/websocket/catalog-subscribe';

export const NEW_FOR = 14 * 24 * 60 * 60 * 1000;

export type Place = 'free' | 'here' | 'elsewhere' | 'new';
export type Availability = 'available' | 'unavailable' | 'hidden';

export interface Filters {
  query: string;
  /** The domain picked in the line of types. */
  type: string | null;
  /** `''` is « no room ». */
  rooms: string[];
  places: Place[];
  domains: string[];
  classes: string[];
  devices: string[];
  integrations: string[];
  labels: string[];
  states: Availability[];
}

export type Field = Exclude<keyof Filters, 'query' | 'type'>;

const FIELDS: readonly Field[] = [
  'rooms',
  'places',
  'domains',
  'classes',
  'devices',
  'integrations',
  'labels',
  'states',
];

/** The domains that lead the line of types. */
const FIRST_TYPES = ['light', 'switch', 'cover', 'climate', 'media_player', 'scene'];

export const noFilters = (): Filters => ({
  query: '',
  type: null,
  rooms: [],
  places: [],
  domains: [],
  classes: [],
  devices: [],
  integrations: [],
  labels: [],
  states: [],
});

/** The rooms of the screen that Home Assistant still has, in the order of the screen. */
const screenRooms = (screen: Screen, catalog: Catalog | undefined): string[] => {
  const known = new Set((catalog?.areas ?? []).map((area) => area.id));
  return roomsOf(screen).filter((id) => known.has(id));
};

export const initialFilters = (screen: Screen, catalog: Catalog | undefined): Filters => ({
  ...noFilters(),
  rooms: screenRooms(screen, catalog),
});

export const lacksScreenRooms = (
  filters: Filters,
  screen: Screen,
  catalog: Catalog | undefined,
): boolean => screenRooms(screen, catalog).some((id) => !filters.rooms.includes(id));

export const withScreenRooms = (
  filters: Filters,
  screen: Screen,
  catalog: Catalog | undefined,
): Filters => ({ ...filters, rooms: screenRooms(screen, catalog) });

export function toggle(filters: Filters, field: Field, value: string): Filters {
  const before = filters[field] as string[];
  const after = before.includes(value) ? before.filter((one) => one !== value) : [...before, value];
  return { ...filters, [field]: after };
}

/** « Clear the filter »: everything but what is typed. */
export const clearFilters = (filters: Filters): Filters => ({
  ...noFilters(),
  query: filters.query,
});

export interface Line {
  entityId: string;
  entity: CatalogEntity;
  name: string;
  domain: string;
  /** `''` without a room Home Assistant knows. */
  room: string;
  availability: Availability;
  place: Exclude<Place, 'new'>;
  isNew: boolean;
  /** Where its tile is, when the screen has one. */
  at: { page: number; index: number } | undefined;
  /** Every word typed is looked for in there, without capitals nor accents. */
  text: string;
}

export interface LinesInput {
  hass: Hass | undefined;
  catalog: Catalog | undefined;
  screen: Screen;
  /** The page in front. */
  page: number;
  /** The time « New » counts from. */
  now: number;
  /** « Light », « Cover »: the word of a domain, in the language of the person. */
  domainName: (domain: string) => string;
  /** What may go where the search is used; everything with a tile when absent. */
  allowed?: (entity: CatalogEntity) => boolean;
}

/** One line per entity: built when the house or the screen changes, filtered at every letter. */
export function buildLines(input: LinesInput): Line[] {
  const { hass, catalog, screen, page, now, domainName, allowed } = input;
  if (!catalog) return [];
  const areas = new Map(catalog.areas.map((area) => [area.id, area]));
  const floors = new Map(catalog.floors.map((floor) => [floor.id, floor.name]));
  const labels = new Map(catalog.labels.map((label) => [label.id, label.name]));
  const integrations = new Map(catalog.integrations.map((one) => [one.domain, one.name]));
  const placed = new Map<string, { page: number; index: number }>();
  screen.pages.forEach((one, at) => {
    one.tiles.forEach((tile, index) => {
      // The page in front wins over an earlier one.
      if (tile.entity_id && (at === page || !placed.has(tile.entity_id))) {
        placed.set(tile.entity_id, { page: at, index });
      }
    });
  });

  const lines: Line[] = [];
  for (const entity of catalog.entities) {
    const id = entity.entity_id;
    const domain = domainOf(id);
    if (!(domain in DOMAINS) || (allowed && !allowed(entity))) continue;
    const state = hass?.states?.[id];
    const name = state && hass ? nameOf(hass, state) : entity.name;
    const area = entity.area_id ? areas.get(entity.area_id) : undefined;
    const at = placed.get(id);
    lines.push({
      entityId: id,
      entity,
      name,
      domain,
      room: area?.id ?? '',
      availability:
        entity.why === 'hidden'
          ? 'hidden'
          : !state || state.state === 'unavailable'
            ? 'unavailable'
            : 'available',
      place: !at ? 'free' : at.page === page ? 'here' : 'elsewhere',
      isNew: entity.added !== null && now - Date.parse(entity.added) < NEW_FOR,
      at,
      text: fold(
        [
          name,
          entity.device_name,
          area?.name,
          area?.floor_id ? floors.get(area.floor_id) : undefined,
          domainName(domain),
          entity.platform ? (integrations.get(entity.platform) ?? entity.platform) : undefined,
          ...entity.labels.map((label) => labels.get(label)),
          id,
        ]
          .filter(Boolean)
          .join('\n'),
      ),
    });
  }
  return lines;
}

const valuesOf: Record<Field, (line: Line) => readonly string[]> = {
  rooms: (line) => [line.room],
  places: (line) => (line.isNew ? [line.place, 'new'] : [line.place]),
  domains: (line) => [line.domain],
  classes: (line) => (line.entity.device_class ? [line.entity.device_class] : []),
  devices: (line) => (line.entity.device_id ? [line.entity.device_id] : []),
  integrations: (line) => (line.entity.platform ? [line.entity.platform] : []),
  labels: (line) => line.entity.labels,
  states: (line) => [line.availability],
};

/** Every value a choice of the panel may take, in the order it is listed. */
function choicesOf(field: Field, lines: readonly Line[], catalog: Catalog): string[] {
  if (field === 'rooms') return [...catalog.areas.map((area) => area.id), ''];
  if (field === 'labels') return catalog.labels.map((label) => label.id);
  if (field === 'places') return ['free', 'here', 'elsewhere', 'new'];
  if (field === 'states') return ['available', 'unavailable', 'hidden'];
  return [...new Set(lines.flatMap((line) => valuesOf[field](line)))];
}

/** The filters that still mean something: what was checked and is gone is left aside. */
function effective(filters: Filters, lines: readonly Line[], catalog: Catalog): Filters {
  const result: Filters = { ...filters };
  for (const field of FIELDS) {
    const checked = filters[field] as string[];
    if (checked.length === 0) continue;
    const known = new Set(choicesOf(field, lines, catalog));
    (result[field] as string[]) = checked.filter((value) => known.has(value));
  }
  return result;
}

const wordsOf = (query: string): string[] => fold(query).split(/\s+/).filter(Boolean);

/** Whether a line passes, `without` one filter when its choices are counted. */
function passes(line: Line, filters: Filters, words: string[], without?: Field | 'type'): boolean {
  if (without !== 'type' && filters.type && line.domain !== filters.type) return false;
  // A hidden entity comes only when asked for, whatever else is (FR-009).
  if (
    line.availability === 'hidden' &&
    without !== 'states' &&
    !filters.states.includes('hidden')
  ) {
    return false;
  }
  for (const field of FIELDS) {
    const checked = filters[field] as string[];
    if (field === without || checked.length === 0) continue;
    if (!valuesOf[field](line).some((value) => checked.includes(value))) return false;
  }
  return words.every((word) => line.text.includes(word));
}

export interface Group {
  room: string;
  lines: Line[];
}

export interface Found {
  /** Inside the checked rooms (everywhere when none is), by room. */
  groups: Group[];
  count: number;
  /** « Elsewhere in the house »: only when something is typed. */
  elsewhere: Line[];
  /** « N others in other rooms ». */
  others: number;
  /** « All » (`null`), then the domains that have something. */
  types: Array<{ domain: string | null; count: number }>;
  /** « Search among N entities ». */
  total: number;
}

export interface House {
  catalog: Catalog;
  screen: Screen;
  language: string | undefined;
}

/** What is not on the page in front comes first, then by name (FR-012). */
const byPlaceThenName = (language: string | undefined) => (one: Line, other: Line) =>
  Number(one.place === 'here') - Number(other.place === 'here') ||
  one.name.localeCompare(other.name, language);

/** The rooms of the screen first, then by floor, those with none after, no room last. */
function roomOrder(catalog: Catalog, screen: Screen): string[] {
  const own = screenRooms(screen, catalog);
  const rest = roomSections(catalog)
    .flatMap((section) => section.rooms.map((room) => room.id))
    .filter((id) => !own.includes(id));
  return [...own, ...rest, ''];
}

export function search(lines: readonly Line[], wanted: Filters, house: House): Found {
  const { catalog, screen, language } = house;
  const filters = effective(wanted, lines, catalog);
  const words = wordsOf(filters.query);
  const rooms = filters.rooms;
  const inRooms = (line: Line) => rooms.length === 0 || rooms.includes(line.room);

  const inside: Line[] = [];
  const outside: Line[] = [];
  const perType = new Map<string, number>();
  let total = 0;
  for (const line of lines) {
    if (line.availability !== 'hidden' || filters.states.includes('hidden')) total += 1;
    if (passes(line, filters, words, 'type') && inRooms(line)) {
      perType.set(line.domain, (perType.get(line.domain) ?? 0) + 1);
    }
    if (!passes(line, filters, words, 'rooms')) continue;
    (inRooms(line) ? inside : outside).push(line);
  }

  const sort = byPlaceThenName(language);
  const byRoom = new Map<string, Line[]>();
  for (const line of inside) {
    const group = byRoom.get(line.room);
    if (group) group.push(line);
    else byRoom.set(line.room, [line]);
  }
  const groups = roomOrder(catalog, screen)
    .filter((room) => byRoom.has(room))
    .map((room) => ({ room, lines: byRoom.get(room)!.sort(sort) }));

  const others = [...FIRST_TYPES, ...Object.keys(DOMAINS).filter((d) => !FIRST_TYPES.includes(d))];
  const types = [
    { domain: null as string | null, count: [...perType.values()].reduce((a, b) => a + b, 0) },
    ...others
      .filter((domain) => perType.has(domain))
      .map((domain) => ({ domain: domain as string | null, count: perType.get(domain)! })),
  ];

  return {
    groups,
    count: inside.length,
    elsewhere: words.length > 0 ? outside.sort(sort) : [],
    others: outside.length,
    types,
    total,
  };
}

/** For each choice of a filter, how many lines it would give with the others (FR-007). */
export function choiceCounts(
  lines: readonly Line[],
  wanted: Filters,
  catalog: Catalog,
  field: Field,
): Map<string, number> {
  const filters = effective(wanted, lines, catalog);
  const words = wordsOf(filters.query);
  const counts = new Map(choicesOf(field, lines, catalog).map((value) => [value, 0]));
  for (const line of lines) {
    if (!passes(line, filters, words, field)) continue;
    for (const value of valuesOf[field](line)) {
      const count = counts.get(value);
      if (count !== undefined) counts.set(value, count + 1);
    }
  }
  return counts;
}

export interface RoomSection {
  /** `null`: the rooms without a floor, or all of them in a house without floors. */
  floor: CatalogFloor | null;
  rooms: CatalogArea[];
}

export function roomSections(catalog: Catalog): RoomSection[] {
  const known = new Set(catalog.floors.map((floor) => floor.id));
  const sections: RoomSection[] = catalog.floors.map((floor) => ({
    floor,
    rooms: catalog.areas.filter((area) => area.floor_id === floor.id),
  }));
  sections.push({
    floor: null,
    rooms: catalog.areas.filter((area) => !area.floor_id || !known.has(area.floor_id)),
  });
  return sections.filter((section) => section.rooms.length > 0);
}

export function floorState(
  filters: Filters,
  rooms: ReadonlyArray<{ id: string }>,
): 'all' | 'some' | 'none' {
  const checked = rooms.filter((room) => filters.rooms.includes(room.id)).length;
  if (checked === 0) return 'none';
  return checked === rooms.length ? 'all' : 'some';
}

const withAll = (values: string[], more: string[]) => [
  ...values,
  ...more.filter((value) => !values.includes(value)),
];

export function toggleFloor(filters: Filters, rooms: ReadonlyArray<{ id: string }>): Filters {
  const ids = rooms.map((room) => room.id);
  return {
    ...filters,
    rooms:
      floorState(filters, rooms) === 'all'
        ? filters.rooms.filter((id) => !ids.includes(id))
        : withAll(filters.rooms, ids),
  };
}

export interface Chip {
  field: Field;
  /** A floor whose rooms are all checked. */
  floor?: string;
  values: string[];
}

export function chips(wanted: Filters, catalog: Catalog, lines: readonly Line[]): Chip[] {
  const filters = effective(wanted, lines, catalog);
  const result: Chip[] = [];
  let rooms = filters.rooms;
  for (const { floor, rooms: ofFloor } of roomSections(catalog)) {
    if (!floor || floorState(filters, ofFloor) !== 'all') continue;
    const ids = ofFloor.map((room) => room.id);
    result.push({ field: 'rooms', floor: floor.id, values: ids });
    rooms = rooms.filter((id) => !ids.includes(id));
  }
  for (const field of FIELDS) {
    for (const value of field === 'rooms' ? rooms : (filters[field] as string[])) {
      result.push({ field, values: [value] });
    }
  }
  return result;
}

export const removeChip = (filters: Filters, chip: Chip): Filters => ({
  ...filters,
  [chip.field]: (filters[chip.field] as string[]).filter((value) => !chip.values.includes(value)),
});

/** The number on « Filters »: the filters in use, two rooms counting for one. */
export function activeCount(wanted: Filters, catalog: Catalog, lines: readonly Line[]): number {
  const filters = effective(wanted, lines, catalog);
  return FIELDS.filter((field) => filters[field].length > 0).length;
}

export interface Proposal {
  kind: 'room' | 'floor' | 'domain' | 'integration' | 'label';
  id: string;
  name: string;
}

/** « Filter by … » from two letters on, three at most, what starts with them first (FR-010). */
export function proposals(
  filters: Filters,
  catalog: Catalog,
  lines: readonly Line[],
  domainName: (domain: string) => string,
): Proposal[] {
  const query = fold(filters.query.trim());
  if (query.length < 2) return [];
  const sections = roomSections(catalog);
  const all: Array<Proposal & { taken: boolean }> = [
    ...catalog.areas.map((area) => ({
      kind: 'room' as const,
      id: area.id,
      name: area.name,
      taken: filters.rooms.includes(area.id),
    })),
    ...sections.flatMap(({ floor, rooms }) =>
      floor
        ? [
            {
              kind: 'floor' as const,
              id: floor.id,
              name: floor.name,
              taken: floorState(filters, rooms) === 'all',
            },
          ]
        : [],
    ),
    ...[...new Set(lines.map((line) => line.domain))].map((domain) => ({
      kind: 'domain' as const,
      id: domain,
      name: domainName(domain),
      taken: filters.domains.includes(domain),
    })),
    ...catalog.integrations.map((one) => ({
      kind: 'integration' as const,
      id: one.domain,
      name: one.name,
      taken: filters.integrations.includes(one.domain),
    })),
    ...catalog.labels.map((label) => ({
      kind: 'label' as const,
      id: label.id,
      name: label.name,
      taken: filters.labels.includes(label.id),
    })),
  ];
  const found = all.filter((one) => !one.taken && fold(one.name).includes(query));
  const starts = (one: Proposal) => fold(one.name).startsWith(query);
  return [...found.filter(starts), ...found.filter((one) => !starts(one))]
    .slice(0, 3)
    .map(({ kind, id, name }) => ({ kind, id, name }));
}

const PROPOSED: Record<Exclude<Proposal['kind'], 'floor'>, Field> = {
  room: 'rooms',
  domain: 'domains',
  integration: 'integrations',
  label: 'labels',
};

/** Sets the filter and empties what was typed. */
export function takeProposal(filters: Filters, proposal: Proposal, catalog: Catalog): Filters {
  const next = { ...filters, query: '' };
  if (proposal.kind === 'floor') {
    const ids = catalog.areas.filter((a) => a.floor_id === proposal.id).map((a) => a.id);
    return { ...next, rooms: withAll(next.rooms, ids) };
  }
  const field = PROPOSED[proposal.kind];
  return { ...next, [field]: withAll(next[field] as string[], [proposal.id]) };
}
