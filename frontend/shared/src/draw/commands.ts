// What a command is, and what a tile may ask of whoever sends them (B-15). The sender itself
// is the wall's: the editor draws tiles that send nothing.
import type { Hass, HassState } from '../hass';

export interface Command {
  entityId: string;
  domain: string;
  service: string;
  data?: Record<string, unknown>;
  /** What to show while the answer is on its way. */
  expected: { state?: string; attributes?: Record<string, unknown> };
  done: (state: HassState) => boolean;
  /**
   * A command on several entities has no state of its own to look at: this says
   * whether they are all as asked. `entityId` is then only its key.
   */
  confirm?: (hass: Hass) => boolean;
}

export type Status = 'sending' | 'no_reply' | 'failed';

export interface Pending {
  command: Command;
  status: Status;
  /** The state when it was sent: only a newer one can confirm it. */
  from: HassState | undefined;
}

/** What is drawn of the commands on their way: the state asked for, and how it is going. */
export interface Waiting {
  /** The state to show for an entity, and what is happening with it. */
  view(
    entityId: string,
    state: HassState | undefined,
  ): { state: HassState | undefined; status: Status | undefined };
  pending(entityId: string): Pending | undefined;
}

/** What a tile that acts is given: the wall's `Commands`. */
export interface Sender extends Waiting {
  /** Goes up each time something is sent, confirmed, or given up: what draws asks again. */
  readonly revision: number;
  send(hass: Hass, command: Command, secret?: Record<string, unknown>): void;
}

/** Nothing is on its way: what a tile that never acts is drawn with. */
export const NOTHING_ON_ITS_WAY: Waiting = {
  view: (_entityId, state) => ({ state, status: undefined }),
  pending: () => undefined,
};
