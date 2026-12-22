// The editor has its texts in English and in French: a person whose Home Assistant speaks another
// language reads English (FR-057), and the page says so, for the readers of screens.
export type TextLanguage = 'en' | 'fr';

export function textLanguage(language: string | undefined): TextLanguage {
  return /^fr([-_]|$)/i.test(language ?? '') ? 'fr' : 'en';
}
