// « Delete the screen » (FR-022; mockup ED-12): what the person is told before, in the words of
// what is lost and what is not. The server removes the screen and the tiles that lead to it in
// the same write; this says how many there are, and which panels show the screen.
import type { Layout, Screen, Tile } from '@zellige/shared/layout';
import type { Say } from '@zellige/shared/strings';

import { nameOfPanel } from '../panels/presence';
import type { EditorState } from '../store/store';

/**
 * How many tiles, on the shared « Home » page of each format and on the other screens, lead to
 * this one.
 */
export function leadingTiles(layout: Layout, id: string): number {
  const leads = (tiles: Tile[]) =>
    tiles.filter((tile) => tile.kind === 'screen' && tile.screen_id === id).length;
  return (
    [layout.home, ...Object.values(layout.home.formats ?? {})].reduce(
      (sum, page) => sum + leads(page.tiles),
      0,
    ) +
    layout.screens
      .filter((other) => other.id !== id)
      .reduce(
        (sum, other) =>
          sum +
          other.pages.reduce((count, page) => count + leads(page.tiles), 0) +
          leads(other.home?.tiles ?? []),
        0,
      )
  );
}

/** The sentences of the question: what is lost, what goes with it, and what stays. */
export function deletionLines(
  say: Say,
  state: EditorState,
  screen: Screen,
  list: (names: string[]) => string,
): string[] {
  const pages = screen.pages.length;
  const links = state.layout ? leadingTiles(state.layout, screen.id) : 0;
  const names = (state.panels?.panels ?? [])
    .filter((panel) => panel.screen_id === screen.id)
    .map((panel) => nameOfPanel(panel, say));
  return [
    pages === 1
      ? say('editor_delete_pages_one')
      : say('editor_delete_pages_many', { count: pages }),
    ...(links === 0
      ? []
      : [
          links === 1
            ? say('editor_delete_links_one')
            : say('editor_delete_links_many', { count: links }),
        ]),
    ...(names.length === 0
      ? []
      : [
          names.length === 1
            ? say('editor_delete_panel_one', { names: list(names) })
            : say('editor_delete_panel_many', { names: list(names) }),
        ]),
    say('editor_delete_kept'),
  ];
}
