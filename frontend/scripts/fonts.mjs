// The font of the wall and of the editor's preview, and the licence that travels with it
// (OFL.txt, specs/002-wall-display/research.md, R11): a build that ships Onest ships its licence.
import { readFileSync } from 'node:fs';

const LICENCE = new URL('../shared/fonts/OFL.txt', import.meta.url);

/** A Vite plugin: writes the licence of the font next to the font files of the build. */
export function fontLicence() {
  return {
    name: 'zellige-font-licence',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'assets/OFL.txt',
        source: readFileSync(LICENCE),
      });
    },
  };
}
