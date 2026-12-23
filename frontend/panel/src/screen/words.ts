// The words of a tile in the open screen: what its domain is called, and what each size does,
// "in the words of its domain" (FR-025). The keys are built from the table of the domains, so
// a test pairs the table and the texts: a domain added to the table without its words fails it.
import { DOMAINS, domainOf } from '@zellige/shared/domains';
import type { Size, Tile } from '@zellige/shared/layout';
import { hasText, type PlainKey } from '@zellige/shared/strings';

/** What a tile is shaped like: its template in the table of the domains, or its kind. */
export function shapeOf(tile: Tile): string | undefined {
  if (tile.kind !== 'entity') return tile.kind;
  return tile.entity_id ? DOMAINS[domainOf(tile.entity_id)]?.template : undefined;
}

/** « Lumière », « Volet »: the name of the domain, for the line under the name of a device. */
export function domainWord(tile: Tile): PlainKey | undefined {
  if (tile.kind !== 'entity') return `editor_domain_${tile.kind}` as PlainKey;
  const domain = tile.entity_id ? domainOf(tile.entity_id) : '';
  return domain in DOMAINS ? (`editor_domain_${domain}` as PlainKey) : undefined;
}

const SIZE_WORDS: Record<Size, PlainKey> = {
  small: 'editor_tile_small',
  medium: 'editor_tile_medium',
  tall: 'editor_tile_tall',
  large: 'editor_tile_large',
};

export const sizeWord = (size: Size): PlainKey => SIZE_WORDS[size];

/** The templates whose sentence for a wide tile speaks of its buttons. */
const SPEAKS_OF_BUTTONS = new Set(['climate', 'cover', 'light', 'media']);

/** What a tile does in a size; `buttons`: whether its wide tile carries some. */
export function sentenceFor(tile: Tile, size: Size, buttons = true): PlainKey | undefined {
  const shape = shapeOf(tile);
  if (!shape) return undefined;
  if (size === 'medium' && !buttons && SPEAKS_OF_BUTTONS.has(shape))
    return 'editor_shape_no_buttons';
  return `editor_size_${shape}_${size}` as PlainKey;
}

/** What a tile gives up by getting smaller, in a sentence. */
export function lostWord(from: Size, to: Size): PlainKey {
  if (from === 'large' && to === 'small') return 'editor_place_lost_both';
  return from === 'large' || from === 'tall'
    ? 'editor_place_lost_gauge'
    : 'editor_place_lost_state';
}

/** The name of an icon, in the words of the user: nothing for an icon that has no text yet. */
export function iconWord(icon: string): PlainKey | undefined {
  const key = `editor_icon_${icon.replace(/-/g, '_')}`;
  return hasText(key) ? (key as PlainKey) : undefined;
}
