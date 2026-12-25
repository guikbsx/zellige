// The full screens of the vacuum and the lawn mower: what they are doing, large, the orders
// they declare, the power of the vacuum, and the rooms it cleans (specs/008, FR-010).
import { html, nothing } from 'lit';

import {
  MOWER_DOCK,
  MOWER_PAUSE,
  MOWER_START,
  MOWER_STOP,
  order,
  VACUUM_CLEAN_AREA,
  VACUUM_CLEAN_SPOT,
  VACUUM_FAN_SPEED,
  VACUUM_LOCATE,
  VACUUM_PAUSE,
  VACUUM_RETURN_HOME,
  VACUUM_START,
  VACUUM_STOP,
} from '@zellige/shared/draw/templates/robot';
import { number, stateWord } from '@zellige/shared/draw/templates/types';

import type { Command } from '../commands';
import { touch } from '../touch';
import { battery, icon, key, type Level, type Panel, type PanelHost } from './panel';

interface Order {
  label: string;
  icon?: string;
  command: Command;
}

/** A press of the robot that leaves its state as it is: it rings, it cleans a corner. */
const nudge = (entityId: string, service: string): Command => ({
  entityId,
  domain: 'vacuum',
  service,
  expected: {},
  done: () => true,
});

function layout(
  host: PanelHost,
  symbol: string,
  main: Order[],
  others: Order[],
  below: unknown = nothing,
) {
  const drawn = (orders: Order[], first = false) =>
    orders.map(({ label, icon: drawing, command }, index) =>
      key({
        label,
        ...(drawing ? { icon: drawing } : {}),
        look: 'pill',
        on: first && index === 0,
        run: () => host.send(command),
      }),
    );
  return html`<div class="robot">
    <span class="mark" aria-hidden="true">${icon(symbol)}</span>
    <p class="word">${stateWord(host.hass, host.state)}</p>
    ${main.length ? html`<div class="orders">${drawn(main, true)}</div>` : nothing}
    ${others.length ? html`<div class="orders small">${drawn(others)}</div>` : nothing} ${below}
  </div>`;
}

/** The rooms to clean, numbered in the order they were touched. */
function roomPicker(host: PanelHost, known: string[]): Level {
  const { text, picked, entityId } = host;
  const name = (id: string) => host.rooms.find((room) => room.id === id)?.name ?? id;
  const chosen = picked.filter((id) => known.indexOf(id) >= 0);
  return {
    title: text('wall_choose_rooms'),
    body: html`<div class="rows-of">
      <div class="names two tall" data-list="rooms">
        ${known.map((id) => {
          const at = chosen.indexOf(id);
          const on = at >= 0;
          return html`<button
            type="button"
            class=${on ? 'pill on' : 'pill'}
            aria-pressed=${String(on)}
            data-room=${id}
            ${touch(() => ({
              tap: () => host.pick(on ? chosen.filter((one) => one !== id) : [...chosen, id]),
            }))}
          >
            <span>${name(id)}</span>${
              on ? html`<small>${text('wall_room_number', { number: at + 1 })}</small>` : nothing
            }
          </button>`;
        })}
      </div>
      ${
        chosen.length
          ? key({
              label: text(chosen.length === 1 ? 'wall_clean_one' : 'wall_clean_many', {
                count: chosen.length,
              }),
              look: 'pill',
              on: true,
              run: () => {
                host.send(
                  order(entityId, 'vacuum', 'clean_area', ['cleaning'], {
                    cleaning_area_id: chosen,
                  }),
                );
                host.open(undefined);
              },
            })
          : nothing
      }
    </div>`,
  };
}

export function vacuumPanel(host: PanelHost): Panel {
  const { state, entityId, text, hass, cleans } = host;
  const supported = number(state.attributes.supported_features, 0);
  const send = (service: string, wanted: string[]) => order(entityId, 'vacuum', service, wanted);
  const main: Order[] = [];
  const others: Order[] = [];
  const cleaning = state.state === 'cleaning';
  if (cleaning && supported & VACUUM_PAUSE) {
    main.push({
      label: text('wall_pause'),
      icon: 'media-pause',
      command: send('pause', ['paused']),
    });
  } else if (!cleaning && supported & VACUUM_START) {
    main.push({
      label: text('wall_start'),
      icon: 'media-play',
      command: send('start', ['cleaning']),
    });
  }
  if (supported & VACUUM_RETURN_HOME) {
    main.push({
      label: text('wall_back_home'),
      icon: 'home',
      command: send('return_to_base', ['returning', 'docked']),
    });
  }
  if (supported & VACUUM_STOP) {
    others.push({
      label: text('wall_stop'),
      icon: 'media-stop',
      command: send('stop', ['idle', 'docked']),
    });
  }
  if (supported & VACUUM_CLEAN_SPOT) {
    others.push({ label: text('wall_spot'), command: nudge(entityId, 'clean_spot') });
  }
  if (supported & VACUUM_LOCATE) {
    others.push({ label: text('wall_locate'), command: nudge(entityId, 'locate') });
  }
  const speeds = (state.attributes.fan_speed_list ?? []) as string[];
  const power =
    supported & VACUUM_FAN_SPEED && speeds.length
      ? html`<span class="over">${text('wall_power')}</span>
          <div class="names four" data-list="fan">
            ${speeds.map((speed) =>
              host.pill({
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
              }),
            )}
          </div>`
      : nothing;
  // Only where Home Assistant knows how: the vacuum is set up for these rooms.
  const known = supported & VACUUM_CLEAN_AREA ? (cleans ?? []) : [];
  const charge = battery(host);
  return {
    subtitle: charge ? text('wall_battery', { value: charge }) : '',
    power: false,
    level: host.level === 'rooms' && known.length ? roomPicker(host, known) : undefined,
    actions: known.length
      ? key({
          label: text('wall_clean_rooms'),
          icon: 'ui-grid',
          look: 'pill',
          run: () => {
            // The room of the page is picked already; touching it again takes it off.
            if (!host.picked.length && host.area && known.indexOf(host.area) >= 0) {
              host.pick([host.area]);
            }
            host.open('rooms');
          },
        })
      : nothing,
    body: layout(host, 'vacuum', main, others, power),
  };
}

export function mowerPanel(host: PanelHost): Panel {
  const { state, entityId, text } = host;
  const supported = number(state.attributes.supported_features, 0);
  const send = (service: string, wanted: string[]) =>
    order(entityId, 'lawn_mower', service, wanted);
  const main: Order[] = [];
  const others: Order[] = [];
  const mowing = state.state === 'mowing';
  if (mowing && supported & MOWER_PAUSE) {
    main.push({
      label: text('wall_pause'),
      icon: 'media-pause',
      command: send('pause', ['paused']),
    });
  } else if (!mowing && supported & MOWER_START) {
    main.push({
      label: text('wall_mow'),
      icon: 'media-play',
      command: send('start_mowing', ['mowing']),
    });
  }
  if (supported & MOWER_DOCK) {
    main.push({
      label: text('wall_back_home'),
      icon: 'home',
      command: send('dock', ['returning', 'docked']),
    });
  }
  if (supported & MOWER_STOP) {
    others.push({
      label: text('wall_stop'),
      icon: 'media-stop',
      command: send('stop', ['idle', 'docked']),
    });
  }
  const charge = battery(host);
  return {
    subtitle: charge ? text('wall_battery', { value: charge }) : '',
    power: false,
    body: layout(host, 'lawn-mower', main, others),
  };
}
