// What the window « New screen » reads of the catalog: the rooms that have no screen yet, the
// devices a screen of each would place, and the words that say it (FR-013, FR-015).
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
}

export interface RoomChoices {
  /** The rooms that have no screen: the ones to start from. */
  free: Room[];
  /** The rooms that have their own screen already. */
  taken: Room[];
}

const isDevice = (entity: CatalogEntity) =>
  entity.level === 1 && DOMAINS[domainOf(entity.entity_id)]?.find === 'device';

export function roomChoices(catalog: Catalog, layout: Layout): RoomChoices {
  const withScreen = new Set(layout.screens.flatMap((screen) => roomsOf(screen)));
  const choices: RoomChoices = { free: [], taken: [] };
  for (const area of catalog.areas) {
    const devices = catalog.entities.filter(
      (entity) => entity.area_id === area.id && isDevice(entity),
    ).length;
    (withScreen.has(area.id) ? choices.taken : choices.free).push({
      id: area.id,
      name: area.name,
      devices,
    });
  }
  return choices;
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

export interface Placed {
  /** How many of each domain, in the order of the sentence. */
  counts: Array<[string, number]>;
  /** Whether « All lights off » goes with them. */
  lightsOff: boolean;
}

/** What a screen made from this room would hold, as the proposal will place it. */
export function placedIn(catalog: Catalog, areaId: string): Placed {
  const here = catalog.entities.filter((entity) => entity.area_id === areaId);
  const placed = here.filter(
    (entity) =>
      entity.level === 1 &&
      DOMAINS[domainOf(entity.entity_id)]?.find !== 'hand' &&
      domainOf(entity.entity_id) in NOUNS,
  );
  const counts = Object.keys(NOUNS)
    .map((domain): [string, number] => [
      domain,
      placed.filter((entity) => domainOf(entity.entity_id) === domain).length,
    ])
    .filter(([, count]) => count > 0);
  // The lights the wall counts: the same rule as the server's « All lights off ».
  const lightsOff = here.some(
    (entity) =>
      domainOf(entity.entity_id) === 'light' && (entity.why === null || entity.why === 'secondary'),
  );
  return { counts, lightsOff };
}

/** « 2 lights, 1 plug », and « All lights off » last when the room has a light. */
export function placedWords(say: Say, placed: Placed): string[] {
  const words = placed.counts.map(([domain, count]) => {
    const [one, many] = NOUNS[domain]!;
    return say(count === 1 ? one : many, { count });
  });
  return placed.lightsOff ? [...words, say('wall_lights_off')] : words;
}
