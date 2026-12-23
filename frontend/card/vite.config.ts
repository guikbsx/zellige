import { defineConfig } from 'vite';

import { surfaceTexts } from '../scripts/strings-plugin.mjs';

const outDir = decodeURIComponent(
  new URL('../../custom_components/zellige/static/card/', import.meta.url).pathname,
);

export default defineConfig({
  // Every page of Home Assistant downloads this script: it carries the few texts of the card,
  // in both languages, since the strategy is named before anyone knows the person's one.
  plugins: [surfaceTexts(['card_'])],
  // Where the integration serves this folder (STATIC_URL and CARD_ENTRY in const.py).
  base: '/api/zellige/static/card/',
  // The oldest browser of the wall can open a dashboard too (B-34).
  define: { globalThis: 'window' },
  build: {
    target: 'chrome67',
    outDir,
    emptyOutDir: true,
    modulePreload: false,
    rolldownOptions: {
      input: 'src/zellige-card.ts',
      // One script with a fixed name (B-09). The wall it imports is the wall's own build.
      output: { entryFileNames: 'zellige-card.js', codeSplitting: false },
    },
  },
});
