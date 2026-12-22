// The full screens of a time of day and of a timer. A time is set by steps, in
// hours and in minutes; a timer is started, paused or cancelled, and its
// duration is the gauge.
import { ask, parseClock, setClock, written } from '@zellige/shared/draw/templates/time';
import type { Choice, Sheet } from '@zellige/shared/draw/templates/types';

const wrap = (value: number, size: number) => (value + size) % size;

export const clockSheet: Sheet = ({ hass, entityId, state, text }) => {
  const at = parseClock(state.state);
  if (!at) return { groups: [] };
  const { hours, minutes } = at;
  const step = (title: string, less: Choice['command'], more: Choice['command']) => ({
    title,
    style: 'moves' as const,
    choices: [
      { label: `${title} −`, selected: false, command: less, icon: 'ui-minus' },
      { label: `${title} +`, selected: false, command: more, icon: 'ui-plus' },
    ],
  });
  return {
    groups: [
      step(
        text('wall_hours'),
        setClock(entityId, wrap(hours - 1, 24), minutes),
        setClock(entityId, wrap(hours + 1, 24), minutes),
      ),
      step(
        text('wall_minutes'),
        setClock(entityId, hours, wrap(minutes - 5, 60)),
        setClock(entityId, hours, wrap(minutes + 5, 60)),
      ),
    ],
    reading: { title: text('wall_time'), value: written(hass, hours, minutes), quiet: true },
  };
};

export const timerSheet: Sheet = ({ entityId, state, text }) => {
  const running = state.state === 'active';
  const choices: Choice[] = [
    {
      label: text(running ? 'wall_pause' : state.state === 'paused' ? 'wall_resume' : 'wall_start'),
      selected: running,
      command: ask(entityId, running ? 'pause' : 'start'),
      icon: running ? 'media-pause' : 'media-play',
    },
  ];
  if (state.state !== 'idle') {
    choices.push({
      label: text('wall_cancel'),
      selected: false,
      command: ask(entityId, 'cancel'),
      icon: 'ui-close',
    });
  }
  return { groups: [{ title: text('wall_timer'), style: 'moves', choices }] };
};
