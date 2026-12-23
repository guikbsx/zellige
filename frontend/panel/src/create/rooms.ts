// What the window « New screen » reads of the catalog: the rooms, the devices a screen of each
// would place, and the words that say it (FR-013, FR-015; specs/006-home-screens, FR-012).
import { DOMAINS, domainOf } from '@zellige/shared/domains';
import type { Layout } from '@zellige/shared/layout';
import { roomsOf } from '@zellige/shared/layout';
import type { Say, ValuedKey } from '@zellige/shared/strings';
import type { Catalog, CatalogEntity } from '@zellige/shared/websocket/catalog-subscribe';

export interface Room {
  id: string;
  name: string;
  /** What the proposal counts as devices: the main entity of each, no scene, no action. */
  devices: number;
  /** A screen has it already: it stays offered. */
  taken: boolean;
}

const isDevice = (entity: CatalogEntity) =>
  entity.level === 1 && DOMAINS[domainOf(entity.entity_id)]?.find === 'device';

export function roomChoices(catalog: Catalog, layout: Layout): Room[] {
  const withScreen = new Set(layout.screens.flatMap((screen) => roomsOf(screen)));
  return catalog.areas.map((area) => ({
    id: area.id,
    name: area.name,
    devices: catalog.entities.filter((entity) => entity.area_id === area.id && isDevice(entity))
      .length,
    taken: withScreen.has(area.id),
  }));
}

// One noun by domain, in the order a sentence says them. Written out in full so that the test
// of the texts sees each key.
const NOUNS: Record<string, readonly [ValuedKey, ValuedKey]> = {
  light: ['editor_create_noun_light_one', 'editor_create_noun_light_many'],
  switch: ['editor_create_noun_switch_one', 'editor_create_noun_switch_many'],
  cover: ['editor_create_noun_cover_one', 'editor_create_noun_cover_many'],
  climate: ['editor_create_noun_climate_one', 'editor_create_noun_climate_many'],
  media_player: ['editor_create_noun_media_player_one', 'editor_create_noun_media_player_many'],
  fan: ['editor_create_noun_fan_one', 'editor_create_noun_fan_many'],
  humidifier: ['editor_create_noun_humidifier_one', 'editor_create_noun_humidifier_many'],
  water_heater: ['editor_create_noun_water_heater_one', 'editor_create_noun_water_heater_many'],
  valve: ['editor_create_noun_valve_one', 'editor_create_noun_valve_many'],
  lock: ['editor_create_noun_lock_one', 'editor_create_noun_lock_many'],
  vacuum: ['editor_create_noun_vacuum_one', 'editor_create_noun_vacuum_many'],
  lawn_mower: ['editor_create_noun_lawn_mower_one', 'editor_create_noun_lawn_mower_many'],
  scene: ['editor_create_noun_scene_one', 'editor_create_noun_scene_many'],
  script: ['editor_create_noun_script_one', 'editor_create_noun_script_many'],
};

/** What a screen of these rooms would hold, as the proposal will place it, by domain. */
export function placedIn(catalog: Catalog, areas: readonly string[]): Array<[string, number]> {
  const placed = catalog.entities.filter(
    (entity) =>
      entity.area_id !== null &&
      areas.includes(entity.area_id) &&
      entity.level === 1 &&
      DOMAINS[domainOf(entity.entity_id)]?.find !== 'hand' &&
      domainOf(entity.entity_id) in NOUNS,
  );
  return Object.keys(NOUNS)
    .map((domain): [string, number] => [
      domain,
      placed.filter((entity) => domainOf(entity.entity_id) === domain).length,
    ])
    .filter(([, count]) => count > 0);
}

/** « 2 lights, 1 plug ». */
export const placedWords = (say: Say, placed: Array<[string, number]>): string[] =>
  placed.map(([domain, count]) => {
    const [one, many] = NOUNS[domain]!;
    return say(count === 1 ? one : many, { count });
  });
