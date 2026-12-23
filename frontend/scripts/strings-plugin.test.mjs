import { describe, expect, it } from 'vitest';

import { filterTexts, surfaceTexts } from './strings-plugin.mjs';

const TEXTS = {
  title: 'Zellige',
  menu: 'Open the sidebar',
  wall_retry: 'Retry',
  wall_retrying: 'Retrying',
  editor_save: 'Save',
  editor_undo: 'Undo',
};

const FILE = '/home/x/custom_components/zellige/translations/en.json';

describe('filterTexts', () => {
  it('keeps what a name ending with an underscore starts', () => {
    expect(Object.keys(filterTexts(TEXTS, ['wall_']))).toEqual(['wall_retry', 'wall_retrying']);
  });

  it('keeps one key by its whole name, and not those that merely start with it', () => {
    expect(Object.keys(filterTexts(TEXTS, ['title', 'wall_retry']))).toEqual([
      'title',
      'wall_retry',
    ]);
    expect(Object.keys(filterTexts(TEXTS, ['wall_retr']))).toEqual([]);
  });

  it('keeps the texts of the editor out of the wall, and those of the wall out of the editor', () => {
    expect(Object.keys(filterTexts(TEXTS, ['wall_']))).not.toContain('editor_save');
    expect(Object.keys(filterTexts(TEXTS, ['editor_', 'title']))).toEqual([
      'title',
      'editor_save',
      'editor_undo',
    ]);
  });

  it('keeps nothing for no name', () => {
    expect(filterTexts(TEXTS, [])).toEqual({});
  });
});

describe('surfaceTexts', () => {
  const plugin = surfaceTexts(['wall_']);
  const source = JSON.stringify({ title: 'Zellige', config_panel: TEXTS, other: { a: 1 } });

  it('runs before the other plugins, so that Vite reads the filtered JSON', () => {
    expect(plugin.enforce).toBe('pre');
  });

  it('filters the section of the panel of the English texts, and leaves the rest', () => {
    const { code } = plugin.transform(source, FILE);

    expect(JSON.parse(code)).toEqual({
      title: 'Zellige',
      config_panel: { wall_retry: 'Retry', wall_retrying: 'Retrying' },
      other: { a: 1 },
    });
  });

  it('knows the file when Vite asks with a query, or from Windows', () => {
    expect(plugin.transform(source, `${FILE}?import`)).not.toBeNull();
    expect(
      plugin.transform(source, 'C:\\x\\custom_components\\zellige\\translations\\en.json'),
    ).not.toBeNull();
  });

  it('filters the French texts of a surface that carries them', () => {
    const { code } = plugin.transform(source, FILE.replace('en.json', 'fr.json'));

    expect(Object.keys(JSON.parse(code).config_panel)).toEqual(['wall_retry', 'wall_retrying']);
  });

  it('leaves alone any other file', () => {
    expect(plugin.transform(source, '/home/x/frontend/wall/src/strings.json')).toBeNull();
  });
});
