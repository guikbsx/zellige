import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { type TextKey, text } from '../src/strings';

const TRANSLATIONS = new URL('../../../custom_components/zellige/translations/', import.meta.url)
  .pathname;
const FRONTEND = new URL('../../', import.meta.url).pathname;

const read = (language: string): Record<string, unknown> =>
  JSON.parse(readFileSync(join(TRANSLATIONS, `${language}.json`), 'utf8')) as Record<
    string,
    unknown
  >;
const english = read('en').config_panel as Record<string, string>;
const french = read('fr').config_panel as Record<string, string>;

function sources(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (name === 'node_modules' || name === 'test') return [];
    if (statSync(path).isDirectory()) return sources(path);
    return name.endsWith('.ts') && !name.endsWith('.d.ts') ? [readFileSync(path, 'utf8')] : [];
  });
}

const code = ['shared/src', 'wall/src', 'panel/src'].flatMap((folder) =>
  sources(join(FRONTEND, folder)),
);
const quoted = new Set(
  code.flatMap((file) => Array.from(file.matchAll(/['"`]([a-z][a-z0-9_]*)['"`]/g), (m) => m[1]!)),
);

describe('the texts of the interface (FR-036, SC-009)', () => {
  it('are in both languages, every one filled in and none left over', () => {
    expect(Object.keys(french).sort()).toEqual(Object.keys(english).sort());
    for (const [key, value] of Object.entries(english)) {
      expect(value.trim(), `en ${key}`).not.toBe('');
      expect(french[key]!.trim(), `fr ${key}`).not.toBe('');
      expect(value, `en ${key} is the key`).not.toBe(key);
    }
  });

  it('all have a place in the interface, and the interface asks for no other', () => {
    const unused = Object.keys(english).filter((key) => !quoted.has(key));
    // Texts of the panel are all written with a prefix: wall_ or panel_.
    const asked = Array.from(quoted).filter((word) => /^(wall|panel)_/.test(word));
    const missing = asked.filter((word) => !(word in english));

    expect(unused).toEqual([]);
    expect(missing).toEqual([]);
  });

  it('never show a raw key: a missing translation falls back to English', () => {
    const key = Object.keys(english)[0] as TextKey;

    expect(text(undefined, key)).toBe(english[key]);
    expect(text(() => '', key)).toBe(english[key]);
    expect(text(() => 'Bonjour', key)).toBe('Bonjour');
  });
});
