import { defineConfig } from 'vite';

import { fontLicence } from '../scripts/fonts.mjs';
import { surfaceTexts } from '../scripts/strings-plugin.mjs';

const outDir = decodeURIComponent(
  new URL('../../custom_components/zellige/static/panel/', import.meta.url).pathname,
);

export default defineConfig({
  // The editor shows its own texts and the words of the tiles it draws. The last six keys are
  // those of the empty tab, until the shell of the editor replaces them.
  plugins: [
    fontLicence(),
    surfaceTexts(['editor_', 'wall_', 'title', 'installed', 'menu', 'version', 'browser', 'size']),
  ],
  // Where the integration serves this folder (STATIC_URL and PANEL_ENTRY in const.py): the
  // font files are found there.
  base: '/api/zellige/static/panel/',
  build: {
    // Only an administrator opens the editor, from a computer or a recent phone: Chrome 100,
    // and the floors that Home Assistant keeps for Safari and Firefox (research.md, R4).
    target: ['chrome100', 'safari15.4', 'firefox98'],
    outDir,
    emptyOutDir: true,
    modulePreload: false,
    rolldownOptions: {
      input: 'src/zellige-panel.ts',
      // One script with a fixed name and no lazy chunk: a chunk would import the
      // entry again, without its fingerprint, and load a second copy (B-09).
      output: { entryFileNames: 'zellige-panel.js', codeSplitting: false },
    },
  },
});
