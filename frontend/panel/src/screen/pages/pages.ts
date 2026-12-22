// What a gesture on the pages does to a screen (FR-036): adding one, taking one off, moving
// one. As the other gestures (`edits.ts`), they give the next screen and never change the one
// they are given. A page that is taken off takes its tiles with it, not the devices: they come
// back among those not placed, which are those that no page has.
import type { Screen } from '@zellige/shared/layout';

import { MAX_PAGES } from '../../place';
import { appendPage } from '../edits';

export const canAddPage = (screen: Screen): boolean => screen.pages.length < MAX_PAGES;

export const canRemovePage = (screen: Screen): boolean => screen.pages.length > 1;

/** An empty page after the last one; the screen as it is when it has five already. */
export const addPage = (screen: Screen): Screen =>
  canAddPage(screen) ? appendPage(screen) : screen;

/** Without the page; the last one stays. */
export function removePage(screen: Screen, page: number): Screen {
  if (!canRemovePage(screen) || !screen.pages[page]) return screen;
  return { ...screen, pages: screen.pages.filter((_, at) => at !== page) };
}

/** The page `from` placed at `to`, the pages between them moving by one. */
export function movePage(screen: Screen, from: number, to: number): Screen {
  const { pages } = screen;
  if (from === to || !pages[from] || to < 0 || to >= pages.length) return screen;
  const next = pages.filter((_, at) => at !== from);
  next.splice(to, 0, pages[from]!);
  return { ...screen, pages: next };
}
