// Each surface (the wall, the editor, the card) ships the texts it shows and no others (research.md, R5).
// The files of the integration hold them all, in the section `config_panel`; Home Assistant sends
// the whole section to the panel, but the English text a surface falls back on is part of its script.

const TEXTS = /\/custom_components\/zellige\/translations\/(en|fr)\.json$/;

/**
 * `keep` lists what stays: a name that ends with `_` is a prefix (`wall_` keeps `wall_retry`),
 * any other is one key.
 */
export function filterTexts(texts, keep) {
  const kept = (key) =>
    keep.some((name) => (name.endsWith('_') ? key.startsWith(name) : key === name));
  return Object.fromEntries(Object.entries(texts).filter(([key]) => kept(key)));
}

/** A Vite plugin: the texts of the integration that a surface imports, as it shows them. */
export function surfaceTexts(keep) {
  return {
    name: 'zellige-surface-texts',
    enforce: 'pre',
    transform(code, id) {
      if (!TEXTS.test(id.split('?')[0].replaceAll('\\', '/'))) return null;
      const translations = JSON.parse(code);
      translations.config_panel = filterTexts(translations.config_panel, keep);
      return { code: JSON.stringify(translations), map: null };
    },
  };
}
