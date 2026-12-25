// The full screens of a to-do list and of a calendar (specs/008, FR-010). What they list
// was asked of Home Assistant when the screen opened (`data`: nothing yet, nothing at all
// when it did not answer).
import { html, nothing } from 'lit';

import { dayWord, parseLocal, UPDATE_TODO_ITEM } from '@zellige/shared/draw/templates/list';
import { written } from '@zellige/shared/draw/templates/time';
import { number } from '@zellige/shared/draw/templates/types';
import type { Hass } from '@zellige/shared/hass';
import type { Say } from '@zellige/shared/strings';

import type { Command } from '../commands';
import { touch } from '../touch';
import { icon, type PanelHost, type PanelOf } from './panel';

// TodoListEntityFeature of Home Assistant.
const DELETE_TODO_ITEM = 2;

type Item = Record<string, unknown>;

const items = (data: unknown): Item[] => (Array.isArray(data) ? (data as Item[]) : []);

const empty = (data: unknown, text: Say, none: string) =>
  data === undefined ? text('wall_loading') : data === null ? text('wall_list_failed') : none;

/** A date with a zone is read as the moment it is; one without, as it is written. */
export function dayOf(value: unknown): Date | undefined {
  if (typeof value === 'string' && /(Z|[+-]\d{2}:?\d{2})$/.test(value)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
  }
  return parseLocal(value);
}

const clockOf = (hass: Hass, at: Date) => written(hass, at.getHours(), at.getMinutes());

const midnight = (at: Date) => new Date(at.getFullYear(), at.getMonth(), at.getDate());

/** When an item is due, and whether that has passed. */
function due(hass: Hass, value: unknown, text: Say) {
  const at = dayOf(value);
  if (!at) return undefined;
  const timed = typeof value === 'string' && /[ T]\d{2}:\d{2}/.test(value);
  const day = dayWord(hass, at, text);
  return {
    word: timed ? `${day}, ${clockOf(hass, at)}` : day,
    late: at.getTime() < (timed ? Date.now() : midnight(new Date()).getTime()),
  };
}

const tick = (host: PanelHost, uid: string, done: boolean): Command => {
  const left = parseInt(host.state.state, 10);
  // The count of what is left moves by one: that is what comes back.
  const next = String(left + (done ? 1 : -1));
  return {
    entityId: host.entityId,
    domain: 'todo',
    service: 'update_item',
    data: { item: uid, status: done ? 'needs_action' : 'completed' },
    expected: Number.isNaN(left) ? {} : { state: next },
    done: (current) => Number.isNaN(left) || current.state === next,
  };
};

export const todoPanel: PanelOf = (host) => {
  const { hass, state, data, text } = host;
  const features = number(state.attributes.supported_features, 0);
  const canTick = (features & UPDATE_TODO_ITEM) !== 0;
  const all = items(data)
    .map((item) => ({
      uid: String(item.uid ?? ''),
      summary: String(item.summary ?? ''),
      note: typeof item.description === 'string' ? item.description : '',
      due: item.due,
      done: item.status === 'completed',
    }))
    .filter((item) => item.uid && item.summary)
    // What is still to do comes first.
    .sort((a, b) => Number(a.done) - Number(b.done));
  const left = parseInt(state.state, 10);
  const subtitle = !canTick
    ? data
      ? text(all.length === 1 ? 'wall_items_one' : 'wall_items_many', { count: all.length })
      : ''
    : Number.isNaN(left)
      ? ''
      : left
        ? `${left} ${text('wall_todo_pending')}`
        : text('wall_todo_none');
  const clear = (features & DELETE_TODO_ITEM) !== 0 && all.some((item) => item.done);
  return {
    subtitle,
    power: false,
    body: html`<div class="listing">
      <div class="entries" data-list="items" role="group" aria-label=${text('wall_todo_items')}>
        ${
          all.length
            ? all.map((item) => {
                const when = due(hass, item.due, text);
                const body = html`${
                    canTick
                      ? html`<span class="tick">${item.done ? icon('ui-check') : nothing}</span>`
                      : html`<span class="bullet"></span>`
                  }<span class="of"
                    ><span class="label">${item.summary}</span>${
                      item.note ? html`<span class="note">${item.note}</span>` : nothing
                    }${
                      when
                        ? html`<span class=${when.late && !item.done ? 'due late' : 'due'}
                            >${when.word}</span
                          >`
                        : nothing
                    }</span
                  >`;
                return canTick
                  ? html`<button
                      type="button"
                      class=${item.done ? 'row done' : 'row'}
                      role="checkbox"
                      aria-checked=${String(item.done)}
                      ${touch(() => ({ tap: () => host.send(tick(host, item.uid, item.done)) }))}
                    >
                      ${body}
                    </button>`
                  : html`<div class="row">${body}</div>`;
              })
            : html`<span class="empty">${empty(data, text, text('wall_todo_empty'))}</span>`
        }
      </div>
      ${
        clear
          ? html`<button
              type="button"
              class="clear"
              ${touch(() => ({ tap: () => host.clearDone() }))}
            >
              ${text('wall_remove_done')}
            </button>`
          : nothing
      }
    </div>`,
  };
};

export const calendarPanel: PanelOf = (host) => {
  const { hass, state, data, text, name } = host;
  const now = Date.now();
  const events = items(data)
    .map((event) => {
      const start = parseLocal(event.start);
      const end = parseLocal(event.end);
      // A date alone, with no hour, is an event of the whole day.
      const allDay = typeof event.start === 'string' && !/[ T]\d{2}:\d{2}/.test(event.start);
      return {
        summary: String(event.summary ?? ''),
        place: typeof event.location === 'string' ? event.location : '',
        start,
        end,
        allDay,
        at: start?.getTime() ?? 0,
      };
    })
    .filter((event) => event.summary)
    .sort((a, b) => a.at - b.at);
  // Nothing today: what comes next is what the calendar itself says.
  const next = parseLocal(state.attributes.start_time);
  const later =
    next && next.getTime() >= midnight(new Date()).getTime() + 86400000 && state.attributes.message;
  return {
    title: text('wall_today'),
    subtitle: name,
    power: false,
    body: events.length
      ? html`<div class="entries events" data-list="events">
          ${events.map((event) => {
            const current =
              !event.allDay && !!event.end && event.at <= now && now < event.end.getTime();
            return html`<div
              class=${current ? 'row now' : 'row'}
              aria-current=${current ? 'true' : nothing}
            >
              <span class="hours">
                ${
                  event.allDay || !event.start
                    ? html`<b>${text('wall_all_day')}</b>`
                    : html`<b>${clockOf(hass, event.start)}</b>${
                          event.end ? html`<span>${clockOf(hass, event.end)}</span>` : nothing
                        }`
                }
              </span>
              <span class="of"
                ><span class="label">${event.summary}</span>${
                  event.place ? html`<span class="note">${event.place}</span>` : nothing
                }</span
              >
            </div>`;
          })}
        </div>`
      : html`<div class="no-events">
          <span class="calendar-mark" aria-hidden="true">${icon('calendar')}</span>
          <p class="empty">${empty(data, text, text('wall_calendar_none'))}</p>
          ${
            data && later
              ? html`<p class="next">
                  ${text('wall_next_event', {
                    value: `${dayWord(hass, next, text).toLocaleLowerCase(hass.language)}, ${String(later)}`,
                  })}
                </p>`
              : nothing
          }
        </div>`,
  };
};
