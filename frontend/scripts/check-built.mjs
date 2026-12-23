// Fails when a built surface (the tab, the wall, the card) reaches out of the integration: an address, a
// font or an icon loaded from elsewhere. A wall panel can be offline (FR-058, SC-012). It also
// fails when the wall or the card carries a text of the editor (research.md, R5).
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

import { STATIC_DIR } from './compress.mjs';

const SURFACES = ['panel', 'wall', 'card'];

// What a browser reads as code or style; a licence text or a font is not looked into.
const READ = /\.(js|mjs|css|html|svg|json)$/;

// XML namespaces name a kind of document, they are not fetched.
const NAMESPACE = /^https?:\/\/www\.w3\.org\/(1999|2000)\//;

const ADDRESS = /https?:\/\/[^\s"'`)<>\\]+/g;

const OUTSIDE = [
  [/@import\b/, 'imports a style'],
  [/url\(\s*["']?\s*(?:https?:)?\/\//, 'loads a font or an image by an address'],
  [/<link\b[^>]*\bhref=["']?(?:https?:)?\/\//, 'links to a file elsewhere'],
];

// The texts of the editor are written `editor_…` in the files of the integration.
const EDITOR_TEXT = /["']editor_[a-z0-9_]+["']/;

export function checkBuilt(directory) {
  const problems = [];
  let seen = 0;
  for (const surface of SURFACES) {
    let entries;
    try {
      entries = readdirSync(join(directory, surface), { recursive: true, withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isFile() || !READ.test(entry.name)) continue;
      seen += 1;
      const path = join(entry.parentPath, entry.name);
      const name = relative(directory, path);
      const content = readFileSync(path, 'utf8');
      for (const address of new Set(content.match(ADDRESS) ?? [])) {
        if (!NAMESPACE.test(address)) problems.push(`${name} holds the address ${address}`);
      }
      for (const [pattern, what] of OUTSIDE) {
        if (pattern.test(content)) problems.push(`${name} ${what}.`);
      }
      if (surface !== 'panel' && EDITOR_TEXT.test(content)) {
        problems.push(`${name} carries a text of the editor.`);
      }
    }
  }
  if (seen === 0) problems.push(`No file in ${directory}: build the interface first.`);
  return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const problems = checkBuilt(STATIC_DIR);
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log('The built interface reaches nothing outside the integration.');
}
