// The things a device keeps a list of (docs/produit/domaines.md): a to-do
// list, a calendar, the weather. The tile counts or says what is next; the list
// itself is on the full screen.
import type { Hass } from '@zellige/shared/hass';
import { hasIcon } from '@zellige/shared/icons';

import { written } from './time';
import { degrees } from './room';
import { stateWord, type Template, type View } from './types';

/** The condition of the sky, as a drawing: Home Assistant's names, ours for the files. */
const SKY: Record<string, string> = {
  partlycloudy: 'weather-partly-cloudy',
  'windy-variant': 'weather-windy-cloudy',
};

export function skyIcon(condition: unknown): string {
  const drawn = SKY[String(condition)] ?? `weather-${String(condition)}`;
  return hasIcon(drawn) ? drawn : 'weather-partly-cloudy';
}

// TodoListEntityFeature of Home Assistant.
export const UPDATE_TODO_ITEM = 4;

const opens = (label: string, icon: string): Pick<View, 'tap' | 'circle' | 'action' | 'sheet'> => ({
  tap: 'sheet',
  circle: 'sheet',
  action: { label, icon },
  sheet: true,
});

export const todo: Template = ({ state, text }) => {
  const left = parseInt(state.state, 10);
  const counted = !Number.isNaN(left);
  return {
    word: !counted
      ? text('wall_unavailable')
      : left === 0
        ? text('wall_todo_none')
        : text('wall_todo_left').replace('{count}', String(left)),
    active: counted && left > 0,
    ...(counted ? { figure: { value: String(left), unit: '' }, reading: true } : {}),
    ...opens(text('wall_show'), 'todo'),
  };
};

/** "2026-12-21 14:00:00", written by Home Assistant in the time of its home. */
export function parseLocal(value: unknown): Date | undefined {
  const match =
    typeof value === 'string'
      ? /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(value)
      : null;
  if (!match) return undefined;
  const [, year, month, day, hours, minutes] = match;
  return new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hours ?? 0),
    Number(minutes ?? 0),
  );
}

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** "14:00" today, "Tue 14:00" another day, the day alone for a day-long event. */
export function when(hass: Hass, start: Date, allDay: boolean, now = new Date()): string {
  const language = hass.locale?.language ?? hass.language;
  const day = new Intl.DateTimeFormat(language, { weekday: 'short' }).format(start);
  if (allDay) return sameDay(start, now) ? '' : day;
  const time = written(hass, start.getHours(), start.getMinutes());
  return sameDay(start, now) ? time : `${day} ${time}`;
}

export const calendar: Template = ({ hass, state, text }) => {
  const message = state.attributes.message;
  const start = parseLocal(state.attributes.start_time);
  let word = text('wall_calendar_none');
  if (typeof message === 'string' && message) {
    const at = start ? when(hass, start, state.attributes.all_day === true) : '';
    word = at ? `${at} ${message}` : message;
  }
  return { word, active: state.state === 'on', ...opens(text('wall_show'), 'calendar') };
};

export const weather: Template = ({ hass, state, text }) => {
  const outside = hass.formatEntityAttributeValue?.(state, 'temperature');
  const view: View = {
    word: stateWord(hass, state),
    active: false,
    icon: skyIcon(state.state),
    ...opens(text('wall_show'), skyIcon(state.state)),
  };
  if (outside) {
    view.figure = degrees(outside);
    view.reading = true;
  }
  return view;
};
