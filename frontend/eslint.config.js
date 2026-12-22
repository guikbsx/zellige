import { defineConfig } from 'eslint/config';
import lit from 'eslint-plugin-lit';
import tseslint from 'typescript-eslint';

export default defineConfig(
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommended, lit.configs['flat/recommended']],
  },
  {
    // Chrome 67, the oldest browser targeted, has none of these (research.md, R12). The build
    // lowers the syntax, not the methods. The wall runs the shared code on that browser: both
    // are held to it. The editor, compiled for Chrome 100, is not (research.md, R4).
    files: ['wall/src/**/*.ts', 'shared/src/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...[
          'flat',
          'flatMap',
          'at',
          'matchAll',
          'replaceAll',
          'allSettled',
          'fromEntries',
          'toggleAttribute',
        ].map((name) => ({
          selector: `CallExpression[callee.property.name='${name}']`,
          message: `${name} does not exist in Chrome 67.`,
        })),
        {
          // Lit binds `?disabled` with toggleAttribute.
          selector: 'TemplateElement[value.raw=/\\s\\?[a-z-]+=$/]',
          message: 'A `?name` binding of Lit does not work in Chrome 67.',
        },
        {
          selector: "PropertyDefinition[static=true][key.name='styles'] > ArrayExpression",
          message: 'Lit flattens an array of styles with Array.flat, which Chrome 67 lacks.',
        },
      ],
    },
  },
  {
    // What `npm run check:built` reads back. The wall must parse as ES2019 and must not use
    // `globalThis`, which the oldest wall panels (Chrome 67) do not have.
    files: ['**/static/wall/**/*.js'],
    languageOptions: { ecmaVersion: 2019, sourceType: 'module' },
    linterOptions: { noInlineConfig: true },
    rules: { 'no-restricted-globals': ['error', 'globalThis'] },
  },
  {
    // The editor is built for Chrome 100: ES2022.
    files: ['**/static/panel/**/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module' },
    linterOptions: { noInlineConfig: true },
  },
);
