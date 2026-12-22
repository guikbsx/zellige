// The full screen of the shutters, garages, gates and valves: the movement and
// the positions the device declares. Closed, a garage, a gate, a door or a valve
// offers only the gauge to push (FR-011); once open, the position is free.
import { domainOf } from '@zellige/shared/domains';

import {
  directions,
  drawing,
  guarded,
  placed,
  position,
} from '@zellige/shared/draw/templates/cover';
import {
  type Choice,
  type Controls,
  type Group,
  type Sheet,
  stateWord,
} from '@zellige/shared/draw/templates/types';

// Where the position buttons lead, in percent.
const HALF = 50;

export const coverSheet: Sheet = ({ hass, entityId, state, text }) => {
  const domain = domainOf(entityId);
  const risky = guarded(domain, state);
  const { open, close, stop, positioned } = directions(entityId, state);
  const free = state.state === 'open';
  const shut = state.state === 'closed';
  const controls: Controls = { groups: [] };

  if (risky && !free && open) {
    controls.push = {
      label: text(state.attributes.device_class === 'water' ? 'wall_open_water' : 'wall_open'),
      icon: drawing(state, true),
      command: open,
    };
    controls.reading = { title: text('wall_state'), value: stateWord(hass, state) };
    controls.help = [text('wall_help_open'), text('wall_help_tap_to_close')];
  }

  const moves: Choice[] = [];
  const way = (label: string, icon: string, command: Choice['command'], selected = false) =>
    moves.push({ label, icon, selected, command });
  if (!risky && open) way(text('wall_open'), 'ui-up', open);
  if (stop) way(text('wall_stop'), 'media-stop', stop, true);
  if (close && !(risky && shut)) way(text('wall_close'), 'ui-down', close);
  if (moves.length > 1 || (moves.length === 1 && !controls.push)) {
    controls.groups.push({ title: text('wall_move'), style: 'moves', choices: moves });
  }

  if (positioned && (free || !risky)) {
    const here = position(state) ?? 0;
    const spots: Array<[string, number]> = [
      [hass.formatEntityState?.(state, 'open') ?? text('wall_open'), 100],
      [text('wall_half'), HALF],
      [hass.formatEntityState?.(state, 'closed') ?? text('wall_close'), 0],
    ];
    const group: Group = {
      title: text('wall_positions'),
      style: 'list',
      choices: spots.map(([label, part]) => ({
        label,
        selected: Math.abs(here - part) <= 2,
        command: placed(entityId, part),
      })),
    };
    controls.groups.push(group);
  }
  return controls;
};
