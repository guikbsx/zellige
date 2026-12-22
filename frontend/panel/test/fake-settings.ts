// What the tests of the settings of a screen need on top of the fake of the creation: a house
// with two screens that lead to each other, the sensors the header may show, and the answer of
// `zellige/screens/delete` as the integration gives it (the screen goes, and so do the tiles
// that lead to it, in the same write).
import type { Layout, Screen, Tile } from '@zellige/shared/layout';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

import { FakeCreating, HOUSE, salonProposal } from './fake-create';
import { layoutOf, STATES } from './fake-zellige';

const entity = (id: string, col: number, row: number, size: Tile['size'], extra = {}): Tile => ({
  col,
  row,
  size,
  kind: 'entity',
  entity_id: id,
  ...extra,
});

/** The living room: two pages, a name chosen on one tile, an icon on another. */
export const SALON: Screen = {
  id: 'salon',
  rev: 4,
  name: 'Salon',
  area_id: 'salon',
  mode: 'auto',
  sleep_after: 60,
  remind_lights: true,
  header: { temperature: 'sensor.salon_temperature', humidity: null, third: null },
  pages: [
    {
      tiles: [
        entity('light.ceiling', 0, 0, 'large', { name: 'Ceiling' }),
        entity('switch.plug', 2, 0, 'medium', { icon: 'plug' }),
        entity('cover.shutter', 2, 1, 'small'),
      ],
    },
    { tiles: [entity('climate.heater', 0, 0, 'medium'), entity('light.garden', 2, 0, 'small')] },
  ],
  home: null,
};

/** The kitchen leads to the living room on its first page. */
export const KITCHEN: Screen = {
  id: 'cuisine',
  rev: 2,
  name: 'Cuisine',
  area_id: 'cuisine',
  mode: 'light',
  sleep_after: null,
  remind_lights: false,
  header: { temperature: null, humidity: null, third: null },
  pages: [
    {
      tiles: [
        entity('light.kitchen', 0, 0, 'small'),
        { col: 1, row: 0, size: 'small', kind: 'screen', screen_id: 'salon' },
      ],
    },
  ],
  home: null,
};

/** A screen that has no room, with a page of its own for « Home ». */
export const GARAGE: Screen = {
  id: 'garage',
  rev: 1,
  name: 'Garage',
  area_id: null,
  mode: 'dark',
  sleep_after: 90,
  remind_lights: true,
  header: { temperature: null, humidity: null, third: null },
  pages: [{ tiles: [entity('light.garage', 0, 0, 'small')] }],
  home: {
    weather: null,
    tiles: [{ col: 0, row: 0, size: 'small', kind: 'screen', screen_id: 'salon' }],
  },
};

/** The sensors of the house: two in the living room, two elsewhere, one of each other kind. */
export const SENSORS: Catalog['sensors'] = [
  {
    entity_id: 'sensor.salon_temperature',
    name: 'Salon temperature',
    area_id: 'salon',
    slot: 'temperature',
  },
  {
    entity_id: 'sensor.bureau_temperature',
    name: 'Bureau temperature',
    area_id: 'bureau',
    slot: 'temperature',
  },
  {
    entity_id: 'sensor.cuisine_temperature',
    name: 'Cuisine temperature',
    area_id: 'cuisine',
    slot: 'temperature',
  },
  {
    entity_id: 'sensor.salon_humidity',
    name: 'Salon humidity',
    area_id: 'salon',
    slot: 'humidity',
  },
  { entity_id: 'sensor.cave_humidity', name: 'Cave humidity', area_id: 'cave', slot: 'humidity' },
  { entity_id: 'sensor.salon_co2', name: 'Salon CO2', area_id: 'salon', slot: 'third' },
  { entity_id: 'sensor.salon_power', name: 'Salon power', area_id: 'salon', slot: 'third' },
  {
    entity_id: 'sensor.cave_light_level',
    name: 'Cave light level',
    area_id: 'cave',
    slot: 'third',
  },
];

export const STATES_OF_SETTINGS = {
  ...STATES,
  'light.ceiling': {
    entity_id: 'light.ceiling',
    state: 'on',
    attributes: { friendly_name: 'Ceiling light' },
  },
  'sensor.salon_temperature': {
    entity_id: 'sensor.salon_temperature',
    state: '21',
    attributes: { friendly_name: 'Salon temperature' },
  },
};

export const catalogOf = (): Catalog => ({ ...HOUSE, sensors: SENSORS });

export const layoutOfHouse = (): Layout => layoutOf(SALON, KITCHEN, GARAGE);

const forget = (tiles: Tile[], id: string) =>
  tiles.filter((tile) => !(tile.kind === 'screen' && tile.screen_id === id));

/** A server that creates, proposes and deletes. */
export class FakeSettings extends FakeCreating {
  /** When set, the next `screens/delete` fails with this code. */
  refuseDelete: string | undefined;

  constructor(layout: Layout = layoutOfHouse()) {
    super(layout);
    this.catalog = catalogOf();
    this.proposals.set('salon', salonProposal());
    const others = this.callWS.getMockImplementation()!;
    this.callWS.mockImplementation((async (message: Record<string, unknown>) => {
      if (message.type === 'zellige/screens/delete') return this.remove(message);
      return others(message);
    }) as typeof others);
  }

  private remove(message: Record<string, unknown>) {
    this.writes.push(message);
    if (this.refuseDelete) throw { code: this.refuseDelete };
    const id = message.screen_id as string;
    const gone = this.layout.screens.find((screen) => screen.id === id);
    if (!gone) throw { code: 'not_found' };
    if (gone.rev !== message.base_rev) throw { code: 'conflict' };
    this.setLayout({
      ...this.layout,
      home: { ...this.layout.home, tiles: forget(this.layout.home.tiles, id) },
      screens: this.layout.screens
        .filter((screen) => screen.id !== id)
        .map((screen) => ({
          ...screen,
          pages: screen.pages.map((page) => ({ tiles: forget(page.tiles, id) })),
          home: screen.home ? { ...screen.home, tiles: forget(screen.home.tiles, id) } : null,
        })),
    });
    return null;
  }
}
