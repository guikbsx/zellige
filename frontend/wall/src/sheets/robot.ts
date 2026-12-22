// The full screens of the vacuum and the lawn mower: the buttons they declare,
// the power of the vacuum, and its work in the room of the page (FR-013).
import {
  MOWER_DOCK,
  MOWER_PAUSE,
  MOWER_START,
  order,
  VACUUM_CLEAN_AREA,
  VACUUM_FAN_SPEED,
  VACUUM_PAUSE,
  VACUUM_RETURN_HOME,
  VACUUM_START,
  VACUUM_STOP,
} from '@zellige/shared/draw/templates/robot';
import { type Choice, type Group, number, type Sheet } from '@zellige/shared/draw/templates/types';

export const vacuumSheet: Sheet = ({ hass, entityId, state, text, area, cleans }) => {
  const supported = number(state.attributes.supported_features, 0);
  const moves: Choice[] = [];
  const add = (flag: number, icon: string, label: string, service: string, wanted: string[]) => {
    if (supported & flag) {
      moves.push({
        label,
        selected: false,
        command: order(entityId, 'vacuum', service, wanted),
        icon,
      });
    }
  };
  add(VACUUM_START, 'media-play', text('wall_start'), 'start', ['cleaning']);
  add(VACUUM_PAUSE, 'media-pause', text('wall_pause'), 'pause', ['paused']);
  add(VACUUM_STOP, 'media-stop', text('wall_stop'), 'stop', ['idle', 'docked']);
  add(VACUUM_RETURN_HOME, 'home', text('wall_back_home'), 'return_to_base', [
    'returning',
    'docked',
  ]);
  const groups: Group[] = [];
  if (moves.length) groups.push({ title: text('wall_cleaning'), style: 'moves', choices: moves });

  // Only where Home Assistant knows how: the vacuum is set up for this room.
  if (supported & VACUUM_CLEAN_AREA && area && cleans?.includes(area)) {
    groups.push({
      title: text('wall_here'),
      style: 'list',
      choices: [
        {
          label: text('wall_clean_room'),
          selected: false,
          command: order(entityId, 'vacuum', 'clean_area', ['cleaning'], {
            cleaning_area_id: [area],
          }),
        },
      ],
    });
  }
  const speeds = (state.attributes.fan_speed_list ?? []) as string[];
  if (supported & VACUUM_FAN_SPEED && speeds.length) {
    groups.push({
      title: text('wall_power'),
      style: 'list',
      icon: 'speed',
      folded: groups.length > 0,
      choices: speeds.map((speed) => ({
        label: hass.formatEntityAttributeValue?.(state, 'fan_speed', speed) ?? speed,
        selected: state.attributes.fan_speed === speed,
        command: {
          entityId,
          domain: 'vacuum',
          service: 'set_fan_speed',
          data: { fan_speed: speed },
          expected: { attributes: { fan_speed: speed } },
          done: (current) => current.attributes.fan_speed === speed,
        },
      })),
    });
  }
  return { groups };
};

export const mowerSheet: Sheet = ({ entityId, state, text }) => {
  const supported = number(state.attributes.supported_features, 0);
  const moves: Choice[] = [];
  const add = (flag: number, icon: string, label: string, service: string, wanted: string[]) => {
    if (supported & flag) {
      moves.push({
        label,
        selected: false,
        command: order(entityId, 'lawn_mower', service, wanted),
        icon,
      });
    }
  };
  add(MOWER_START, 'media-play', text('wall_start'), 'start_mowing', ['mowing']);
  add(MOWER_PAUSE, 'media-pause', text('wall_pause'), 'pause', ['paused']);
  add(MOWER_DOCK, 'home', text('wall_back_home'), 'dock', ['returning', 'docked']);
  return {
    groups: moves.length ? [{ title: text('wall_mowing'), style: 'moves', choices: moves }] : [],
  };
};
