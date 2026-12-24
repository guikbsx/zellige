// @vitest-environment node
// No « · » in any text of the wall or of the editor (specs/008, FR-008).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '../../..');

const FOLDERS = [
  'frontend/shared/src',
  'frontend/wall/src',
  'frontend/panel/src',
  'frontend/card/src',
  'custom_components/zellige/translations',
];

// It reads the names people give, to leave the room out of them: it writes none.
const READS_NAMES = 'room-name.ts';

describe('the texts', () => {
  it('hold no middle dot', () => {
    const found = FOLDERS.flatMap((folder) =>
      readdirSync(join(ROOT, folder), { recursive: true, withFileTypes: true })
        .filter((file) => file.isFile() && file.name !== READS_NAMES)
        .map((file) => join(file.parentPath, file.name))
        .filter((path) => /·|\\u00b7|&middot;/i.test(readFileSync(path, 'utf8'))),
    );

    expect(found).toEqual([]);
  });
});
