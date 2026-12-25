import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import type { Localize } from '../src/hass';
import { fill, sayer, TEXT_VALUES, text } from '../src/strings';
import { homeAssistantLocalize } from './localize';

const TRANSLATIONS = fileURLToPath(
  new URL('../../../custom_components/zellige/translations/', import.meta.url),
);
const FRONTEND = fileURLToPath(new URL('../../', import.meta.url));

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

const code = ['shared/src', 'wall/src', 'panel/src', 'card/src'].flatMap((folder) =>
  sources(join(FRONTEND, folder)),
);
const quoted = new Set(
  code.flatMap((file) => Array.from(file.matchAll(/['"`]([a-z][a-z0-9_]*)['"`]/g), (m) => m[1]!)),
);

// Texts the editor finds by building the key from a name: an icon, a domain, a shape of tile and
// a size. `panel/test/built-texts.test.ts` pairs them with the files and the table that name them.
// The sentences of view C of the energy are built from the sources that feed the house
// (wall/src/energy/phrase.ts, tested by wall/test/energy-views.test.ts).
const BUILT =
  /^(editor_(icon|domain|size|energy_[abc](_note)?$|search_(domain|place|state|kind))_?|energy_(says|lost)_)/;

// Names the server reads for the screens it makes of the « Home » pages of 0.3.0
// (custom_components/zellige/upgrade.py, tested by tests/test_upgrade.py).
const SERVER = /^server_/;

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
    const unused = Object.keys(english).filter(
      (key) => !quoted.has(key) && !BUILT.test(key) && !SERVER.test(key),
    );
    // Texts of the panel are all written with a prefix: wall_, editor_ for the editor, card_,
    // and energy_ for the full screen of the energy, which the editor does not carry.
    const asked = Array.from(quoted).filter((word) => /^(wall|editor|card|energy)_/.test(word));
    const missing = asked.filter((word) => !(word in english));

    expect(unused).toEqual([]);
    expect(missing).toEqual([]);
  });

  it('never show a raw key: a missing translation falls back to English', () => {
    const key = 'wall_retry';

    expect(text(undefined, key)).toBe(english[key]);
    expect(text(() => '', key)).toBe(english[key]);
    expect(text(() => 'Bonjour', key)).toBe('Bonjour');
  });
});

const placeholders = (template: string) =>
  Array.from(new Set(template.match(/\{\w+\}/g) ?? []), (word) => word.slice(1, -1)).sort();

describe('the texts that carry values (FR-036)', () => {
  const withValues = Object.entries(english).filter(([, value]) => placeholders(value).length);

  it('are all declared, with the names the files use, in both languages', () => {
    const declared = Object.fromEntries(
      Object.entries(TEXT_VALUES).map(([key, names]) => [key, [...names].sort()]),
    );

    expect(Object.keys(declared).sort()).toEqual(withValues.map(([key]) => key).sort());
    for (const [key, value] of withValues) {
      expect(placeholders(value), `en ${key}`).toEqual(declared[key]);
      expect(placeholders(french[key]!), `fr ${key}`).toEqual(declared[key]);
    }
  });

  it('are read as Home Assistant reads them: values go to localize, as an object', () => {
    const calls: unknown[][] = [];
    const localize: Localize = (...args) => {
      calls.push(args);
      return 'Dernier état connu à 19:38.';
    };

    expect(text(localize, 'wall_connection_last', { time: '19:38' })).toBe(
      'Dernier état connu à 19:38.',
    );
    expect(calls).toEqual([
      ['component.zellige.config_panel.wall_connection_last', { time: '19:38' }],
    ]);
  });

  it('come out right with the localize of Home Assistant, in each language', () => {
    const say = sayer(() => homeAssistantLocalize('fr'));

    expect(say('wall_connection_last', { time: '19:38' })).toBe('Dernier état connu à 19:38.');
    expect(say('wall_page_of', { page: 2, total: 5 })).toBe('Page 2 sur 5');
    expect(say('wall_back_to', { name: 'Salon' })).toBe('Retour à Salon');
    expect(say('wall_items_many', { count: 3 })).toBe('3 articles');
    expect(say('wall_alert_more', { count: 2 })).toBe('et 2 de plus');
    expect(sayer(() => homeAssistantLocalize('en'))('wall_page_of', { page: 1, total: 2 })).toBe(
      'Page 1 of 2',
    );
  });

  it('are filled in English when Home Assistant has no text for them', () => {
    expect(text(() => '', 'wall_connection_last', { time: '19:38' })).toBe(
      'Last known state at 19:38.',
    );
    expect(text(undefined, 'wall_page_of', { page: 2, total: 5 })).toBe('Page 2 of 5');
    expect(fill('{a} and {b}', { a: 1 })).toBe('1 and {b}');
  });

  it('are an error text for Home Assistant when read without their values', () => {
    // What a call without values would show on a real Home Assistant.
    const localize = homeAssistantLocalize('en');

    for (const [key] of withValues) {
      expect(localize(`component.zellige.config_panel.${key}`), key).toMatch(/^Translation Error/);
    }
  });

  it('are never read without them in the code', () => {
    // The types forbid it; this reads the sources for what a cast would hide.
    const bare = code.flatMap((file) =>
      withValues
        .map(([key]) => key)
        .filter((key) => new RegExp(`['"]${key}['"]\\s*\\)`).test(file)),
    );

    expect(bare).toEqual([]);
  });
});

describe('the French of the whole integration', () => {
  const every = (value: unknown): string[] =>
    typeof value === 'string' ? [value] : Object.values(value as object).flatMap(every);

  it('says « tu », never « vous »', () => {
    // « chez », « assez » and « nez » end like an imperative of « vous » and are none.
    const formal = /\b(vous|votre|vos)\b|(?<!\b(ch|ass|n))ez\b/i;

    expect(every(read('fr')).filter((text) => formal.test(text))).toEqual([]);
  });

  it('names the filter of what is not placed as the filter does', () => {
    const label = french['editor_search_place_free']!;
    const named = Object.values(french).flatMap((text) =>
      Array.from(text.matchAll(/« (Pas encore [^»]+?) »/g), (match) => match[1]),
    );

    expect(named.length).toBeGreaterThan(0);
    expect(named).toEqual(named.map(() => label));
  });
});
