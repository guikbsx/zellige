// On the page of a room, the header says its name: its devices need not say it again
// (specs/005, FR-004). Only an end or a beginning of the name is taken away, with the small
// words that tie it (« du », « de la », "in the"), and never if nothing would be left.

// Chrome 67 has no `\p{L}` to rely on: letters are compared once folded, one for one, so
// that a place found in the folded text is the same place in the written one.
const fold = (written: string) =>
  Array.from(written, (char) => {
    if (char === '’') return "'";
    return char.length > 1 ? char : char.normalize('NFD').charAt(0).toLowerCase().charAt(0);
  }).join('');

const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A dash counts between spaces only: « Demi-salon » is one word.
const BETWEEN = '(?:\\s+[-–—|/]\\s+|\\s*[:·,]\\s*|\\s+)';
const TIE =
  "(?:(?:de la|du|des|de|au|aux|a la|dans le|dans la|in the|of the|in|of)\\s+|(?:de l'|a l'|dans l'|d')\\s*)?";
/** What is left of « du salon » is no name. */
const LONE = /^(?:de|du|des|la|le|les|l'|d'|the|of|in|a|au|aux|dans)?$/;
/** « Lampe près du salon » would be left hanging: the room is part of what it says. */
const HANGING =
  /(?:^|\s)(?:the|a|an|by|near|to|le|la|les|pres|vers|sur|sous|entre|devant|derriere|cote)$/;
/** « Salon de jardin » is a thing of its own, not a « jardin » of the « Salon ». */
const TIED = /^(?:(?:de|du|des)\s|d')/;

export function withoutRoom(name: string, room: string): string {
  if (!room) return name;
  const written = name.normalize('NFC');
  const folded = fold(written);
  const wanted = literal(fold(room.normalize('NFC')));
  const before =
    new RegExp(`^(.*?)\\s*\\(\\s*${TIE}${wanted}\\s*\\)$`).exec(folded) ??
    new RegExp(`^(.*?)${BETWEEN}${TIE}${wanted}$`).exec(folded);
  const after = before ? null : new RegExp(`^${wanted}${BETWEEN}(.+)$`).exec(folded);
  if (after && TIED.test(after[1]!)) return name;
  const left = before
    ? written.slice(0, before[1]!.length)
    : after
      ? written.slice(written.length - after[1]!.length)
      : '';
  const kept = left.trim();
  const words = fold(kept);
  if (LONE.test(words) || (before && HANGING.test(words))) return name;
  // What now comes first takes the capital the name had.
  const capital = written.charAt(0) !== written.charAt(0).toLowerCase();
  return capital ? kept.charAt(0).toUpperCase() + kept.slice(1) : kept;
}
