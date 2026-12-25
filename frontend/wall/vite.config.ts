import { defineConfig } from 'vite';

import { fontLicence } from '../scripts/fonts.mjs';
import { surfaceTexts } from '../scripts/strings-plugin.mjs';

const outDir = decodeURIComponent(
  new URL('../../custom_components/zellige/static/wall/', import.meta.url).pathname,
);

export default defineConfig({
  // The wall shows its own texts, and the words of the tiles it shares with the editor.
  plugins: [fontLicence(), surfaceTexts(['wall_', 'energy_'])],
  // Where the integration serves this folder (STATIC_URL and WALL_ENTRY in const.py): the
  // font files are found there. `import.meta` would do without it, but the built script
  // is checked as ES2019, which has none.
  base: '/api/zellige/static/wall/',
  // Chrome 67, the oldest browser targeted, has no globalThis (B-34).
  define: { globalThis: 'window' },
  build: {
    target: 'chrome67',
    outDir,
    emptyOutDir: true,
    modulePreload: false,
    rolldownOptions: {
      input: 'src/zellige-wall.ts',
      // One script with a fixed name and no lazy chunk: a chunk would import the
      // entry again, without its fingerprint, and load a second copy (B-09).
      output: { entryFileNames: 'zellige-wall.js', codeSplitting: false },
    },
  },
});
