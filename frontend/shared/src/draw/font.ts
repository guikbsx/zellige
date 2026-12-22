// Onest, shipped with the wall (FR-037): the two cut-down variable files that
// Google Fonts serves, under the SIL Open Font License (fonts/OFL.txt, R11).
/// <reference types="vite/client" />
import latinExtUrl from '../../fonts/onest-latin-ext.woff2?url';
import latinUrl from '../../fonts/onest-latin.woff2?url';

const LATIN =
  'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, ' +
  'U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';
const LATIN_EXT =
  'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, ' +
  'U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, ' +
  'U+2C60-2C7F, U+A720-A7FF';

const face = (url: string, range: string) =>
  `@font-face { font-family: Onest; font-style: normal; font-weight: 100 900; ` +
  `font-display: swap; src: url("${url}") format("woff2"); unicode-range: ${range}; }`;

const ID = 'zellige-font';

/** A font face does not apply from inside a shadow root: it goes in the page. */
export function installFont(page: Document = document) {
  // The same page can host the wall twice (B-11).
  if (page.getElementById(ID)) return;
  const style = page.createElement('style');
  style.id = ID;
  style.textContent = `${face(latinExtUrl, LATIN_EXT)}\n${face(latinUrl, LATIN)}`;
  page.head.appendChild(style);
}
