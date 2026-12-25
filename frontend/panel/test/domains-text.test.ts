// @vitest-environment happy-dom
// The 37 domains in the list, the preview and the size selector (tasks.md, T166; SC-011, SC-012;
// research.md, R24), in French and in English, in light and in dark: every text is there and
// whole, none is a raw key, a hole of a text or a technical message, and no rule of the editor
// cuts a text with an ellipsis. The sizes themselves are looked at in a browser.
import './setup';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { DOMAINS } from '@zellige/shared/domains';
import type { Screen, Tile } from '@zellige/shared/layout';
import { usefulSizes } from '@zellige/shared/shapes';
import { type PlainKey, sayer } from '@zellige/shared/strings';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

import { homeAssistantLocalize } from '../../shared/test/localize';
import { go } from '../src/route';
import type { ZelligePanel } from '../src/zellige-panel';
import { layoutOf, screenOf } from './fake-zellige';
import { BROKEN, said } from './said';
import {
  cleanScreenTests,
  click,
  entity,
  hit,
  inside,
  parts,
  resetScreenTests,
  server,
  settle,
  state,
  view,
} from './screen-fixtures';

const DOMAIN_NAMES = Object.keys(DOMAINS);

// The entity of each domain, in the living room, and the tile that shows it at its first size.
const entityOf = (domain: string) => `${domain}.sample`;
const STATES = Object.fromEntries(
  DOMAIN_NAMES.map((domain) => [
    entityOf(domain),
    {
      ...state(entityOf(domain), `Sample ${domain.replaceAll('_', ' ')}`, 'on'),
    },
  ]),
);
const CATALOG: Catalog = {
  areas: [{ id: 'living', name: 'Living room', floor_id: null }],
  entities: DOMAIN_NAMES.map((domain) =>
    entity(entityOf(domain), `Sample ${domain.replaceAll('_', ' ')}`, 'living', 90),
  ),
  floors: [],
  labels: [],
  integrations: [],
  sensors: [],
};

// Twelve places to a page: the domains in as many pages as they need, one tile each, small.
const tilesOf = (names: string[]): Tile[] =>
  names.map((domain, at) => ({
    col: at % 4,
    row: Math.floor(at / 4),
    size: 'small',
    kind: 'entity',
    entity_id: entityOf(domain),
  }));
const PAGES = [0, 12, 24, 36].map((from) => tilesOf(DOMAIN_NAMES.slice(from, from + 12)));

async function mounted(language: 'en' | 'fr', mode: 'light' | 'dark') {
  const screen: Screen = screenOf('tous', 'Tous', {
    area_ids: ['living'],
    mode,
    pages: PAGES.map((tiles) => ({ tiles })),
  });
  server.layout = layoutOf(screen);
  server.catalog = CATALOG;
  const panel = document.createElement('zellige-panel') as ZelligePanel;
  panel.hass = server.hass({
    language,
    states: STATES,
    loadBackendTranslation: async () => homeAssistantLocalize(language),
  });
  document.body.append(panel);
  await settle(panel);
  go(view(panel), { view: 'screen', id: 'tous' });
  await settle(panel);
  return panel;
}

const CASES = (['en', 'fr'] as const).flatMap((language) =>
  (['light', 'dark'] as const).map((mode) => [language, mode] as const),
);

describe.each(CASES)('the 37 domains, in %s, in %s', (language, mode) => {
  beforeEach(resetScreenTests);
  afterEach(cleanScreenTests);

  it('has a tile of every domain of the table', async () => {
    const panel = await mounted(language, mode);

    expect(PAGES.flat()).toHaveLength(37);
    expect(parts(panel).stage.shadowRoot!.querySelectorAll('.layer button')).toHaveLength(12);
  });

  it('draws each page of the preview without a raw key, a hole or a technical message', async () => {
    const panel = await mounted(language, mode);
    const found: string[] = [];
    for (const [at] of PAGES.entries()) {
      const tabs = inside(parts(panel).root, 'zellige-ed-tabs').shadowRoot!;
      await click(panel, tabs.querySelector(`button[data-page="${at}"]`));
      const preview = inside(parts(panel).stage.shadowRoot!, 'zellige-ed-preview');
      const text = said(preview.shadowRoot!);
      expect(text.length).toBeGreaterThan(10);
      if (BROKEN.test(text)) found.push(`page ${at + 1}: ${text.match(BROKEN)![0]}`);
    }

    expect(found).toEqual([]);
  });

  it('finds each device of the list by the name of its domain, whole', async () => {
    const panel = await mounted(language, mode);
    const say = sayer(() => homeAssistantLocalize(language));
    const search = inside<HTMLInputElement>(parts(panel).devices, 'input[type="search"]');
    const found: string[] = [];
    for (const domain of DOMAIN_NAMES) {
      const word = say(`editor_domain_${domain}` as PlainKey);
      search.value = word;
      search.dispatchEvent(new Event('input'));
      await settle(panel);
      const names = Array.from(parts(panel).devices.querySelectorAll('li .name'), (one) =>
        one.textContent!.trim(),
      );
      if (!names.includes(`Sample ${domain.replaceAll('_', ' ')}`))
        found.push(`${domain}: ${word}`);
      const whole = said(parts(panel).devices);
      if (BROKEN.test(whole)) found.push(`${domain}: ${whole.match(BROKEN)![0]}`);
    }

    expect(found).toEqual([]);
  });

  it('says in the size selector what the size does, for each domain, whole', async () => {
    const panel = await mounted(language, mode);
    const found: string[] = [];
    let checked = 0;
    for (const [page, tiles] of PAGES.entries()) {
      const tabs = inside(parts(panel).root, 'zellige-ed-tabs').shadowRoot!;
      await click(panel, tabs.querySelector(`button[data-page="${page}"]`));
      for (const [at, one] of tiles.entries()) {
        await click(panel, hit(panel, at));
        const domain = one.entity_id!.split('.')[0]!;
        const root = parts(panel).picker()!;
        const options = Array.from(root.querySelectorAll('label'));
        // The sizes that serve the device, as far as the table gives them to its domain.
        if (options.length !== usefulSizes(panel.hass, one.entity_id!).length) {
          found.push(`${domain}: ${options.length} sizes`);
        }
        for (const option of options) {
          const word = option.querySelector('.name')?.textContent?.trim() ?? '';
          if (!word || BROKEN.test(word)) found.push(`${domain}: ${said(option)}`);
          checked += 1;
        }
        const sentence = root.querySelector('.sentence')?.textContent?.trim() ?? '';
        if (!sentence || BROKEN.test(sentence)) found.push(`${domain}: ${sentence}`);
      }
    }

    expect(checked).toBeGreaterThanOrEqual(37 * 2);
    expect(found).toEqual([]);
  });
});

describe('no text is cut', () => {
  function sources(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return sources(path);
      return entry.name.endsWith('.ts') ? [path] : [];
    });
  }

  it('has no ellipsis and no clamp in the rules of the editor: a long name goes to the line', () => {
    const cut: string[] = [];
    for (const path of sources(join(__dirname, '../src'))) {
      const text = readFileSync(path, 'utf8');
      if (/text-overflow:\s*ellipsis|line-clamp/.test(text)) cut.push(path);
    }

    expect(cut).toEqual([]);
  });
});
