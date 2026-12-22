// @vitest-environment happy-dom
// The 33 domains in the list, the preview and the size selector (tasks.md, T166; SC-011, SC-012;
// research.md, R24), in French and in English, in light and in dark: every text is there and
// whole, none is a raw key, a hole of a text or a technical message, and no rule of the editor
// cuts a text with an ellipsis. The sizes themselves are looked at in a browser.
import './setup';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { DOMAINS } from '@zellige/shared/domains';
import type { Screen, Tile } from '@zellige/shared/layout';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

import { homeAssistantLocalize } from '../../shared/test/localize';
import { go } from '../src/route';
import type { ZelligePanel } from '../src/zellige-panel';
import { layoutOf, screenOf } from './fake-zellige';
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
  areas: [{ id: 'living', name: 'Living room' }],
  entities: DOMAIN_NAMES.map((domain) =>
    entity(entityOf(domain), `Sample ${domain.replaceAll('_', ' ')}`, 'living', 90),
  ),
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
const PAGES = [0, 12, 24].map((from) => tilesOf(DOMAIN_NAMES.slice(from, from + 12)));

// What is never to be read on a page: a key, a hole, an error of the translations.
const BROKEN =
  /\b(?:editor|wall)_[a-z0-9_]+\b|\{\w+\}|Translation Error|undefined|\bnull\b|\[object|NaN/;

const said = (node: ParentNode): string => {
  const own = (node as Element).localName === undefined ? '' : '';
  const parts: string[] = [own];
  const walk = (scope: ParentNode) => {
    for (const child of Array.from(scope.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) parts.push(child.textContent ?? '');
      else if (child.nodeType === Node.ELEMENT_NODE) {
        const element = child as Element;
        if (element.localName === 'style' || element.localName === 'script') continue;
        parts.push(element.getAttribute('aria-label') ?? '');
        if (element.shadowRoot) walk(element.shadowRoot);
        walk(element);
      }
    }
  };
  walk(node);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
};

async function mounted(language: 'en' | 'fr', mode: 'light' | 'dark') {
  const screen: Screen = screenOf('tous', 'Tous', {
    area_id: 'living',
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

describe.each(CASES)('the 33 domains, in %s, in %s', (language, mode) => {
  beforeEach(resetScreenTests);
  afterEach(cleanScreenTests);

  it('has a tile of every domain of the table', async () => {
    const panel = await mounted(language, mode);

    expect(PAGES.flat()).toHaveLength(33);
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

  it('lists each device with the name of its domain, whole', async () => {
    const panel = await mounted(language, mode);
    const found: string[] = [];
    let rows = 0;
    for (const [at] of PAGES.entries()) {
      const tabs = inside(parts(panel).root, 'zellige-ed-tabs').shadowRoot!;
      await click(panel, tabs.querySelector(`button[data-page="${at}"]`));
      for (const row of Array.from(parts(panel).devices.querySelectorAll('li'))) {
        rows += 1;
        const name = row.querySelector('.name')?.textContent?.trim() ?? '';
        const sub = row.querySelector('.sub')?.textContent?.trim() ?? '';
        if (!name || !sub || BROKEN.test(`${name} ${sub}`)) found.push(`${name} | ${sub}`);
        // « Lumière · Salon »: the domain, then the room, nothing cut.
        if (!sub.includes('·')) found.push(`no domain in: ${sub}`);
      }
    }

    expect(rows).toBeGreaterThanOrEqual(33);
    expect(found).toEqual([]);
  });

  it('says in the size selector what each size does, for each domain, whole', async () => {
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
        // The sizes the table gives the domain, as far as the neighbours leave room for them.
        if (options.length !== DOMAINS[domain]!.sizes.length) {
          found.push(`${domain}: ${options.length} sizes`);
        }
        for (const option of options) {
          const text = said(option);
          const sentence = option.querySelector('.what')?.textContent?.trim() ?? '';
          const word = option.querySelector('.size')?.textContent?.trim() ?? '';
          if (!sentence || !word || BROKEN.test(text)) found.push(`${domain}: ${text}`);
          checked += 1;
        }
        const press = said(parts(panel).tile.querySelector('.hint')!);
        if (!press || BROKEN.test(press)) found.push(`${domain}: ${press}`);
      }
    }

    expect(checked).toBeGreaterThanOrEqual(33 * 2);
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
