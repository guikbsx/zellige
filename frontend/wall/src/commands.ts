// The actions of the wall on the devices (B-15; research.md, R6). What was asked
// is shown at once, until Home Assistant confirms it or five seconds pass.
import type { Hass, HassState } from '@zellige/shared/hass';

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

const ANSWER_WITHIN = 5000;
const SAY_FOR = 3000;

export class Commands {
  private readonly waiting = new Map<string, Pending>();

  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();

  constructor(private readonly changed: () => void) {}

  /**
   * `secret` joins the data of the call and goes no further: it is not in the
   * pending command, which the screen shows and keeps for a few seconds (FR-012).
   */
  send(hass: Hass, command: Command, secret?: Record<string, unknown>) {
    // Nothing is kept to be sent later: a light would turn on an hour after the
    // finger (FR-023).
    if (hass.connected === false || !hass.callService) return;
    const { entityId, domain, service, data } = command;
    const current = hass.states?.[entityId];
    const sent: Pending = { command, status: 'sending', from: current };
    const there = command.confirm ? command.confirm(hass) : !!current && command.done(current);
    // Already there, with nothing else on its way: no change will come.
    if (there && !this.waiting.has(entityId)) this.changed();
    else this.set(sent, ANSWER_WITHIN, () => this.say(sent, 'no_reply'));
    hass
      .callService(domain, service, { entity_id: entityId, ...data, ...secret }, undefined, false)
      .catch(() => {
        // A newer command may have taken its place.
        if (this.waiting.get(entityId) === sent) this.say(sent, 'failed');
      });
  }

  /** To call with every new `hass`: a confirmed command stops waiting. */
  update(hass: Hass) {
    for (const [entityId, pending] of Array.from(this.waiting)) {
      const { command } = pending;
      const state = hass.states?.[entityId];
      const confirmed = command.confirm
        ? command.confirm(hass)
        : !!state && state !== pending.from && command.done(state);
      if (pending.status === 'sending' && confirmed) this.forget(entityId);
    }
  }

  pending(entityId: string): Pending | undefined {
    return this.waiting.get(entityId);
  }

  /** The state to show for an entity, and what is happening with it. */
  view(entityId: string, state: HassState | undefined) {
    const pending = this.waiting.get(entityId);
    if (pending?.status !== 'sending' || !state) return { state, status: pending?.status };
    const { expected } = pending.command;
    return {
      state: {
        ...state,
        state: expected.state ?? state.state,
        attributes: { ...state.attributes, ...expected.attributes },
      },
      status: pending.status,
    };
  }

  clear() {
    for (const entityId of Array.from(this.waiting.keys())) this.forget(entityId);
  }

  private say(pending: Pending, status: Status) {
    const { entityId } = pending.command;
    this.set({ ...pending, status }, SAY_FOR, () => this.forget(entityId));
  }

  private set(pending: Pending, after: number, then: () => void) {
    const { entityId } = pending.command;
    clearTimeout(this.timers.get(entityId));
    this.waiting.set(entityId, pending);
    this.timers.set(entityId, setTimeout(then, after));
    this.changed();
  }

  private forget(entityId: string) {
    clearTimeout(this.timers.get(entityId));
    this.timers.delete(entityId);
    if (this.waiting.delete(entityId)) this.changed();
  }
}
