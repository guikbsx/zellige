import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import mapping from '../icons/mapping.json';
import { DOMAINS } from '../src/domains';
import { iconBody, iconName } from '../src/icons';

const FILES = new Set(
  readdirSync(new URL('../icons', import.meta.url))
    .filter((name) => name.endsWith('.svg'))
    .map((name) => name.slice(0, -'.svg'.length)),
);

type Entry = { icon: string; classes?: Record<string, string> };

describe('icons', () => {
  it('has a drawing for every name the map gives', () => {
    const entries = Object.values(mapping.domains as Record<string, Entry>);
    const named = [
      ...entries.map((entry) => entry.icon),
      ...entries.flatMap((entry) => Object.values(entry.classes ?? {})),
      ...Object.values(mapping.weather),
    ];

    expect(named.filter((name) => !FILES.has(name))).toEqual([]);
  });

  it('gives an icon to each of the domains of the wall', () => {
    const missing = Object.keys(DOMAINS).filter((domain) => !(domain in mapping.domains));

    expect(missing).toEqual([]);
  });

  it('follows the device class, then the domain', () => {
    expect(iconName('cover', 'garage')).toBe('garage');
    expect(iconName('cover', 'unheard_of')).toBe('cover-shutter');
    expect(iconName('light')).toBe('light-bulb');
  });

  it('never leaves a hole', () => {
    expect(FILES.has(iconName('unheard_of'))).toBe(true);
    expect(iconBody('unheard_of')).toContain('<');
  });

  it('gives the drawing without its frame', () => {
    const body = iconBody('light-bulb');

    expect(body).toContain('<path');
    expect(body).not.toContain('<svg');
  });
});
