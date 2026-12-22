// « Duplicate the screen » (FR-021): the same pages, the same measures, the same mode and sleep,
// under a name nobody has yet. The copy has no panel: a panel remembers a screen by its own
// identifier, and the copy has another.
import type { NewScreen, Screen } from '@zellige/shared/layout';
import { fold } from '@zellige/shared/search';
import type { Say } from '@zellige/shared/strings';

/** A name is one to a hundred characters (the server's rule). */
export const MAX_NAME = 100;

/** The screen as `zellige/screens/create` takes it: the server gives the identifier and the rev. */
export function asNew(screen: Screen): NewScreen {
  const copy = structuredClone(screen) as NewScreen & { id?: string; rev?: number };
  delete copy.id;
  delete copy.rev;
  return copy;
}

/**
 * « Salon (copy) », then « Salon (copy 2) » and so on until no other screen has the name, with
 * what the others are called compared as the server does (no capitals, no accents). A long name
 * gives up its end to make room for the suffix.
 */
export function copyName(say: Say, name: string, others: string[]): string {
  const taken = new Set(others.map((other) => fold(other.trim())));
  for (let number = 1; ; number += 1) {
    const named = (base: string) =>
      number === 1
        ? say('editor_settings_copy_name', { name: base })
        : say('editor_settings_copy_numbered', { name: base, number });
    let base = name.trim();
    let copy = named(base);
    while (copy.length > MAX_NAME && base.length > 1) {
      base = base.slice(0, base.length - (copy.length - MAX_NAME)).trimEnd();
      copy = named(base);
    }
    if (!taken.has(fold(copy))) return copy;
  }
}
