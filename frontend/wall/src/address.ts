// The screen a panel is opened on by its address: `/zellige_wall/<id>` (contracts/wall.md, 3;
// research.md, R15). Home Assistant puts `route` on the element (B-02): its `path` is what
// follows the name of the panel.
import { screenInAddress } from '@zellige/shared/parent';

/** The screen the path of `route` names, `/<id>`, or `null` when it names none. */
export function screenOfRoute(route: unknown): string | null {
  const path = (route as { path?: unknown } | null | undefined)?.path;
  if (typeof path !== 'string') return null;
  return path.split('/').find(Boolean) ?? null;
}

/** The screen the address asks for, or `null`: then the panel shows the one it has kept. */
export function askedScreen(route: unknown): string | null {
  // The way back, `?screen=<id>`, is for a Home Assistant that gives no sub-path to the panel.
  return screenOfRoute(route) ?? screenInAddress();
}
