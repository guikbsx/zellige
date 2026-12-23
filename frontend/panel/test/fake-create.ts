// What the tests of the creation need on top of `FakeZellige`: a house (the rooms and the
// devices the catalog sends), the proposals the server would make for it, and the answers
// of `zellige/proposal/get` and `zellige/screens/create` as the integration gives them.
import type { Layout, NewScreen, Screen, Tile } from '@zellige/shared/layout';
import type { Catalog, CatalogEntity } from '@zellige/shared/websocket/catalog-subscribe';
import type { Proposal, Reason } from '@zellige/shared/websocket/proposal-get';

import { FakeZellige, layoutOf } from './fake-zellige';

export const entityOf = (
  id: string,
  area: string | null,
  extra: Partial<CatalogEntity> = {},
): CatalogEntity => ({
  entity_id: id,
  name: id.split('.')[1]!.replace(/_/g, ' '),
  area_id: area,
  device_id: null,
  device_name: null,
  level: 1,
  why: null,
  added: null,
  platform: null,
  device_class: null,
  labels: [],
  ...extra,
});

/** Five rooms: one with a screen, one without any device, three to start from. */
export const HOUSE: Catalog = {
  areas: [
    { id: 'bureau', name: 'Bureau', floor_id: null },
    { id: 'cave', name: 'Cave', floor_id: null },
    { id: 'cuisine', name: 'Cuisine', floor_id: null },
    { id: 'entree', name: 'Entrée', floor_id: null },
    { id: 'salon', name: 'Salon', floor_id: null },
  ],
  entities: [
    entityOf('light.desk', 'bureau', { name: 'Desk lamp' }),
    entityOf('switch.printer', 'bureau', { name: 'Printer' }),
    entityOf('climate.office', 'bureau', { name: 'Office heating' }),
    entityOf('cover.office_shutter', 'bureau', { name: 'Office shutter' }),
    // A scene without device is no device: the room stays « 0 devices ».
    entityOf('scene.night', 'cave', { name: 'Night' }),
    entityOf('switch.cave_dehumidifier', 'cave', { name: 'Dehumidifier', why: 'hidden', level: 2 }),
    entityOf('light.kitchen', 'cuisine', { name: 'Kitchen light' }),
    entityOf('switch.kettle', 'cuisine', { name: 'Kettle' }),
    entityOf('light.hall', 'entree', { name: 'Hall light' }),
    entityOf('lock.front_door', 'entree', { name: 'Front door' }),
    entityOf('light.ceiling', 'salon', { name: 'Ceiling light' }),
    entityOf('light.corner', 'salon', { name: 'Corner lamp' }),
    entityOf('switch.plug', 'salon', { name: 'TV plug' }),
    entityOf('climate.heater', 'salon', { name: 'Heater' }),
    entityOf('scene.evening', 'salon', { name: 'Evening' }),
    entityOf('script.tidy', 'salon', { name: 'Tidy up' }),
    // Level 2: found by hand, never generated, never counted.
    entityOf('switch.salon_hidden', 'salon', { name: 'Hidden plug', why: 'hidden', level: 2 }),
    entityOf('switch.garden', null, { name: 'Garden plug' }),
  ],
  sensors: [],
  floors: [],
  labels: [],
  integrations: [],
};

/** The screen of the kitchen: the only room that has one. */
export const KITCHEN_SCREEN: Screen = {
  id: 'cuisine',
  rev: 1,
  name: 'Cuisine',
  area_ids: ['cuisine'],
  mode: 'light',
  sleep_after: 60,
  remind_lights: true,
  header: { temperature: null, humidity: null, third: null },
  pages: [{ tiles: [] }],
};

const tile = (col: number, row: number, size: Tile['size'], entityId: string): Tile => ({
  col,
  row,
  size,
  kind: 'entity',
  entity_id: entityId,
});

/**
 * The proposal for the living room: two pages, the first one full and the second with five
 * free places; fourteen tiles with one reason each, the seven codes of the server among them.
 */
export function salonProposal(extra: Partial<Proposal> = {}): Proposal {
  const first: Tile[] = [
    tile(0, 0, 'large', 'light.ceiling'),
    tile(2, 0, 'medium', 'cover.shutter'),
    tile(2, 1, 'small', 'switch.plug'),
    tile(3, 1, 'small', 'media_player.tv'),
    tile(0, 2, 'small', 'light.corner'),
    tile(1, 2, 'small', 'light.shelf'),
    tile(2, 2, 'small', 'switch.lamp'),
    tile(3, 2, 'small', 'switch.fan'),
  ];
  const second: Tile[] = [
    tile(0, 0, 'medium', 'climate.heater'),
    tile(2, 0, 'small', 'lock.patio'),
    tile(3, 0, 'small', 'light.garland'),
    tile(0, 1, 'small', 'scene.evening'),
    tile(1, 1, 'small', 'switch.speaker'),
  ];
  const reasons: Reason[] = [
    { ref: 'light.ceiling', code: 'adjusted_often', count: 41 },
    { ref: 'cover.shutter', code: 'large_limit', count: 23 },
    { ref: 'switch.plug', code: 'toggle_only', count: 12 },
    { ref: 'media_player.tv', code: 'state_glance', count: 2 },
    { ref: 'light.corner', code: 'domain_shape', count: null },
    { ref: 'light.shelf', code: 'domain_shape', count: null },
    { ref: 'switch.lamp', code: 'toggle_only', count: 3 },
    { ref: 'switch.fan', code: 'toggle_only', count: 0 },
    { ref: 'climate.heater', code: 'state_glance', count: 1 },
    { ref: 'lock.patio', code: 'domain_shape', count: null },
    { ref: 'light.garland', code: 'domain_shape', count: null },
    { ref: 'scene.evening', code: 'scene', count: null },
    { ref: 'switch.speaker', code: 'domain_shape', count: null },
  ];
  return {
    screen: {
      name: 'Salon',
      area_ids: ['salon'],
      mode: 'auto',
      sleep_after: 60,
      remind_lights: true,
      header: { temperature: 'sensor.salon_temperature', humidity: null, third: null },
      pages: [{ tiles: first }, { tiles: second }],
    },
    unplaced: [],
    reasons,
    history: 'complete',
    summary: { devices: 12, pages: 2, by_domain: { light: 4, switch: 4 } },
    ...extra,
  };
}

/** The ids the server draws from a name, as `edit.make_id` does for the plain cases. */
const idOf = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

/** A server that knows the house, makes proposals on demand and creates screens. */
export class FakeCreating extends FakeZellige {
  /** What `proposal/get` answers by room: a proposal, or the code of an error. */
  proposals = new Map<string, Proposal | { code: string }>([['salon', salonProposal()]]);

  /** When set, `proposal/get` waits for it: the test decides when the answer comes. */
  hold: Promise<void> | undefined;

  /** When set, the next `screens/create` fails with this code. */
  refuseCreate: string | undefined;

  constructor(layout: Layout = layoutOf(KITCHEN_SCREEN)) {
    super(layout);
    this.catalog = HOUSE;
    const others = this.callWS.getMockImplementation()!;
    // The mock is typed by the one answer the common fake gives; these two give their own.
    this.callWS.mockImplementation((async (message: Record<string, unknown>) => {
      if (message.type === 'zellige/proposal/get') return this.propose(message);
      if (message.type === 'zellige/screens/create') return this.create(message);
      return others(message);
    }) as typeof others);
  }

  /** What was asked of `proposal/get` and `screens/create`, in order. */
  get commands(): string[] {
    return this.writes.map((write) => write.type as string);
  }

  private async propose(message: Record<string, unknown>) {
    this.writes.push(message);
    await this.hold;
    const answer = this.proposals.get((message.area_ids as string[])[0]!);
    if (!answer) throw { code: 'not_found' };
    if ('code' in answer) throw answer;
    return answer;
  }

  private create(message: Record<string, unknown>) {
    this.writes.push(message);
    if (this.refuseCreate) throw { code: this.refuseCreate };
    const screen = message.screen as NewScreen;
    if (this.layout.screens.some((other) => other.name === screen.name)) {
      throw { code: 'name_taken' };
    }
    const id = idOf(screen.name);
    // The integration tells those who follow the layout first, then answers.
    this.setLayout({
      ...this.layout,
      screens: [...this.layout.screens, { ...screen, id, rev: 1 }],
    });
    return { id, rev: 1 };
  }
}
