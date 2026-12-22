// Whether a panel is there (FR-047; research.md, R14). The server says when each panel was last
// heard and what time it is for it; the editor goes on counting with its own clock between two
// events, so the time of the browser, which may be wrong, is never compared with the server's.
import type { Say } from '@zellige/shared/strings';
import type { PanelsEvent, WallPanel } from '@zellige/shared/websocket/panels-subscribe';

/** A panel that signalled itself within this many seconds is online (it signals every 30). */
export const ONLINE_WITHIN = 120;

/** What the editor knows of the panels: the last event, and when it came. */
export interface PanelsState extends PanelsEvent {
  /** `Date.now()` when the event came in. */
  received: number;
}

export type Presence =
  | { kind: 'none' }
  | { kind: 'online'; panels: WallPanel[]; online: WallPanel[] }
  | { kind: 'offline'; panels: WallPanel[]; since: number };

/** Seconds since the panel was heard, never below zero. */
export function ageOf(state: PanelsState, panel: WallPanel, clock = Date.now()): number {
  const sent = Date.parse(state.now) - Date.parse(panel.seen_at);
  return Math.max(0, Math.round(sent / 1000 + (clock - state.received) / 1000));
}

export const isOnline = (age: number): boolean => age < ONLINE_WITHIN;

/** What the panels that match say together, at `clock`. */
export function presenceOf(
  state: PanelsState,
  matches: (panel: WallPanel) => boolean,
  clock = Date.now(),
): Presence {
  const panels = state.panels.filter(matches);
  if (!panels.length) return { kind: 'none' };
  const online = panels.filter((panel) => isOnline(ageOf(state, panel, clock)));
  if (online.length) return { kind: 'online', panels, online };
  return {
    kind: 'offline',
    panels,
    since: Math.min(...panels.map((panel) => ageOf(state, panel, clock))),
  };
}

/** « Panel 1 » until an administrator gives the panel a name. */
export const nameOfPanel = (panel: WallPanel, say: Say): string =>
  panel.name ?? say('editor_panels_default_name', { number: panel.number });

/** « 12 s », « 3 min », « 2 h », « 4 d »: the unit that says the most in the fewest characters. */
export function agoText(seconds: number, say: Say): string {
  if (seconds < 60) return say('editor_panels_ago_seconds', { count: seconds });
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return say('editor_panels_ago_minutes', { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return say('editor_panels_ago_hours', { count: hours });
  return say('editor_panels_ago_days', { count: Math.floor(hours / 24) });
}
