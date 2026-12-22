// The table of domains, the same file the integration reads (research.md, R7).
import table from '../../../custom_components/zellige/domains.json';

import type { Size } from './layout';

export interface Domain {
  template: string;
  /** How the editor finds it: with a device, by hand, or with a room. */
  find: 'device' | 'hand' | 'area';
  sizes: Size[];
  /** The size the editor proposes when it has no history to go by. */
  proposed: Size;
}

export const DOMAINS = table as Record<string, Domain>;

export const domainOf = (entityId: string) => entityId.slice(0, entityId.indexOf('.'));
