// The names proposed for a new screen (specs/006-home-screens, FR-012): from its rooms, and one
// no other screen has, as the server compares them (no capitals, no accents).
import { fold } from '@zellige/shared/search';

import { MAX_NAME } from '../settings/duplicate';

/** « Salon », then « Salon 2 » and so on until no other screen has the name. */
export function freeName(name: string, others: readonly string[]): string {
  const taken = new Set(others.map((other) => fold(other.trim())));
  const base = name.slice(0, MAX_NAME);
  let candidate = base;
  for (let number = 2; taken.has(fold(candidate.trim())); number += 1) {
    const suffix = ` ${number}`;
    candidate = `${base.slice(0, MAX_NAME - suffix.length).trimEnd()}${suffix}`;
  }
  return candidate;
}

/**
 * « Salon », « Salon et salle à manger »: the rooms as a sentence lists them in the language of
 * the person. A word that is not the first starts in small letters, unless it is an acronym.
 */
export function nameOfRooms(rooms: readonly string[], language: string): string {
  const lowered = rooms.map((room, at) => {
    const second = room.charAt(1);
    return at > 0 && second !== '' && second === second.toLocaleLowerCase(language)
      ? room.charAt(0).toLocaleLowerCase(language) + room.slice(1)
      : room;
  });
  return new Intl.ListFormat(language, { type: 'conjunction' }).format(lowered).slice(0, MAX_NAME);
}
