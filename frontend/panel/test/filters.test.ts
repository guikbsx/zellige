// What the search of an open screen finds (specs/007-search-dashboards-motion, T005): pure
// functions over an invented house, no element.
import { describe, expect, it } from 'vitest';

import type { HassState } from '@zellige/shared/hass';
import type { Screen } from '@zellige/shared/layout';
import type { Catalog, CatalogEntity } from '@zellige/shared/websocket/catalog-subscribe';

import {
  activeCount,
  buildLines,
  chips,
  choiceCounts,
  clearFilters,
  type Filters,
  floorState,
  initialFilters,
  lacksScreenRooms,
  type Line,
  noFilters,
  proposals,
  removeChip,
  roomSections,
  search,
  takeProposal,
  toggle,
  toggleFloor,
  withScreenRooms,
} from '../src/search/filters';

const NOW = Date.parse('2026-12-23T12:00:00Z');
const daysAgo = (days: number) => new Date(NOW - days * 24 * 60 * 60 * 1000).toISOString();

const entity = (
  id: string,
  name: string,
  area: string | null,
  extra: Partial<CatalogEntity> = {},
): CatalogEntity => ({
  entity_id: id,
  name,
  area_id: area,
  device_id: null,
  device_name: null,
  level: 1,
  why: null,
  added: daysAgo(90),
  platform: null,
  device_class: null,
  labels: [],
  ...extra,
});

const CATALOG: Catalog = {
  areas: [
    { id: 'chambre', name: 'Chambre', floor_id: 'haut' },
    { id: 'cuisine', name: 'Cuisine', floor_id: 'bas' },
    { id: 'jardin', name: 'Jardin', floor_id: null },
    { id: 'salon', name: 'Salon', floor_id: 'bas' },
  ],
  floors: [
    { id: 'bas', name: 'Rez-de-chaussée' },
    { id: 'haut', name: 'Étage' },
  ],
  labels: [
    { id: 'ambiance', name: 'Ambiance', color: 'amber' },
    { id: 'eco', name: 'Éco', color: null },
  ],
  integrations: [
    { domain: 'hue', name: 'Philips Hue' },
    { domain: 'shelly', name: 'Shelly' },
  ],
  entities: [
    entity('light.plafond', 'Plafonnier', 'salon', {
      platform: 'hue',
      device_id: 'pont',
      device_name: 'Pont Hue',
      labels: ['ambiance'],
    }),
    entity('light.lampadaire', 'Lampadaire', 'salon', { platform: 'hue', added: daysAgo(3) }),
    entity('switch.tele', 'Prise télé', 'salon', {
      platform: 'shelly',
      device_class: 'outlet',
      labels: ['eco'],
    }),
    entity('scene.cinema', 'Cinéma', 'salon'),
    entity('switch.secret', 'Prise cachée', 'salon', { why: 'hidden', level: 2 }),
    entity('switch.bouilloire', 'Bouilloire', 'cuisine', {
      platform: 'shelly',
      device_class: 'outlet',
      labels: ['ambiance'],
    }),
    entity('cover.chambre', 'Volet', 'chambre', { device_class: 'shutter' }),
    entity('light.jardin', 'Guirlande', 'jardin', { labels: ['ambiance'] }),
    entity('switch.ailleurs', 'Prise volante', null),
    entity('light.disparu', 'Lampe perdue', 'cave'),
    // No tile: never a line.
    entity('update.pont', 'Mise à jour', 'salon'),
  ],
  sensors: [],
};

const tile = (entityId: string) => ({
  col: 0,
  row: 0,
  size: 'small' as const,
  kind: 'entity' as const,
  entity_id: entityId,
});

const screenOf = (rooms: string[], ...pages: string[][]): Screen => ({
  id: 'salon',
  rev: 1,
  name: 'Salon',
  area_ids: rooms,
  mode: 'light',
  sleep_after: 60,
  remind_lights: true,
  header: { temperature: null, humidity: null, third: null },
  pages: (pages.length ? pages : [[]]).map((ids) => ({ tiles: ids.map(tile) })),
});

const SCREEN = screenOf(['salon'], ['light.plafond'], ['switch.tele']);

const DOMAIN_NAMES: Record<string, string> = {
  light: 'Lumière',
  switch: 'Interrupteur',
  cover: 'Volet',
  scene: 'Scène',
};

// Each state says the name Home Assistant gives the entity.
const named = (states: Record<string, HassState>): Record<string, HassState> =>
  Object.fromEntries(
    Object.entries(states).map(([id, one]) => {
      const name = CATALOG.entities.find((e) => e.entity_id === id)!.name;
      return [id, { ...one, attributes: { friendly_name: name } }];
    }),
  );

const lines = (screen: Screen = SCREEN, extra: Partial<Parameters<typeof buildLines>[0]> = {}) =>
  buildLines({
    hass: {
      language: 'fr',
      states: named({
        'light.plafond': { entity_id: 'light.plafond', state: 'on', attributes: {} },
        'light.lampadaire': {
          entity_id: 'light.lampadaire',
          state: 'unavailable',
          attributes: {},
        },
        'switch.tele': { entity_id: 'switch.tele', state: 'off', attributes: {} },
        'scene.cinema': { entity_id: 'scene.cinema', state: 'unknown', attributes: {} },
        'switch.secret': { entity_id: 'switch.secret', state: 'off', attributes: {} },
        'switch.bouilloire': { entity_id: 'switch.bouilloire', state: 'off', attributes: {} },
        'cover.chambre': { entity_id: 'cover.chambre', state: 'closed', attributes: {} },
        'light.jardin': { entity_id: 'light.jardin', state: 'off', attributes: {} },
        'switch.ailleurs': { entity_id: 'switch.ailleurs', state: 'off', attributes: {} },
        'light.disparu': { entity_id: 'light.disparu', state: 'off', attributes: {} },
      }),
    },
    catalog: CATALOG,
    screen,
    page: 0,
    now: NOW,
    domainName: (domain) => DOMAIN_NAMES[domain] ?? domain,
    ...extra,
  });

const filters = (patch: Partial<Filters> = {}): Filters => ({ ...noFilters(), ...patch });
const ids = (found: readonly Line[]) => found.map((line) => line.entityId);
const run = (patch: Partial<Filters> = {}, all = lines(), screen = SCREEN) =>
  search(all, filters(patch), { catalog: CATALOG, screen, language: 'fr' });
const inScope = (patch: Partial<Filters> = {}) => ids(run(patch).groups.flatMap((g) => g.lines));

describe('the lines of the search', () => {
  it('has a line for every entity that has a tile, and says where it stands', () => {
    const byId = new Map(lines().map((line) => [line.entityId, line]));

    expect(byId.has('update.pont')).toBe(false);
    expect(byId.get('light.plafond')).toMatchObject({
      domain: 'light',
      room: 'salon',
      place: 'here',
      at: { page: 0, index: 0 },
      availability: 'available',
      isNew: false,
    });
    expect(byId.get('switch.tele')).toMatchObject({
      place: 'elsewhere',
      at: { page: 1, index: 0 },
    });
    expect(byId.get('light.lampadaire')).toMatchObject({
      place: 'free',
      availability: 'unavailable',
      isNew: true,
    });
    expect(byId.get('switch.secret')!.availability).toBe('hidden');
    // A room that is gone is no room.
    expect(byId.get('light.disparu')!.room).toBe('');
  });

  it('keeps only what may go in, when told', () => {
    const only = lines(SCREEN, { allowed: (one) => one.entity_id.startsWith('scene.') });

    expect(ids(only)).toEqual(['scene.cinema']);
  });
});

describe('the rooms of the screen', () => {
  it('are checked at the start, those that are gone left out', () => {
    expect(initialFilters(screenOf(['salon', 'cave']), CATALOG).rooms).toEqual(['salon']);
    expect(initialFilters(screenOf([]), CATALOG)).toEqual(noFilters());
  });

  it('can be put back when they are no longer all checked', () => {
    const screen = screenOf(['salon', 'cuisine']);
    const start = initialFilters(screen, CATALOG);
    const some = toggle(start, 'rooms', 'cuisine');

    expect(lacksScreenRooms(start, screen, CATALOG)).toBe(false);
    expect(lacksScreenRooms(some, screen, CATALOG)).toBe(true);
    expect(withScreenRooms(some, screen, CATALOG).rooms).toEqual(['salon', 'cuisine']);
  });

  it('come first in the groups, the others after by floor, no room at the end', () => {
    const screen = screenOf(['cuisine']);
    const groups = search(lines(screen), filters(), {
      catalog: CATALOG,
      screen,
      language: 'fr',
    }).groups;

    expect(groups.map((g) => g.room)).toEqual(['cuisine', 'salon', 'chambre', 'jardin', '']);
  });

  it('puts what is on the page in front after the rest', () => {
    const [salon] = run({ rooms: ['salon'] }).groups;

    expect(ids(salon!.lines)).toEqual([
      'scene.cinema',
      'light.lampadaire',
      'switch.tele',
      'light.plafond',
    ]);
  });

  it('counts the rest of the house when nothing is typed, and lists none of it', () => {
    const found = run({ rooms: ['salon'] });

    expect(found.count).toBe(4);
    expect(found.others).toBe(5);
    expect(found.elsewhere).toEqual([]);
    expect(found.total).toBe(9);
  });

  it('searches the rest of the house too', () => {
    const found = run({ rooms: ['salon'], query: 'bouilloire' });

    expect(found.count).toBe(0);
    expect(ids(found.elsewhere)).toEqual(['switch.bouilloire']);
  });
});

describe('what is typed', () => {
  it('ignores capitals and accents, each word found somewhere', () => {
    expect(inScope({ query: 'PRISE tele' })).toEqual(['switch.tele']);
    // Device, room, floor, domain, integration, label, identifier.
    expect(inScope({ query: 'pont hue' })).toEqual(['light.plafond']);
    expect(inScope({ query: 'bouil cuisine' })).toEqual(['switch.bouilloire']);
    expect(inScope({ query: 'volet etage' })).toEqual(['cover.chambre']);
    expect(inScope({ query: 'lumiere jardin' })).toEqual(['light.jardin']);
    expect(inScope({ query: 'shelly eco' })).toEqual(['switch.tele']);
    expect(inScope({ query: 'light.lampadaire' })).toEqual(['light.lampadaire']);
    expect(inScope({ query: 'nulle part' })).toEqual([]);
  });
});

describe('the filters', () => {
  it('add up between two of them, and widen inside one', () => {
    expect(inScope({ rooms: ['salon'], labels: ['ambiance'] })).toEqual(['light.plafond']);
    expect(inScope({ rooms: ['salon', 'cuisine'], labels: ['ambiance'] }).sort()).toEqual([
      'light.plafond',
      'switch.bouilloire',
    ]);
    expect(inScope({ domains: ['cover', 'scene'] }).sort()).toEqual([
      'cover.chambre',
      'scene.cinema',
    ]);
    expect(inScope({ classes: ['outlet'], integrations: ['shelly'] }).sort()).toEqual([
      'switch.bouilloire',
      'switch.tele',
    ]);
    expect(inScope({ devices: ['pont'] })).toEqual(['light.plafond']);
  });

  it('finds the devices with no room', () => {
    expect(inScope({ rooms: [''] }).sort()).toEqual(['light.disparu', 'switch.ailleurs']);
  });

  it('sorts by where a device stands in Zellige', () => {
    expect(inScope({ places: ['here'] })).toEqual(['light.plafond']);
    expect(inScope({ places: ['elsewhere'] })).toEqual(['switch.tele']);
    expect(inScope({ places: ['new'] })).toEqual(['light.lampadaire']);
    expect(inScope({ places: ['free'], rooms: ['salon'] })).toEqual([
      'scene.cinema',
      'light.lampadaire',
    ]);
  });

  it('shows a hidden entity only when asked', () => {
    expect(inScope({ query: 'cachee' })).toEqual([]);
    expect(run({ query: 'cachee' }).elsewhere).toEqual([]);
    expect(inScope({ states: ['hidden'] })).toEqual(['switch.secret']);
    expect(inScope({ states: ['unavailable'] })).toEqual(['light.lampadaire']);
    expect(inScope({ states: ['unavailable', 'hidden'] }).sort()).toEqual([
      'light.lampadaire',
      'switch.secret',
    ]);
    expect(run({ states: ['hidden'] }).total).toBe(10);
  });

  it('ignores what is checked and is gone', () => {
    expect(inScope({ rooms: ['cave'], labels: ['disparue'] })).toHaveLength(9);
    expect(activeCount(filters({ rooms: ['cave'], devices: ['rien'] }), CATALOG, lines())).toBe(0);
  });
});

describe('the line of types', () => {
  it('counts « all » first, then the usual domains, then the others', () => {
    const found = run({ rooms: ['salon'], type: 'light' });

    expect(found.types).toEqual([
      { domain: null, count: 4 },
      { domain: 'light', count: 2 },
      { domain: 'switch', count: 1 },
      { domain: 'scene', count: 1 },
    ]);
    expect(ids(found.groups.flatMap((g) => g.lines))).toEqual([
      'light.lampadaire',
      'light.plafond',
    ]);
  });
});

describe('the numbers of the choices', () => {
  it('are those each choice would give with the other filters', () => {
    const on = filters({ rooms: ['salon'], labels: ['ambiance'] });

    const rooms = choiceCounts(lines(), on, CATALOG, 'rooms');
    expect(rooms.get('salon')).toBe(1);
    expect(rooms.get('cuisine')).toBe(1);
    expect(rooms.get('chambre')).toBe(0);
    expect(rooms.get('')).toBe(0);
    const labels = choiceCounts(lines(), on, CATALOG, 'labels');
    expect(labels.get('ambiance')).toBe(1);
    expect(labels.get('eco')).toBe(1);
    const states = choiceCounts(lines(), filters({ rooms: ['salon'] }), CATALOG, 'states');
    expect([...states]).toEqual([
      ['available', 3],
      ['unavailable', 1],
      ['hidden', 1],
    ]);
    const places = choiceCounts(lines(), filters({ rooms: ['salon'] }), CATALOG, 'places');
    expect([...places]).toEqual([
      ['free', 2],
      ['here', 1],
      ['elsewhere', 1],
      ['new', 1],
    ]);
  });
});

describe('the rooms in the panel', () => {
  it('are by floor, those with none after', () => {
    expect(
      roomSections(CATALOG).map((s) => [s.floor?.id ?? null, s.rooms.map((r) => r.id)]),
    ).toEqual([
      ['bas', ['cuisine', 'salon']],
      ['haut', ['chambre']],
      [null, ['jardin']],
    ]);
  });

  it('are one flat list in a house without floors', () => {
    const flat = {
      ...CATALOG,
      floors: [],
      areas: CATALOG.areas.map((a) => ({ ...a, floor_id: null })),
    };

    expect(roomSections(flat)).toEqual([{ floor: null, rooms: flat.areas }]);
  });

  it('check a floor whole, in three states', () => {
    const rooms = roomSections(CATALOG)[0]!.rooms;
    const one = filters({ rooms: ['salon'] });

    expect(floorState(filters(), rooms)).toBe('none');
    expect(floorState(one, rooms)).toBe('some');
    const all = toggleFloor(one, rooms);
    expect(floorState(all, rooms)).toBe('all');
    expect(toggleFloor(all, rooms).rooms).toEqual([]);
  });
});

describe('the chips', () => {
  it('say each filter, a floor checked whole in one', () => {
    const on = filters({
      rooms: ['cuisine', 'salon', 'chambre', ''],
      labels: ['eco'],
      states: ['hidden'],
    });

    expect(chips(on, CATALOG, lines())).toEqual([
      { field: 'rooms', floor: 'bas', values: ['cuisine', 'salon'] },
      { field: 'rooms', floor: 'haut', values: ['chambre'] },
      { field: 'rooms', values: [''] },
      { field: 'labels', values: ['eco'] },
      { field: 'states', values: ['hidden'] },
    ]);
    expect(activeCount(on, CATALOG, lines())).toBe(3);
  });

  it('are taken off one by one, or all with what is typed kept', () => {
    const on = filters({ query: 'a', type: 'light', rooms: ['salon', 'chambre'], labels: ['eco'] });

    expect(removeChip(on, { field: 'rooms', values: ['salon'] }).rooms).toEqual(['chambre']);
    expect(clearFilters(on)).toEqual(filters({ query: 'a' }));
  });
});

describe('« Filter by … »', () => {
  const offer = (query: string, on: Partial<Filters> = {}) =>
    proposals(filters({ ...on, query }), CATALOG, lines(), (d) => DOMAIN_NAMES[d] ?? d);

  it('waits for two letters', () => {
    expect(offer('c')).toEqual([]);
  });

  it('offers rooms, floors, domains, integrations and labels, three at most', () => {
    expect(offer('cui')).toEqual([{ kind: 'room', id: 'cuisine', name: 'Cuisine' }]);
    expect(offer('rez')).toEqual([{ kind: 'floor', id: 'bas', name: 'Rez-de-chaussée' }]);
    expect(offer('lumi')).toEqual([{ kind: 'domain', id: 'light', name: 'Lumière' }]);
    expect(offer('shel')).toEqual([{ kind: 'integration', id: 'shelly', name: 'Shelly' }]);
    expect(offer('eco')).toEqual([{ kind: 'label', id: 'eco', name: 'Éco' }]);
    expect(offer('am').map((one) => one.name)).toEqual(['Ambiance', 'Chambre']);
    expect(offer('e ')).toEqual([]);
    expect(offer('er')).toHaveLength(2);
  });

  it('offers nothing that is checked already', () => {
    expect(offer('cui', { rooms: ['cuisine'] })).toEqual([]);
  });

  it('sets the filter and empties what was typed', () => {
    const on = filters({ query: 'rez', rooms: ['chambre'] });

    expect(takeProposal(on, { kind: 'floor', id: 'bas', name: '' }, CATALOG)).toEqual(
      filters({ rooms: ['chambre', 'cuisine', 'salon'] }),
    );
    expect(takeProposal(on, { kind: 'label', id: 'eco', name: '' }, CATALOG)).toEqual(
      filters({ rooms: ['chambre'], labels: ['eco'] }),
    );
  });
});

describe('a large house', () => {
  it('is filtered without waiting', () => {
    const many = Array.from({ length: 300 }, (_, at) =>
      entity(`light.l${at}`, `Lampe ${at}`, at % 2 ? 'salon' : 'cuisine'),
    );
    const all = lines(SCREEN, { catalog: { ...CATALOG, entities: many } });
    const from = performance.now();
    for (const query of ['l', 'la', 'lam', 'lamp', 'lampe', 'lampe 2']) {
      run({ query, rooms: ['salon'] }, all);
    }

    expect(performance.now() - from).toBeLessThan(200);
  });
});
