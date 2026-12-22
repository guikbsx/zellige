// The full screens of the lists: the items to tick, the events of the day, the
// days to come. What they list was asked of Home Assistant when the screen
// opened (`data`: nothing yet, nothing at all when it did not answer).
import type { Hass } from '@zellige/shared/hass';

import { parseLocal, skyIcon, UPDATE_TODO_ITEM } from '@zellige/shared/draw/templates/list';
import { written } from '@zellige/shared/draw/templates/time';
import { type Row, type Rows, number, type Sheet } from '@zellige/shared/draw/templates/types';

const items = (data: unknown): Array<Record<string, unknown>> =>
  Array.isArray(data) ? (data as Array<Record<string, unknown>>) : [];

function empty(
  data: unknown,
  text: (key: 'wall_loading' | 'wall_list_failed') => string,
  none: string,
) {
  if (data === undefined) return text('wall_loading');
  return data === null ? text('wall_list_failed') : none;
}

export const todoSheet: Sheet = ({ entityId, state, text, data }) => {
  const canTick = (number(state.attributes.supported_features, 0) & UPDATE_TODO_ITEM) !== 0;
  const left = parseInt(state.state, 10);
  const rows: Row[] = items(data)
    .map((item) => ({
      uid: String(item.uid ?? ''),
      summary: String(item.summary ?? ''),
      done: item.status === 'completed',
      due: typeof item.due === 'string' ? item.due : undefined,
    }))
    .filter((item) => item.uid && item.summary)
    // What is still to do comes first.
    .sort((a, b) => Number(a.done) - Number(b.done))
    .map((item) => {
      const row: Row = { label: item.summary };
      if (!canTick) return row;
      const next = item.done ? 'needs_action' : 'completed';
      row.check = {
        done: item.done,
        command: {
          entityId,
          domain: 'todo',
          service: 'update_item',
          data: { item: item.uid, status: next },
          // The count of what is left moves by one: that is what comes back.
          expected: Number.isNaN(left) ? {} : { state: String(left + (item.done ? 1 : -1)) },
          done: (current) =>
            Number.isNaN(left) || current.state === String(left + (item.done ? 1 : -1)),
        },
      };
      return row;
    });
  const list: Rows = {
    title: text('wall_todo_items'),
    quiet: true,
    rows,
    empty: empty(data, text, text('wall_todo_empty')),
  };
  return { groups: [], rows: list };
};

/**
 * A forecast is stamped in UTC (`2027-01-05T23:00:00+00:00`): the day is the one the panel
 * has at that moment, not the digits of the stamp. A date without a zone is read as it is.
 */
function dayOf(value: unknown): Date | undefined {
  if (typeof value === 'string' && /(Z|[+-]\d{2}:?\d{2})$/.test(value)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
  }
  return parseLocal(value);
}

export const calendarSheet: Sheet = ({ hass, text, data }) => {
  const rows = items(data)
    .map((event) => {
      const start = parseLocal(event.start);
      const end = parseLocal(event.end);
      // A date alone, with no hour, is an event of the whole day.
      const allDay = typeof event.start === 'string' && !/[ T]\d{2}:\d{2}/.test(event.start);
      const row: Row = { label: String(event.summary ?? '') };
      if (allDay) row.note = text('wall_all_day');
      else if (start) {
        const from = written(hass, start.getHours(), start.getMinutes());
        row.note = end ? `${from} – ${written(hass, end.getHours(), end.getMinutes())}` : from;
      }
      return { row, at: start?.getTime() ?? 0 };
    })
    .filter(({ row }) => row.label)
    .sort((a, b) => a.at - b.at)
    .map(({ row }) => row);
  return {
    groups: [],
    rows: {
      title: text('wall_today'),
      rows,
      empty: empty(data, text, text('wall_calendar_empty')),
    },
  };
};

function degreesOf(
  hass: Hass,
  state: Parameters<NonNullable<Hass['formatEntityAttributeValue']>>[0],
  value: unknown,
) {
  if (typeof value !== 'number') return '';
  return hass.formatEntityAttributeValue?.(state, 'temperature', value) ?? `${value}°`;
}

export const weatherSheet: Sheet = ({ hass, state, text, data }) => {
  const language = hass.locale?.language ?? hass.language;
  const rows = items(data)
    .slice(0, 7)
    .map((day) => {
      const date = dayOf(day.datetime);
      const high = degreesOf(hass, state, day.temperature);
      const low = degreesOf(hass, state, day.templow);
      const row: Row = {
        label: date ? new Intl.DateTimeFormat(language, { weekday: 'long' }).format(date) : '',
        icon: skyIcon(day.condition),
      };
      const note = [high, low].filter(Boolean).join(' / ');
      if (note) row.note = note;
      return row;
    })
    .filter((row) => row.label);
  return {
    groups: [],
    rows: {
      title: text('wall_forecast'),
      quiet: true,
      rows,
      empty: empty(data, text, text('wall_forecast_empty')),
    },
  };
};
