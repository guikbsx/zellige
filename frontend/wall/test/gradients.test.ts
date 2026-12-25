// Chrome 67 does not read a colour stop with two positions (« red 0 7px »): it drops the
// whole declaration. Each stop is written once per position (specs/008, research).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const sources = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return sources(path);
    return path.endsWith('.ts') ? [path] : [];
  });

/** The arguments of every gradient, split at the commas outside any parenthesis. */
function stops(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(/(?:linear|radial|conic)-gradient\(/g)) {
    let depth = 1;
    let part = '';
    for (let at = match.index + match[0].length; at < text.length && depth > 0; at++) {
      const char = text[at]!;
      if (char === '(') depth++;
      else if (char === ')') depth--;
      if (depth === 0 || (char === ',' && depth === 1)) {
        found.push(part);
        part = '';
      } else part += char;
    }
  }
  return found;
}

const POSITION = String.raw`(?:-?[\d.]+(?:px|%|deg|em)?|\$\{[^}]*\}(?:px|%|deg)?|var\(--[\w-]+\)px)`;
const DOUBLE = new RegExp(String.raw`\s${POSITION}\s+${POSITION}\s*$`);
// The shape of a radial gradient and where it stands are two sizes, not two positions.
const twice = (stop: string) => !/\bat\b/.test(stop) && DOUBLE.test(stop.replace(/['"`+]/g, ''));

describe('a colour stop', () => {
  it('is seen when it has two positions', () => {
    expect(stops('repeating-linear-gradient(1deg, var(--a) 0 7px, b 7px)').filter(twice)).toEqual([
      ' var(--a) 0 7px',
    ]);
  });

  it.each(['shared', 'wall', 'panel', 'card'])('has one position in %s', (workspace) => {
    const wrong = sources(join(__dirname, '../..', workspace, 'src')).flatMap((path) =>
      stops(readFileSync(path, 'utf8'))
        .filter(twice)
        .map((stop) => `${path}: ${stop.trim()}`),
    );

    expect(wrong).toEqual([]);
  });
});
