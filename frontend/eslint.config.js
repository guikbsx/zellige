import { defineConfig } from 'eslint/config';
import lit from 'eslint-plugin-lit';
import tseslint from 'typescript-eslint';

export default defineConfig(
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommended, lit.configs['flat/recommended']],
  },
  {
    // What `npm run check:built` reads back: the built files must parse as ES2019 and must not
    // use `globalThis`, which the oldest wall panels (Chrome 67) do not have.
    files: ['**/static/**/*.js'],
    languageOptions: { ecmaVersion: 2019, sourceType: 'module' },
    linterOptions: { noInlineConfig: true },
    rules: { 'no-restricted-globals': ['error', 'globalThis'] },
  },
);
