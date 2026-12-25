// What the « + » and the choices share: how a tile is told from the others by what it shows, and
// where it already is.
import type { EnergyWhat, Size, Tile } from '@zellige/shared/layout';

/** A tile of energy has no entity: what it shows names it. */
export const ENERGY_REF = 'energy:';

export const refOf = (tile: Tile): string | undefined =>
  tile.kind === 'energy' ? `${ENERGY_REF}${tile.what}` : tile.entity_id;

export const isRef = (tile: Tile, ref: string): boolean => refOf(tile) === ref;

/** The tile that adds `ref` to a page, in a size and at a place. */
export const tileFor = (ref: string, size: Size, spot: { col: number; row: number }): Tile =>
  ref.startsWith(ENERGY_REF)
    ? { ...spot, size, kind: 'energy', what: ref.slice(ENERGY_REF.length) as EnergyWhat }
    : { ...spot, size, kind: 'entity', entity_id: ref };

/** The place of the tile that `ref` stands for on the pages, when it is placed. */
export function whereIs(pages: Tile[][], ref: string): { page: number; index: number } | undefined {
  for (let page = 0; page < pages.length; page += 1) {
    const index = pages[page]!.findIndex((tile) => isRef(tile, ref));
    if (index >= 0) return { page, index };
  }
  return undefined;
}
