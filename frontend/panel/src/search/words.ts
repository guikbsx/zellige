// What a value of a filter is called, on a chip as in the panel. The words are those of Home
// Assistant (FR-016).
import type { PlainKey, Say } from '@zellige/shared/strings';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

import type { Chip, Field, Line } from './filters';
import type { Translated } from './translated';

export interface Naming {
  text: Say;
  catalog: Catalog;
  lines: readonly Line[];
  translated: Translated;
}

export const domainPlural = (text: Say, domain: string): string =>
  text(`editor_search_domain_${domain}` as PlainKey);

export const SECTION_TITLES: Record<Field, PlainKey> = {
  rooms: 'editor_search_section_rooms',
  places: 'editor_search_section_places',
  domains: 'editor_search_section_domains',
  classes: 'editor_search_section_classes',
  devices: 'editor_search_section_devices',
  integrations: 'editor_search_section_integrations',
  labels: 'editor_search_section_labels',
  states: 'editor_search_section_states',
};

export function valueName(naming: Naming, field: Field, value: string): string {
  const { text, catalog, lines, translated } = naming;
  switch (field) {
    case 'rooms':
      return value
        ? (catalog.areas.find((area) => area.id === value)?.name ?? value)
        : text('editor_search_no_room');
    case 'places':
      return text(`editor_search_place_${value}` as PlainKey);
    case 'states':
      return text(`editor_search_state_${value}` as PlainKey);
    case 'domains':
      return domainPlural(text, value);
    case 'classes': {
      const line = lines.find((one) => one.entity.device_class === value);
      return line ? translated.deviceClass(line.domain, value) : value;
    }
    case 'devices':
      return lines.find((one) => one.entity.device_id === value)?.entity.device_name ?? value;
    case 'integrations':
      return catalog.integrations.find((one) => one.domain === value)?.name ?? value;
    case 'labels':
      return catalog.labels.find((one) => one.id === value)?.name ?? value;
  }
}

export function chipName(naming: Naming, chip: Chip): string {
  if (chip.floor) {
    return naming.catalog.floors.find((floor) => floor.id === chip.floor)?.name ?? chip.floor;
  }
  return valueName(naming, chip.field, chip.values[0]!);
}
