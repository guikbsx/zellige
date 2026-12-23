// The one module that reaches the page around the wall (B-24). Home Assistant
// documents none of it: each call has its fallback, and the wall works without.
import { pageOf } from './draw/geometry';
import { GRIDS } from './formats';
import type { Format } from './layout';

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

const WALL_PATH = '/zellige_wall';

/**
 * The address that opens the wall on one screen (research.md, R15). To check on the test
 * instance (T054): if Home Assistant does not pass the sub-path of a panel on, this is the one
 * line to change, to `${WALL_PATH}?screen=${encodeURIComponent(screenId)}`, which the wall reads too.
 */
export const wallAddress = (screenId: string): string =>
  `${WALL_PATH}/${encodeURIComponent(screenId)}`;

/** An adaptive screen has no shape of its own: a tablet lying down. */
const ADAPTIVE_WINDOW = { width: 1024, height: 768 };

/**
 * « See on the panel »: the wall on a screen, in a window of the shape of its format. It opens
 * in the page of Home Assistant that holds the editor, and it signals nothing and writes nothing.
 */
export function openWall(screenId: string, format: Format = 'square'): void {
  const { width, height } = format === 'adaptive' ? ADAPTIVE_WINDOW : pageOf(GRIDS[format]);
  // A window that is already open keeps its size: one name by format.
  const name = format === 'square' ? 'zellige-wall' : `zellige-wall-${format}`;
  window.open(wallAddress(screenId), name, `popup,width=${width},height=${height}`);
}

// The page around the iframe goes to a page of Home Assistant; where it cannot be reached, a
// window opens on it instead.
function goTo(path: string) {
  try {
    window.parent.location.assign(path);
  } catch {
    window.open(path, '_blank');
  }
}

/** « Open »: the dashboard itself. */
export const openDashboard = (urlPath: string) => goTo(`/${encodeURIComponent(urlPath)}`);

/** « Manage it in Home Assistant »: the list of the dashboards, in its settings. */
export const openDashboardSettings = () => goTo('/config/lovelace/dashboards');
