// Fails when the built interface is too heavy for a wall panel. Each surface (the tab, the wall)
// is a folder, opened on its own. What its browser downloads is the gzip copy of a file, or the
// file itself when it has none.
import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

import { COMPRESSIBLE, STATIC_DIR } from './compress.mjs';

const BUDGETS = [
  { name: 'All files', limit: 200_000, counts: () => true },
  { name: 'Scripts', limit: 100_000, counts: (path) => path.endsWith('.js.gz') },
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
    BUDGETS.flatMap(({ name, limit, counts }) => {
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

/** Scripts past this weight are not refused yet, but a slow panel will feel them (research.md, R3). */
export const WARN_AT = 90_000;

/** What to say, without failing, about the surfaces whose scripts are getting heavy. */
export function warnSize(directory) {
  return surfacesOf(directory).flatMap(({ surface, own }) => {
    const scripts = own.filter((file) => file.path.endsWith('.js.gz'));
    const weight = weighed(scripts);
    if (weight <= WARN_AT) return [];
    return [
      `Scripts of ${surface || 'the interface'} weigh ${weight} bytes, past ${WARN_AT}: ` +
        `the limit is ${BUDGETS[1].limit}. Heaviest:\n${heaviest(scripts)}`,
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
