// The modules of 0.4.0 that `@zellige/shared` does not export yet (specs/006-home-screens,
// contracts/shared.md): one place to change once its package.json lists them.
export {
  ACTION_DOMAINS,
  allowedEntity,
  MAX_ACTIONS,
  rowOf,
  shownCount,
  targetsOf,
} from '../../shared/src/actions';
export { pagesFor } from '../../shared/src/home';
export { hasWideButtons, usefulSizes } from '../../shared/src/shapes';
export {
  HOME_SUBSCRIBE,
  type HomeEvent,
  type HomeRoom,
} from '../../shared/src/websocket/home-subscribe';
export { deletePanel } from '../../shared/src/websocket/panels-delete';
export { dissociatePanel } from '../../shared/src/websocket/panels-dissociate';
