// The line icons of Zellige, drawn by hand, all in the script of the wall
// (research.md, R9), or those of Home Assistant, fetched when they are first
// drawn and only those (FR-034, FR-038; research.md, R10).
/// <reference types="vite/client" />
import homeNames from '../icons/home-assistant.json';
import mapping from '../icons/mapping.json';
import type { Hass } from './hass';
import { getIcons } from './websocket/icons-get';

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

/** The icons to choose from: all of Zellige's, but the drawings of its own interface. */
export const iconNames = (): string[] =>
  Object.keys(FILES)
    .map((path) => path.slice('../icons/'.length, -'.svg'.length))
    .filter((name) => !name.startsWith('ui-'))
    .sort();

const FILE = (name: string) => FILES[`../icons/${name}.svg`] ?? FILES[`../icons/${FALLBACK}.svg`]!;

function drawing(name: string): string {
  const file = FILE(name);
  return file.slice(file.indexOf('>') + 1, file.lastIndexOf('</svg>'));
}

export type IconStyle = 'zellige' | 'home_assistant';

/** The Zellige drawing for each name of Home Assistant's icons that matches it. */
const HOME = homeNames as Record<string, string>;

// What the server answers goes into the page as markup: nothing but path data.
const PATH_DATA = /^[0-9a-zA-Z\s.,+-]+$/;

/** A second chance, if Home Assistant did not answer. */
const RETRY_AFTER = 30_000;

let style: IconStyle = 'zellige';
let source: Hass | undefined;
const drawn = new Map<string, string>();
/** Asked for already: found, absent or on its way. */
const asked = new Set<string>();
const wanted = new Set<string>();
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((listener) => listener());

/** The style of the installation, and the connection to get Home Assistant's icons by. */
export function setIcons(next: IconStyle, hass: Hass | undefined) {
  source = hass;
  if (next === style) return;
  style = next;
  notify();
}

/** Called each time Home Assistant's icons arrive or the style changes; returns how to stop. */
export function onIcons(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Forget what was fetched (tests, and a new connection). */
export function resetIcons() {
  style = 'zellige';
  source = undefined;
  drawn.clear();
  asked.clear();
  wanted.clear();
}

function want(name: string) {
  if (asked.has(name) || wanted.has(name)) return;
  wanted.add(name);
  // Everything a drawing needs is asked at once.
  if (wanted.size === 1) void Promise.resolve().then(fetchWanted);
}

async function fetchWanted() {
  const names = Array.from(wanted);
  wanted.clear();
  const hass = source;
  if (!hass || names.length === 0) return;
  names.forEach((name) => asked.add(name));
  try {
    const found = await getIcons(hass, names);
    let any = false;
    for (const name of names) {
      const path = found[name];
      if (path && PATH_DATA.test(path)) {
        drawn.set(name, path);
        any = true;
      }
    }
    if (any) notify();
  } catch {
    // The drawings of Zellige stay; the next drawing asks again, a little later.
    setTimeout(() => names.forEach((name) => asked.delete(name)), RETRY_AFTER);
  }
}

/**
 * What goes inside the `<svg>` of an icon, in the style asked for: the editor shows both side
 * by side, whatever the installation chose.
 */
export function iconBodyIn(which: IconStyle, name: string): string {
  if (which === 'home_assistant') {
    const home = HOME[name];
    const path = home ? drawn.get(home) : undefined;
    if (path) return `<path d="${path}" fill="currentColor" stroke="none"/>`;
    // Home Assistant's icon is on its way, or it has none: Zellige's meanwhile.
    if (home) want(home);
  }
  return drawing(name);
}

/** What goes inside the `<svg>` of an icon, in the style of the installation. */
export const iconBody = (name: string): string => iconBodyIn(style, name);
