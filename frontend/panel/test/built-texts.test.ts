// The texts that the editor finds by building their key (tasks.md, T103): one for each icon,
// each domain and each size of each shape of tile. They are paired here with the files and the
// table that name them, in both languages, so that none is missing and none is left over.
import { ENERGY_SIZES } from '@zellige/shared/layout';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { DOMAINS } from '@zellige/shared/domains';

import { iconNames } from '@zellige/shared/icons';

const TRANSLATIONS = fileURLToPath(
  new URL('../../../custom_components/zellige/translations/', import.meta.url),
);

const keysOf = (language: string, prefix: string): string[] => {
  const file = JSON.parse(readFileSync(`${TRANSLATIONS}${language}.json`, 'utf8')) as {
    config_panel: Record<string, string>;
  };
  return Object.keys(file.config_panel)
    .filter((key) => key.startsWith(prefix))
    .sort();
};

const sorted = (keys: string[]) => [...keys].sort();

const domains = [...Object.keys(DOMAINS), 'screen'];

// What each shape of tile does in each size: the domains' own, and the tile of a room.
const shapes = new Map<string, Set<string>>([
  ['screen', new Set(['small', 'medium'])],
  ['energy', new Set(Object.values(ENERGY_SIZES).flat())],
]);
for (const { template, sizes } of Object.values(DOMAINS)) {
  const known = shapes.get(template) ?? new Set<string>();
  sizes.forEach((size) => known.add(size));
  shapes.set(template, known);
}
const sentences = [...shapes].flatMap(([shape, sizes]) =>
  [...sizes].map((size) => `editor_size_${shape}_${size}`),
);

describe.each(['en', 'fr'])('the built texts, in %s', (language) => {
  it('name each icon of Zellige, and only those', () => {
    expect(keysOf(language, 'editor_icon_')).toEqual(
      sorted(iconNames().map((name) => `editor_icon_${name.replace(/-/g, '_')}`)),
    );
  });

  it('name each domain the editor offers, and the tile of a room', () => {
    expect(keysOf(language, 'editor_domain_')).toEqual(
      sorted([...domains, 'energy'].map((domain) => `editor_domain_${domain}`)),
    );
  });

  it('say what each size does for each shape of tile, and nothing for a size it does not have', () => {
    expect(keysOf(language, 'editor_size_').filter((key) => key !== 'editor_size_')).toEqual(
      sorted(sentences),
    );
  });

  it('name each domain in the plural for the search, and each value of its filters', () => {
    expect(keysOf(language, 'editor_search_domain_')).toEqual(
      sorted(Object.keys(DOMAINS).map((domain) => `editor_search_domain_${domain}`)),
    );
    expect(keysOf(language, 'editor_search_place_')).toEqual(
      sorted(['free', 'here', 'elsewhere', 'new'].map((one) => `editor_search_place_${one}`)),
    );
    expect(keysOf(language, 'editor_search_state_')).toEqual(
      sorted(['available', 'unavailable', 'hidden'].map((one) => `editor_search_state_${one}`)),
    );
    expect(keysOf(language, 'editor_search_kind_')).toEqual(
      sorted(
        ['room', 'floor', 'domain', 'integration', 'label'].map(
          (one) => `editor_search_kind_${one}`,
        ),
      ),
    );
  });
});
