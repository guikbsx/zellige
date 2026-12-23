// How the editor moves (specs/007, story 4; contracts/motion.md). Two ways, both in CSS:
// what appears runs a keyframe of its own, and what changes or goes away is played by the view
// transitions of the browser, which only this file starts. A browser without them (Chrome
// before 111, Safari before 18), or a device that asks for less motion, changes at once.
import { css, unsafeCSS } from 'lit';

/** The curve and the duration of the wall (FR-044). */
const CURVE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const DURATION = '0.5s';
/** What a window lands with. */
const SPRING = 'cubic-bezier(0.34, 1.4, 0.64, 1)';

const WHEN = '(prefers-reduced-motion: no-preference)';

export type Motion =
  | 'push'
  | 'pop'
  | 'grow'
  | 'shrink'
  | 'new-down'
  | 'sheet-down'
  | 'window-out'
  | 'menu-out'
  | 'column';

/** What each movement takes hold of, by `data-motion`; push and pop move the whole page. */
const PART: Partial<Record<Motion, string>> = {
  grow: 'hero',
  shrink: 'hero',
  'new-down': 'sheet',
  'sheet-down': 'sheet',
  'window-out': 'window',
  'menu-out': 'menu',
  column: 'column',
};

// Entries: `backwards` only, so that nothing keeps a transform once it has arrived.
const entry = (name: string, curve = CURVE) =>
  unsafeCSS(`animation: ${name} ${DURATION} ${curve} backwards;`);

/** A window arrives with a spring, its veil fades in. */
export const windowMotion = css`
  @media (prefers-reduced-motion: no-preference) {
    dialog[open],
    .box {
      ${entry('zm-window-in', SPRING)}
    }
    dialog[open]::backdrop {
      ${entry('zm-fade-in')}
    }
    @keyframes zm-window-in {
      from {
        opacity: 0;
        transform: translateY(40px) scale(0.86);
      }
    }
    @keyframes zm-fade-in {
      from {
        opacity: 0;
      }
    }
  }
`;

/** « New screen » comes up from the foot of the page. */
export const riseMotion = css`
  @media (prefers-reduced-motion: no-preference) {
    dialog[open] {
      ${entry('zm-rise')}
    }
    @keyframes zm-rise {
      from {
        transform: translateY(100vh);
      }
    }
  }
`;

/** The page under « New screen » steps back. */
export const recedeMotion = css`
  @media (prefers-reduced-motion: no-preference) {
    zellige-ed-list {
      border-radius: 24px;
      animation: zm-recede-page ${unsafeCSS(DURATION)} ${unsafeCSS(CURVE)} both;
    }
    @keyframes zm-recede-page {
      to {
        transform: scale(0.93);
      }
    }
  }
`;

/** A menu unfolds from its button, at its top right corner. */
export const menuMotion = css`
  @media (prefers-reduced-motion: no-preference) {
    .menu {
      transform-origin: top right;
      ${entry('zm-menu-in', SPRING)}
    }
    @keyframes zm-menu-in {
      from {
        opacity: 0;
        transform: scale(0.4);
      }
    }
  }
`;

/** A sheet of a phone comes up. */
export const sheetMotion = css`
  @media (prefers-reduced-motion: no-preference) {
    section {
      ${entry('zm-sheet-in')}
    }
    @keyframes zm-sheet-in {
      from {
        transform: translateY(100%);
      }
    }
  }
`;

/** What takes the right column of a computer slides into it. */
export const columnMotion = css`
  @media (prefers-reduced-motion: no-preference) {
    .side > [data-motion='column'] {
      ${entry('zm-column-in')}
    }
    @keyframes zm-column-in {
      from {
        opacity: 0;
        transform: translateX(100%);
      }
    }
  }
`;

// The pictures the browser takes of the page live on the document, so do their styles. The
// names reach the elements through `::part`: a `view-transition-name` written inside a shadow
// root is not seen (research.md, R10).
const moving = (kind: Motion, picture: string) =>
  `html[data-moving='${kind}']::view-transition-${picture}`;

const DOCUMENT_STYLES = `
@media ${WHEN} {
  ::view-transition { pointer-events: none; }
  ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) {
    animation-duration: ${DURATION};
    animation-timing-function: ${CURVE};
  }
  ${['hero', 'sheet', 'window', 'menu', 'column']
    .map((part) => `*::part(zm-${part}) { view-transition-name: zm-${part}; }`)
    .join('\n  ')}

  html[data-moving='push']::view-transition, html[data-moving='pop']::view-transition {
    background: #000;
  }
  ${moving('push', 'old(root)')} { animation-name: zm-recede; mix-blend-mode: normal; }
  ${moving('push', 'new(root)')} {
    animation-name: zm-enter;
    mix-blend-mode: normal;
    box-shadow: -12px 0 32px rgba(0, 0, 0, 0.35);
  }
  ${moving('pop', 'old(root)')} {
    z-index: 1;
    animation-name: zm-leave;
    mix-blend-mode: normal;
    box-shadow: -12px 0 32px rgba(0, 0, 0, 0.35);
  }
  ${moving('pop', 'new(root)')} { animation-name: zm-return; mix-blend-mode: normal; }

  ${moving('sheet-down', 'old(zm-sheet)')}:only-child { animation: zm-drop ${DURATION} ${CURVE} both; }
  ${moving('new-down', 'old(zm-sheet)')} { animation: zm-sink ${DURATION} ${CURVE} both; }
  ${moving('new-down', 'new(root)')} { animation-name: zm-forward; }
  ${moving('window-out', 'old(zm-window)')}:only-child { animation: zm-window-out ${DURATION} ${CURVE} both; }
  ${moving('menu-out', 'old(zm-menu)')}:only-child {
    transform-origin: top right;
    animation: zm-menu-out ${DURATION} ${CURVE} both;
  }
  ${moving('column', 'old(zm-column)')}:only-child { animation: zm-column-out ${DURATION} ${CURVE} both; }

  @keyframes zm-enter { from { transform: translateX(100%); } }
  @keyframes zm-recede { to { transform: translateX(-30%); opacity: 0.5; } }
  @keyframes zm-leave { to { transform: translateX(100%); } }
  @keyframes zm-return { from { transform: translateX(-30%); opacity: 0.5; } }
  @keyframes zm-sink { to { transform: translateY(100vh); } }
  @keyframes zm-drop { to { transform: translateY(100%); } }
  @keyframes zm-forward { from { transform: scale(0.93); } }
  @keyframes zm-window-out { to { opacity: 0; transform: translateY(40px) scale(0.86); } }
  @keyframes zm-menu-out { to { opacity: 0; transform: scale(0.4); } }
  @keyframes zm-column-out { to { opacity: 0; transform: translateX(100%); } }
}
`;

interface Transition {
  ready: Promise<void>;
  finished: Promise<void>;
}

type Page = Document & {
  startViewTransition?: (change: () => Promise<void>) => Transition;
};

/** The elements named for the transition that is on. */
let named: Element[] = [];
/** A change made by a change is part of the same movement. */
let changing = false;
let latest: Transition | undefined;

/** The first element that matches, through the shadow roots. */
function deep(scope: ParentNode, selector: string): Element | undefined {
  const here = scope.querySelector(selector);
  if (here) return here;
  for (const element of Array.from(scope.querySelectorAll('*'))) {
    const inside = element.shadowRoot && deep(element.shadowRoot, selector);
    if (inside) return inside;
  }
  return undefined;
}

function unname() {
  for (const element of named) {
    element.removeAttribute('part');
    element.removeAttribute('exportparts');
  }
  named = [];
}

/** Gives the element its part, and every host above it the way to show it to the document. */
function name(page: Document, part: string, hero: string | undefined) {
  const which = part === 'hero' ? `[data-hero='${hero}']` : '';
  const selector = `[data-motion='${part}']${which}`;
  const found = page.body && deep(page.body, selector);
  if (!found) return;
  found.setAttribute('part', `zm-${part}`);
  named.push(found);
  let root = found.getRootNode();
  while (root instanceof ShadowRoot) {
    root.host.setAttribute('exportparts', `zm-${part}`);
    named.push(root.host);
    root = root.host.getRootNode();
  }
}

function install(page: Document) {
  if (page.getElementById('zellige-motion')) return;
  const style = page.createElement('style');
  style.id = 'zellige-motion';
  style.textContent = DOCUMENT_STYLES;
  page.head.appendChild(style);
}

/** Once the views have been drawn: theirs are microtasks, a timer comes after them all. */
const drawn = () => new Promise<void>((done) => setTimeout(done));

/**
 * Makes `change` with the movement `kind`: at once where nothing can or must move, and else
 * inside a view transition. `hero` says which screen's preview grows or shrinks.
 */
export function withMotion(kind: Motion, change: () => void, hero?: string): void {
  const page = document as Page;
  if (changing || !page.startViewTransition || !window.matchMedia?.(WHEN).matches) {
    change();
    return;
  }
  install(page);
  unname();
  const part = PART[kind];
  if (part) name(page, part, hero);
  page.documentElement.setAttribute('data-moving', kind);
  const transition = page.startViewTransition(async () => {
    changing = true;
    try {
      change();
    } finally {
      changing = false;
    }
    await drawn();
    // The new picture names what is there now, if anything.
    unname();
    if (part) name(page, part, hero);
  });
  latest = transition;
  // Another movement may have taken over: it cleans up then.
  const clean = () => {
    if (latest !== transition) return;
    unname();
    page.documentElement.removeAttribute('data-moving');
  };
  transition.ready.catch(() => undefined);
  transition.finished.then(clean, clean);
}
