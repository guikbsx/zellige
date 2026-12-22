import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { checkBuilt } from './check-built.mjs';

let directory;

function file(name, content) {
  mkdirSync(join(directory, name, '..'), { recursive: true });
  writeFileSync(join(directory, name), content);
}

const SVG = 'document.createElementNS("http://www.w3.org/2000/svg","svg")';

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'zellige-built-'));
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

describe('checkBuilt', () => {
  it('accepts surfaces that reach nothing, and the namespaces of XML', () => {
    file('panel/zellige-panel.js', SVG);
    file('wall/zellige-wall.js', `${SVG};const a=[xmlns:"http://www.w3.org/1999/xlink"]`);
    file('wall/assets/OFL.txt', 'See http://scripts.sil.org/OFL');
    file('wall/assets/font.woff2', 'http://not.read.example');

    expect(checkBuilt(directory)).toEqual([]);
  });

  it.each([
    ['http://example.com/a.js', 'wall/zellige-wall.js'],
    ['https://fonts.example.com/css', 'panel/zellige-panel.js'],
    ['https://cdn.example.com/lib.js', 'panel/index.html'],
  ])('refuses the address %s', (address, name) => {
    file(name, `fetch("${address}")`);

    const [problem, ...others] = checkBuilt(directory);

    expect(others).toEqual([]);
    expect(problem).toBe(`${name} holds the address ${address}`);
  });

  it('refuses an address that is only the start of a namespace look-alike', () => {
    file('wall/zellige-wall.js', '"http://www.w3.org.example.com/2000/svg"');

    expect(checkBuilt(directory)).toHaveLength(1);
  });

  it.each([
    ['@import "fonts.css";', 'imports a style'],
    ['a{src:url(//fonts.example.com/f.woff2)}', 'loads a font or an image by an address'],
    ['a{src:url( "https://fonts.example.com/f.woff2")}', 'loads a font or an image by an address'],
    ['<link rel="stylesheet" href="//fonts.example.com/a.css">', 'links to a file elsewhere'],
  ])('refuses what loads from outside: %s', (content, what) => {
    file('panel/style.css', content);

    expect(checkBuilt(directory)).toContain(`panel/style.css ${what}.`);
  });

  it('accepts a font and an image that the integration serves', () => {
    file('wall/zellige-wall.js', 'new FontFace("Onest","url(/api/zellige/static/wall/a.woff2)")');
    file('panel/style.css', 'a{src:url(a.woff2)}');

    expect(checkBuilt(directory)).toEqual([]);
  });

  it('refuses a text of the editor in the wall, and accepts it in the tab', () => {
    file('wall/zellige-wall.js', 'const t={"wall_retry":"Retry","editor_save":"Save"}');
    file('panel/zellige-panel.js', 'const t={"editor_save":"Save"}');

    expect(checkBuilt(directory)).toEqual(['wall/zellige-wall.js carries a text of the editor.']);
  });

  it('refuses a package with nothing to read', () => {
    expect(checkBuilt(directory)).toHaveLength(1);
    file('wall/assets/font.woff2', 'x');
    expect(checkBuilt(directory)).toHaveLength(1);
  });
});
