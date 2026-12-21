import { readFileSync } from 'node:fs';

import { defineConfig, type Plugin } from 'vite';

const outDir = decodeURIComponent(
  new URL('../../custom_components/zellige/static/wall/', import.meta.url).pathname,
);

// The licence of the font travels with the font files (OFL.txt, R11).
const licence = (): Plugin => ({
  name: 'zellige-font-licence',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'assets/OFL.txt',
      source: readFileSync(new URL('./fonts/OFL.txt', import.meta.url)),
    });
  },
});

export default defineConfig({
  plugins: [licence()],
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
