// The editor never commands a device (FR-002, SC-005; tasks.md, T098): nothing of its sources
// asks Home Assistant to call a service. What a person does in the editor is write the screen
// (`zellige/screens/save`); a gauge or a round icon in the preview only selects.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SOURCES = fileURLToPath(new URL('../src/', import.meta.url));

function files(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) return files(path);
    return name.endsWith('.ts') ? [path] : [];
  });
}

describe('the sources of the editor', () => {
  const sources = files(SOURCES);

  it('are there to be read', () => {
    expect(sources.length).toBeGreaterThan(10);
  });

  it('never call a service of Home Assistant', () => {
    const calling = sources.filter((path) => /callService/.test(readFileSync(path, 'utf8')));

    expect(calling).toEqual([]);
  });

  it('never draw the tiles of a page for anything but a preview that listens to nothing', () => {
    // The only places that draw a page of a screen are the previews, and they draw it read-only:
    // the one of a page, and the one of an adaptive screen at a width.
    const pages = sources.filter((path) => /<zellige-page/.test(readFileSync(path, 'utf8')));

    expect(pages.map((path) => path.slice(SOURCES.length)).sort()).toEqual([
      'preview.ts',
      'screen/order/preview.ts',
    ]);
    for (const path of pages) {
      expect(readFileSync(path, 'utf8')).toContain('.readonly=${true}');
    }
  });
});
