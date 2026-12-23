// The texts that the editor finds by building their key (tasks.md, T103): one for each icon,
// each domain and each size of each shape of tile. They are paired here with the files and the
// table that name them, in both languages, so that none is missing and none is left over.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { DOMAINS } from '@zellige/shared/domains';

import { offered } from '../src/place';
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

const domains = [...Object.keys(DOMAINS), 'screen', 'lights_off'];

// What each shape of tile does in each size: the domains' own, and the two tiles that have none.
const shapes = new Map<string, Set<string>>([
  ['lights_off', new Set(['small'])],
  ['screen', new Set(['small', 'medium'])],
]);
for (const { template, sizes } of Object.values(DOMAINS)) {
  const known = shapes.get(template) ?? new Set<string>();
  // Not `tall` until the editor offers it (specs/006-home-screens, `offered`).
  offered(sizes).forEach((size) => known.add(size));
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

  it('name each domain the editor offers, and the two kinds of tile that are not devices', () => {
    expect(keysOf(language, 'editor_domain_')).toEqual(
      sorted(domains.map((domain) => `editor_domain_${domain}`)),
    );
  });

  it('say what each size does for each shape of tile, and nothing for a size it does not have', () => {
    expect(keysOf(language, 'editor_size_').filter((key) => key !== 'editor_size_')).toEqual(
      sorted(sentences),
    );
  });
});
