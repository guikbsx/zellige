// The full screens of a timer and of a time of day (specs/008, FR-010). A timer is a dial:
// its duration is turned, then it is started. A time is set by steps of an hour and of five
// minutes.
import { html, nothing } from 'lit';

import {
  ask,
  countdown,
  lasting,
  parseClock,
  remaining,
  seconds,
  setClock,
  written,
} from '@zellige/shared/draw/templates/time';

import type { Command } from '../commands';
import { touch } from '../touch';
import { key, type PanelHost, type PanelOf, slab } from './panel';

const SIZE = 274;
const RADIUS = 124;
const AROUND = 2 * Math.PI * RADIUS;

/** One minute more or less on a timer that runs: what it answers with is a new end. */
function shift(entityId: string, finishes: unknown, way: 1 | -1): Command {
  return {
    entityId,
    domain: 'timer',
    service: 'change',
    data: { duration: way > 0 ? '00:01:00' : '-00:01:00' },
    expected: {},
    done: (state) => state.state !== 'active' || state.attributes.finishes_at !== finishes,
  };
}

const finish = (entityId: string): Command => ({
  entityId,
  domain: 'timer',
  service: 'finish',
  expected: { state: 'idle' },
  done: (state) => state.state === 'idle',
});

/** The ring of a dial: `part` of it in the colour, with a knob at its end when it turns. */
function ring(part: number, knob: boolean) {
  const angle = part * 2 * Math.PI;
  return html`<svg viewBox="0 0 ${SIZE} ${SIZE}">
    <circle class="ring-track" cx="137" cy="137" r=${RADIUS}></circle>
    <circle
      class="ring-arc"
      cx="137"
      cy="137"
      r=${RADIUS}
      stroke-dasharray=${part < 1 ? `${part * AROUND} ${AROUND}` : nothing}
      transform="rotate(-90 137 137)"
    ></circle>
    ${
      knob
        ? html`<circle
            class="ring-knob"
            cx=${137 + RADIUS * Math.sin(angle)}
            cy=${137 - RADIUS * Math.cos(angle)}
            r="10"
          ></circle>`
        : nothing
    }
  </svg>`;
}

/** Turning the dial of a timer that is ready: whole minutes, never past the top. */
function turning(host: PanelHost, minutes: number, most: number) {
  let part = minutes / most;
  const turn = (event: PointerEvent) => {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    let next = Math.atan2(x, -y) / (2 * Math.PI);
    if (next < 0) next += 1;
    // Going round the top does not jump from the most to nothing, nor back.
    if (part > 0.75 && next < 0.25) next = 1;
    else if (part < 0.25 && next > 0.75) next = 0;
    part = next;
    host.setDraft(Math.max(1, Math.round(part * most)));
  };
  const step = (by: number) => host.setDraft(Math.min(most, Math.max(1, minutes + by)));
  return {
    down: (event: PointerEvent) => {
      (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
      turn(event);
    },
    move: (event: PointerEvent) => {
      if (event.buttons) turn(event);
    },
    arrows: (event: KeyboardEvent) => {
      const up = event.key === 'ArrowUp' || event.key === 'ArrowRight';
      if (!up && event.key !== 'ArrowDown' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      step(up ? 1 : -1);
    },
  };
}

export const timerPanel: PanelOf = (host) => {
  const { hass, state, entityId, text } = host;
  const running = state.state === 'active';
  const idle = state.state !== 'active' && state.state !== 'paused';
  const lasts = seconds(state.attributes.duration);
  const configured = Math.max(1, Math.round(lasts / 60));
  const minutes = host.draft ?? configured;
  const most = Math.max(60, configured);
  const left = idle ? minutes * 60 : remaining(state);
  const finishes = Date.parse(String(state.attributes.finishes_at));
  const end = new Date(finishes);
  const note = idle
    ? text('wall_dial_hint')
    : running
      ? Number.isNaN(finishes)
        ? ''
        : text('wall_ends_at', { value: written(hass, end.getHours(), end.getMinutes()) })
      : text('wall_of', { value: countdown(lasts) });
  const turn = turning(host, minutes, most);
  const main = (label: string, command: Command, on = false) =>
    key({ label, look: 'pill', on, run: () => host.send(command) });
  return {
    subtitle: text(running ? 'wall_running' : idle ? 'wall_ready' : 'wall_paused'),
    power: false,
    ticking: running,
    body: html`<div class="timer" role="group" aria-label=${text('wall_timer')}>
      <div class="ring-dial">
        ${ring(idle ? minutes / most : lasts ? Math.min(1, left / lasts) : 0, idle)}
        <span class="figure">${countdown(left)}</span>
        <span class="aside">${note}</span>
        ${
          idle
            ? html`<div
                class="ring-turn"
                role="slider"
                tabindex="0"
                aria-label=${text('wall_duration')}
                aria-valuemin="1"
                aria-valuemax=${most}
                aria-valuenow=${minutes}
                @pointerdown=${turn.down}
                @pointermove=${turn.move}
                @keydown=${turn.arrows}
              ></div>`
            : nothing
        }
      </div>
      ${
        running
          ? ([-1, 1] as const).map(
              (way) =>
                html`<button
                  type="button"
                  class=${way < 0 ? 'minute earlier' : 'minute later'}
                  ${touch(() => ({
                    tap: () => host.send(shift(entityId, state.attributes.finishes_at, way)),
                  }))}
                >
                  ${way < 0 ? '−' : '+'} 1 min
                </button>`,
            )
          : nothing
      }
      <div class="timer-acts">
        ${
          idle
            ? main(
                text('wall_start'),
                host.draft === undefined ? ask(entityId, 'start') : lasting(entityId, minutes),
                true,
              )
            : html`${main(
                text(running ? 'wall_pause' : 'wall_resume'),
                ask(entityId, running ? 'pause' : 'start'),
                true,
              )}${main(text('wall_cancel'), ask(entityId, 'cancel'))}${main(
                text('wall_finish'),
                finish(entityId),
              )}`
        }
      </div>
    </div>`,
  };
};

const wrap = (value: number, size: number) => (value + size) % size;

export const clockPanel: PanelOf = ({ hass, entityId, state, text, send }) => {
  const at = parseClock(state.state);
  // A date is no business of a wall: there is no picker for it.
  if (!at || state.attributes.has_date === true) return undefined;
  const { hours, minutes } = at;
  const value = written(hass, hours, minutes);
  const steps = (way: 1 | -1) =>
    html`<div class="steps-of">
      ${slab(`${text('wall_time')} ${way > 0 ? '+' : '−'}`, way > 0 ? 'ui-plus' : 'ui-minus', () =>
        send(setClock(entityId, wrap(hours + way, 24), minutes)),
      )}
      ${slab(
        `${text('wall_minutes')} ${way > 0 ? '+' : '−'}`,
        way > 0 ? 'ui-plus' : 'ui-minus',
        () => send(setClock(entityId, hours, wrap(minutes + way * 5, 60))),
      )}
    </div>`;
  return {
    subtitle: '',
    power: false,
    body: html`<div class="time-set">
      ${steps(1)}
      <p class=${value.length > 5 ? 'huge longer' : 'huge'}>${value}</p>
      ${steps(-1)}
      <div class="time-under">
        <span>${text('wall_time')}</span><span>${text('wall_minutes')}</span>
      </div>
    </div>`,
  };
};
