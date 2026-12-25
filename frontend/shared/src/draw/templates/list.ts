// The things a device keeps a list of (docs/produit/domaines.md): a to-do
// list, a calendar, the weather. The tile counts or says what is next; the list
// itself is on the full screen.
import type { Hass } from '../../hass';
import { hasIcon } from '../../icons';
import type { Say } from '../../strings';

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

/** "Today", "Tomorrow", a weekday within the week, or the date. */
export function dayWord(hass: Hass, date: Date, text: Say, now = new Date()): string {
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(date) - midnight(now)) / 86400000);
  if (days === 0) return text('wall_today');
  if (days === 1) return text('wall_tomorrow');
  if (days === -1) return text('wall_yesterday');
  const language = hass.locale?.language ?? hass.language;
  const word = new Intl.DateTimeFormat(
    language,
    days > 1 && days < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long' },
  ).format(date);
  return word.charAt(0).toLocaleUpperCase(language) + word.slice(1);
}

export const todo: Template = ({ state, text }) => {
  const left = parseInt(state.state, 10);
  if (Number.isNaN(left)) {
    return { word: text('wall_unavailable'), active: false, ...opens(text('wall_show'), 'todo') };
  }
  const word = text(left ? 'wall_todo_pending' : 'wall_todo_none');
  const view: View = {
    word,
    // Said in full to whoever does not see the count.
    wide: left ? `${left} ${word}` : word,
    active: false,
    figure: { value: String(left), unit: '' },
    reading: true,
    // A small tile has the count in its corner, or says that all is done.
    plain: left > 0,
    dim: left === 0,
    ...opens(text('wall_show'), 'todo'),
  };
  if (left) view.badge = String(left);
  return view;
};

export const calendar: Template = ({ hass, state, text }) => {
  const { message, start_time, end_time, all_day } = state.attributes;
  const start = parseLocal(start_time);
  const end = parseLocal(end_time);
  const on = state.state === 'on';
  const view: View = {
    word: text('wall_calendar_none'),
    active: on,
    // The name beside the drawing, what is next below it.
    beside: true,
    bold: true,
    plain: true,
    dim: true,
    ...opens(text('wall_show'), 'calendar'),
  };
  if (typeof message !== 'string' || !message) return view;
  view.word = message;
  view.dim = false;
  if (!start) return view;
  const time = (at: Date) => written(hass, at.getHours(), at.getMinutes());
  if (on && !all_day && end) {
    view.over = text('wall_now_until', { value: time(end) });
  } else {
    // An event of the whole day that has started is today's.
    const day = dayWord(hass, on ? new Date() : start, text);
    view.over = `${day}, ${all_day ? text('wall_all_day').toLocaleLowerCase(hass.language) : time(start)}`;
  }
  return view;
};

export const weather: Template = ({ hass, state, text }) => {
  const outside = hass.formatEntityAttributeValue?.(state, 'temperature');
  const view: View = {
    word: stateWord(hass, state),
    active: false,
    icon: skyIcon(state.state),
    sky: true,
    plain: true,
    ...opens(text('wall_show'), skyIcon(state.state)),
  };
  if (outside) {
    view.figure = degrees(outside);
    view.reading = true;
  }
  return view;
};
