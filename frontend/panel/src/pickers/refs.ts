// What the « + » and the choices share: how a tile is told from the others by what it shows
// (an entity, or « Turn everything off », which has none), and where it already is.
import type { Size, Tile } from '@zellige/shared/layout';

/** « All lights off » has no entity: it goes by this name, which no entity has (theirs hold a dot). */
export const LIGHTS_OFF = 'lights_off';

export const isRef = (tile: Tile, ref: string): boolean =>
  ref === LIGHTS_OFF ? tile.kind === 'lights_off' : tile.entity_id === ref;

/** The tile that adds `ref` to a page, in a size and at a place. */
export const tileFor = (ref: string, size: Size, spot: { col: number; row: number }): Tile =>
  ref === LIGHTS_OFF
    ? { ...spot, size, kind: 'lights_off' }
    : { ...spot, size, kind: 'entity', entity_id: ref };

/** The place of the tile that `ref` stands for on the pages, when it is placed. */
export function whereIs(pages: Tile[][], ref: string): { page: number; index: number } | undefined {
  for (let page = 0; page < pages.length; page += 1) {
    const index = pages[page]!.findIndex((tile) => isRef(tile, ref));
    if (index >= 0) return { page, index };
  }
  return undefined;
}
