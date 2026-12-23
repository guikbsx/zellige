// Where the editor is. The views carry no address of their own (contracts/editor.md): the
// navigation of an iframe inside Home Assistant is not documented, and reloading the page
// brings back the list, with nothing lost since every gesture is already saved.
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

/** What a route writes, if it writes anything: the page keeps that object open while it is shown. */
export function targetOf(route: Route): Target | undefined {
  if (route.view === 'screen' || route.view === 'screen-settings' || route.view === 'suggestions') {
    return { kind: 'screen', id: route.id };
  }
  if (route.view === 'home') return { kind: 'home' };
  return route.view === 'settings' ? { kind: 'settings' } : undefined;
}
