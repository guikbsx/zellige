import { defineConfig } from 'vite';

const outDir = decodeURIComponent(
  new URL('../../custom_components/zellige/static/panel/', import.meta.url).pathname,
);

export default defineConfig({
  // Chrome 67, the oldest browser targeted, has no globalThis (B-34).
  define: { globalThis: 'window' },
  build: {
    target: 'chrome67',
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
