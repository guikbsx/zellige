// The one module that reaches the page around the wall (B-24). Home Assistant
// documents none of it: each call has its fallback, and the wall works without.

/** Load the page again, the whole of it: the wall runs in an iframe of Home Assistant. */
export function reloadPage(): void {
  try {
    // Home Assistant picks the script to load in the page around the iframe.
    window.parent.location.reload();
  } catch {
    // Another origin, or no parent at all: the wall is a page of its own.
    window.location.reload();
  }
}

/**
 * The screen the address of the page names in its query, `/zellige_wall?screen=<id>`: the way
 * back if Home Assistant gives the panel no sub-path (contracts/wall.md, 3). `null` when it names none.
 */
export function screenInAddress(): string | null {
  let search: string;
  try {
    search = window.parent.location.search;
  } catch {
    // Another origin, or no parent at all: the address of the wall itself.
    search = window.location.search;
  }
  return new URLSearchParams(search).get('screen') || null;
}
