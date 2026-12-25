// The full screen of the shutters, garages, gates and valves: the picture of what
// opens, the movements the device declares, and the gauges beside it. Closed, a
// garage, a gate, a door or a valve offers only the gauge to push (FR-011); once
// open, the position is free.
import { domainOf } from '@zellige/shared/domains';
import { sceneKind } from '@zellige/shared/draw/scene';

import {
  directions,
  features,
  guarded,
  placed,
  position,
} from '@zellige/shared/draw/templates/cover';
import {
  type Bar,
  type Choice,
  type Controls,
  type Sheet,
  stateWord,
} from '@zellige/shared/draw/templates/types';

import type { Command } from '../commands';

// CoverEntityFeature of Home Assistant: the slats.
const OPEN_TILT = 16;
const CLOSE_TILT = 32;
const STOP_TILT = 64;
const SET_TILT = 128;

function tilted(entityId: string, part: number): Command {
  const wanted = Math.round(part);
  return {
    entityId,
    domain: 'cover',
    service: 'set_cover_tilt_position',
    data: { tilt_position: wanted },
    expected: { attributes: { current_tilt_position: wanted } },
    done: (state) => Math.abs(Number(state.attributes.current_tilt_position) - wanted) <= 2,
  };
}

function tilting(entityId: string, service: 'open' | 'close' | 'stop'): Command {
  const wanted = service === 'open' ? 100 : 0;
  return {
    entityId,
    domain: 'cover',
    service: `${service}_cover_tilt`,
    expected: {},
    done: (state) =>
      service === 'stop' || Math.abs(Number(state.attributes.current_tilt_position) - wanted) <= 2,
  };
}

const percentOf = (value: number) => ({ value: String(Math.round(value * 100)), unit: '%' });

export const coverSheet: Sheet = ({ hass, entityId, state, text }) => {
  const domain = domainOf(entityId);
  const risky = guarded(domain, state);
  const { open, close, stop, positioned } = directions(entityId, state);
  const free = state.state === 'open';
  const shut = state.state === 'closed';
  const water = state.attributes.device_class === 'water';
  const declared = features(state);
  const here = position(state);
  const controls: Controls = { groups: [], noPower: true };
  const pushed = risky && !free && !!open;

  if (pushed) {
    controls.push = { label: text(water ? 'wall_open_water' : 'wall_open'), command: open };
  }

  const tilt = domain === 'cover' && (declared & (OPEN_TILT | CLOSE_TILT | SET_TILT)) !== 0;
  const moves: Choice[] = [];
  const way = (label: string, icon: string, command: Choice['command'], selected = false) =>
    moves.push({ label, icon, selected, command });
  if (!risky && open) way(text('wall_open'), 'ui-up', open);
  if (stop) way(text('wall_stop'), 'media-stop', stop);
  else if (domain === 'cover' && declared & STOP_TILT) {
    way(text('wall_stop'), 'media-stop', tilting(entityId, 'stop'));
  }
  // A valve has one way at a time to offer beside « Stop », and it stands out.
  if (close && !(risky && shut)) way(text('wall_close'), 'ui-down', close, domain === 'valve');
  if (moves.length) {
    controls.groups.push({ title: text('wall_move'), style: 'moves', choices: moves });
  }

  const bars: Bar[] = [];
  // Beside the slats, or for a valve, the position has its own narrow gauge.
  const narrow = (tilt || domain === 'valve') && positioned && (free || !risky);
  if (narrow) {
    bars.push({
      title: text(tilt ? 'wall_height' : 'wall_position'),
      value: (here ?? 0) / 100,
      step: 0.1,
      figure: percentOf,
      set: (part) => placed(entityId, part * 100),
    });
  }
  if (tilt) {
    const current = state.attributes.current_tilt_position;
    const foot: Choice[] = [];
    if (declared & CLOSE_TILT) {
      foot.push({
        label: text('wall_slats_close'),
        selected: false,
        command: tilting(entityId, 'close'),
      });
    }
    if (declared & OPEN_TILT) {
      foot.push({
        label: text('wall_slats_open'),
        selected: false,
        command: tilting(entityId, 'open'),
      });
    }
    bars.push({
      title: text('wall_slats'),
      value: typeof current === 'number' && declared & SET_TILT ? current / 100 : undefined,
      step: 0.1,
      figure: percentOf,
      set: (part) => tilted(entityId, part * 100),
      foot,
    });
  }

  const kind = sceneKind(domain, state.attributes.device_class);
  const part = here !== undefined ? here / 100 : shut ? 0 : 1;
  const slats = state.attributes.current_tilt_position;
  controls.stage = {
    scene: {
      kind,
      closed: kind === 'awning' ? part : 1 - part,
      ...(typeof slats === 'number' ? { tilt: slats / 100 } : {}),
      ...(water ? { water: true } : {}),
    },
    drag: !bars.length && positioned && !pushed && !(risky && !free),
    moves,
    bars,
    figure:
      here !== undefined && positioned
        ? percentOf(here / 100)
        : { value: stateWord(hass, state), unit: '' },
    ...(pushed && !moves.length
      ? {
          hint: text('wall_push_hint', {
            verb: text(water ? 'wall_open_water' : 'wall_open').toLocaleLowerCase(hass.language),
          }),
        }
      : {}),
  };
  // The bars say the figures; a garage that is shut is shut.
  if (bars.length || domain === 'valve' || (risky && !free)) delete controls.stage.figure;
  return controls;
};
