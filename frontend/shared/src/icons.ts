// The line icons of Zellige, drawn by hand, all in the script of the wall
// (research.md, R9).
/// <reference types="vite/client" />
import mapping from '../icons/mapping.json';

const FILES = import.meta.glob<string>('../icons/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const FALLBACK = 'status';

type Entry = { icon: string; classes?: Record<string, string> };

/** The icon of a domain and its device class, as `mapping.json` says. */
export function iconName(domain: string, deviceClass?: string): string {
  const entry = (mapping.domains as Record<string, Entry>)[domain];
  if (!entry) return FALLBACK;
  return (deviceClass && entry.classes?.[deviceClass]) || entry.icon;
}

export const hasIcon = (name: string) => `../icons/${name}.svg` in FILES;

/** What goes inside the `<svg>` of an icon. */
export function iconBody(name: string): string {
  const file = FILES[`../icons/${name}.svg`] ?? FILES[`../icons/${FALLBACK}.svg`]!;
  return file.slice(file.indexOf('>') + 1, file.lastIndexOf('</svg>'));
}
