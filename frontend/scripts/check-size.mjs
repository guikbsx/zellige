// Fails when the built interface is too heavy for a wall panel. Each surface (the tab, the wall,
// the card) is a folder, opened on its own. What its browser downloads is the gzip copy of a file, or the
// file itself when it has none.
import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

import { COMPRESSIBLE, STATIC_DIR } from './compress.mjs';

// The wall runs on slow panels, so it keeps the tight budget. The editor is opened by an
// administrator on a computer or a phone: its budget is larger (maintainer's accord of
// 2026-12-22, specs/003-editor/research.md, R3).
const WALL_LIMITS = { all: 200_000, scripts: 100_000 };
// The loader of the dashboard card is downloaded by every page of Home Assistant, whether or not
// anyone has a Zellige dashboard (specs/007, plan.md).
const LIMITS = {
  card: { all: 5_000, scripts: 5_000 },
  panel: { all: 260_000, scripts: 160_000 },
};

const limitsOf = (surface) => LIMITS[surface] ?? WALL_LIMITS;

const budgetsOf = (surface) => [
  { name: 'All files', limit: limitsOf(surface).all, counts: () => true },
  { name: 'Scripts', limit: limitsOf(surface).scripts, counts: (path) => path.endsWith('.js.gz') },
];

const downloaded = (name) =>
  name.endsWith('.gz') || (!name.endsWith('.br') && !COMPRESSIBLE.test(name));

/** The surfaces of a built package, each with the files its browser downloads. */
function surfacesOf(directory) {
  const files = readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && downloaded(entry.name))
    .map((entry) => {
      const path = join(entry.parentPath, entry.name);
      return { path: relative(directory, path), size: statSync(path).size };
    })
    .sort((a, b) => b.size - a.size);

  const folders = new Set(
    files.filter((file) => file.path.includes(sep)).map((file) => file.path.split(sep)[0]),
  );
  return (folders.size > 0 ? [...folders] : ['']).map((surface) => ({
    surface,
    // A file at the top is shared: every surface loads it.
    own: files.filter(
      (file) => !file.path.includes(sep) || file.path.startsWith(`${surface}${sep}`),
    ),
  }));
}

const weighed = (files) => files.reduce((total, file) => total + file.size, 0);

const heaviest = (files) =>
  files
    .slice(0, 3)
    .map((file) => `  ${file.size} bytes  ${file.path}`)
    .join('\n');

export function checkSize(directory) {
  const surfaces = surfacesOf(directory);
  if (surfaces.every(({ own }) => own.length === 0)) {
    return [`No file in ${directory}: build the interface first.`];
  }
  return surfaces.flatMap(({ surface, own }) =>
    budgetsOf(surface).flatMap(({ name, limit, counts }) => {
      const counted = own.filter((file) => counts(file.path));
      const weight = weighed(counted);
      if (weight <= limit) return [];
      return [
        `${name} of ${surface || 'the interface'} weigh ${weight} bytes, over the limit of ` +
          `${limit}. Heaviest:\n${heaviest(counted)}`,
      ];
    }),
  );
}

/** Scripts past nine tenths of their limit are not refused yet, but say that it is close (R3). */
export const warnAt = (surface) => limitsOf(surface).scripts * 0.9;

/** What to say, without failing, about the surfaces whose scripts are getting heavy. */
export function warnSize(directory) {
  return surfacesOf(directory).flatMap(({ surface, own }) => {
    const scripts = own.filter((file) => file.path.endsWith('.js.gz'));
    const weight = weighed(scripts);
    if (weight <= warnAt(surface)) return [];
    return [
      `Scripts of ${surface || 'the interface'} weigh ${weight} bytes, past ${warnAt(surface)}: ` +
        `the limit is ${limitsOf(surface).scripts}. Heaviest:\n${heaviest(scripts)}`,
    ];
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  for (const warning of warnSize(STATIC_DIR)) console.warn(`Warning: ${warning}`);
  const problems = checkSize(STATIC_DIR);
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log('The built interface is within its weight budget.');
}
