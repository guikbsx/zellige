// The row of actions of a screen (specs/006-home-screens, FR-001 to FR-005): what it holds while
// nobody set it, what it may run, and what each action reaches. The twin of
// custom_components/zellige/actions.py; a test keeps the two lists equal.
import { domainOf } from './domains';
import type { States } from './hass';
import type { RowAction, Rooms } from './layout';

/** The domains an action of its own may run: never a lock, a cover, a valve, an alarm or a siren. */
export const ACTION_DOMAINS: readonly string[] = [
  'automation',
  'button',
  'input_button',
  'scene',
  'script',
];

/** The classes of button the wall asks to confirm: `update` installs a firmware. */
export const RISKY_BUTTONS: readonly string[] = ['restart', 'update'];

// Said by its name alone when an integration gives a restart button no class.
const RESTARTS = /(^|_)(restart|reboot|redemarr[a-z]*)(_|$)/;

/** Whether a button restarts or installs, by its class or its name (FR-011). */
export const riskyButton = (entityId: string, deviceClass?: unknown): boolean =>
  RISKY_BUTTONS.includes(String(deviceClass)) || RESTARTS.test(entityId.split('.')[1] ?? '');

/** The actions a row holds at most. */
export const MAX_ACTIONS = 8;

/**
 * The covers « open » and « close » move: shutters and the like, never a garage, a gate, a door,
 * a window or a damper. A cover that declares no class is taken for a shutter, as on its tile.
 */
export const SHUTTERS: readonly string[] = ['awning', 'blind', 'curtain', 'shade', 'shutter'];

/** Whether a scene, script, automation or button may be in a row and run from it (FR-004). */
export function allowedEntity(entityId: string, deviceClass?: unknown): boolean {
  const domain = domainOf(entityId);
  if (!ACTION_DOMAINS.includes(domain)) return false;
  return domain !== 'button' || !riskyButton(entityId, deviceClass);
}

const DEFAULT_ROW: RowAction[] = [{ kind: 'lights' }];
const NO_ROW: RowAction[] = [];

/**
 * The row to show: the one that was set, or, while nobody set it, « Tout éteindre » when there is
 * a light to turn off (FR-002). An empty row takes no place (FR-005).
 */
export const rowOf = (actions: RowAction[] | null | undefined, hasLights: boolean): RowAction[] =>
  actions ?? (hasLights ? DEFAULT_ROW : NO_ROW);

/** The entities of a list of the rooms, in these rooms, or in the whole house without any. */
function within(
  list: Array<{ entity_id: string; area_id: string | null }> | undefined,
  areas: readonly string[],
): string[] {
  return (list ?? [])
    .filter(({ area_id }) => areas.length === 0 || (area_id !== null && areas.includes(area_id)))
    .map(({ entity_id }) => entity_id);
}

/**
 * What an action acts on, for a screen of these rooms (none: the whole house): its lights, its
 * shutters, its players, or, for an action of its own, the entity when it is there and may run.
 * Nothing to act on: the capsule is not shown.
 */
export function targetsOf(
  action: RowAction,
  rooms: Rooms | undefined,
  states: States | undefined,
  areas: readonly string[],
): string[] {
  switch (action.kind) {
    case 'entity': {
      const id = action.entity_id;
      const state = id ? states?.[id] : undefined;
      return id && state && allowedEntity(id, state.attributes.device_class) ? [id] : [];
    }
    case 'lights':
      return within(rooms?.lights, areas);
    case 'media_pause':
      return within(rooms?.players, areas);
    case 'covers_open':
    case 'covers_close':
      return within(rooms?.covers, areas).filter((id) => {
        const kind = states?.[id]?.attributes.device_class;
        return !!states?.[id] && (kind === undefined || SHUTTERS.includes(String(kind)));
      });
    default:
      return [];
  }
}
