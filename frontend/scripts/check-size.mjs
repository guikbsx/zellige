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

export function checkSize(directory) {
  const files = readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && downloaded(entry.name))
    .map((entry) => {
      const path = join(entry.parentPath, entry.name);
      return { path: relative(directory, path), size: statSync(path).size };
    })
    .sort((a, b) => b.size - a.size);

  if (files.length === 0) return [`No file in ${directory}: build the interface first.`];

  const folders = new Set(
    files.filter((file) => file.path.includes(sep)).map((file) => file.path.split(sep)[0]),
  );
  return (folders.size > 0 ? [...folders] : ['']).flatMap((surface) => {
    // A file at the top is shared: every surface loads it.
    const own = files.filter(
      (file) => !file.path.includes(sep) || file.path.startsWith(`${surface}${sep}`),
    );
    return BUDGETS.flatMap(({ name, limit, counts }) => {
      const counted = own.filter((file) => counts(file.path));
      const weight = counted.reduce((total, file) => total + file.size, 0);
      if (weight <= limit) return [];
      const heaviest = counted.slice(0, 3).map((file) => `  ${file.size} bytes  ${file.path}`);
      return [
        `${name} of ${surface || 'the interface'} weigh ${weight} bytes, over the limit of ` +
          `${limit}. Heaviest:\n${heaviest.join('\n')}`,
      ];
    });
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const problems = checkSize(STATIC_DIR);
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log('The built interface is within its weight budget.');
}
