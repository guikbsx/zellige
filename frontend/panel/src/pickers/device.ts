// The choice « Devices from other rooms » (FR-034, FR-032; mockup ED-12): every device of
// levels 1 and 2, whatever its room, found by name, room, domain or identifier. Level 3 is never
// sent by the server and never shown; a domain without a tile is not in the table; scenes and
// scripts have their own choice.
import { DOMAINS, domainOf } from '@zellige/shared/domains';
import type { PlainKey } from '@zellige/shared/strings';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

import { type Candidate, ZelligeEdPickList } from './list';

export class ZelligeEdDevicePicker extends ZelligeEdPickList {
  protected readonly heading: PlainKey = 'editor_screen_other_rooms';

  protected readonly searching: PlainKey = 'editor_screen_search';

  protected readonly nothingFound: PlainKey = 'editor_screen_search_none';

  protected candidates(catalog: Catalog): Candidate[] {
    return this.sorted(
      catalog.entities
        .filter((entity) => {
          const domain = DOMAINS[domainOf(entity.entity_id)];
          return entity.level < 3 && domain !== undefined && domain.find !== 'area';
        })
        .map((entity) => this.entityLine(catalog, entity)),
    );
  }
}

if (!customElements.get('zellige-ed-device-picker')) {
  customElements.define('zellige-ed-device-picker', ZelligeEdDevicePicker);
}
