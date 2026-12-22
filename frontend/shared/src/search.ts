// The one way the editor compares words: without capitals and without accents, by pieces. No
// fuzzy match: a list of a few hundred devices needs nothing more (research.md, R23).

/** The text as it is compared: lower case, accents taken off (« Éclairage » is « eclairage »). */
export const fold = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/**
 * Whether `query` finds something in `fields`: every word of the query must be a piece of one of
 * them, in any order. An empty query finds everything.
 */
export function matches(query: string, ...fields: Array<string | null | undefined>): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = fields.map((field) => fold(field ?? '')).join('\n');
  return words.every((word) => haystack.includes(word));
}
