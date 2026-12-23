// Where the editor is. The views carry no address of their own (contracts/editor.md): the
// navigation of an iframe inside Home Assistant is not documented, and reloading the page
// brings back the list, with nothing lost since every gesture is already saved. The way back
// follows the views gone through, held by the page for the visit.
import type { Target } from './saving';

export type Route =
  | { view: 'list' }
  | { view: 'create' }
  | { view: 'home' }
  | { view: 'screen'; id: string }
  | { view: 'screen-settings'; id: string }
  | { view: 'settings' }
  | { view: 'panels' }
  | { view: 'suggestions'; id: string };

export const GO = 'zellige-ed-go';

/** A view asks the page to show another one. */
export function go(from: Element, route: Route) {
  from.dispatchEvent(new CustomEvent<Route>(GO, { detail: route, bubbles: true, composed: true }));
}

export const BACK = 'zellige-ed-back';

/** The way back of a view: the page knows where one came from. */
export function goBack(from: Element) {
  from.dispatchEvent(new CustomEvent(BACK, { bubbles: true, composed: true }));
}

// Left for another view, they are not somewhere to come back to: the suggestions are a face
// of their screen, and what was being created is made.
const PASSING: Route['view'][] = ['suggestions', 'create'];

const sameRoute = (a: Route, b: Route) =>
  a.view === b.view && ('id' in a ? a.id : '') === ('id' in b ? b.id : '');

/**
 * The views gone through once `route` is shown, the last one being it (specs/007,
 * data-model.md `History`). Shorter than before when it is a way back.
 */
export function visit(trail: Route[], route: Route): Route[] {
  if (route.view === 'list') return [route];
  const kept = trail.slice();
  let top = kept[kept.length - 1];
  if (top && !sameRoute(top, route) && PASSING.indexOf(top.view) >= 0) {
    kept.pop();
    top = kept[kept.length - 1];
  }
  if (top && sameRoute(top, route)) return kept;
  const below = kept[kept.length - 2];
  if (below && sameRoute(below, route)) kept.pop();
  else kept.push(route);
  return kept;
}

/** What a route writes, if it writes anything: the page keeps that object open while it is shown. */
export function targetOf(route: Route): Target | undefined {
  if (route.view === 'screen' || route.view === 'screen-settings' || route.view === 'suggestions') {
    return { kind: 'screen', id: route.id };
  }
  if (route.view === 'home') return { kind: 'home' };
  return route.view === 'settings' ? { kind: 'settings' } : undefined;
}
