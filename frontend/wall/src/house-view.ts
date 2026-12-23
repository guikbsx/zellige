// The two ways « Maison » is drawn (specs/006-home-screens, FR-022 and FR-023): a card per room,
// turned through sideways, on the square panel; sections that scroll everywhere else.
import { html, nothing } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import type { Command } from '@zellige/shared/draw/commands';
import { turnOff, turnOn } from '@zellige/shared/draw/row';
import { STATUS_TEXT } from '@zellige/shared/draw/shown';
import type { ZelligeTile } from '@zellige/shared/draw/tile';
import { touch } from '@zellige/shared/draw/touch';
import type { Hass, Localize } from '@zellige/shared/hass';
import { iconBody } from '@zellige/shared/icons';
import type { Rooms, Tile } from '@zellige/shared/layout';
import type { Say } from '@zellige/shared/strings';
import type { HomeDevice, HomeRoom } from '@zellige/shared/websocket/home-subscribe';

import type { Commands } from './commands';
import { lightsOf, linesOf, temperatureOf } from './house';

/** What the cards and the sections read and do. */
export interface House {
  hass: Hass | undefined;
  rooms: Rooms | undefined;
  localize: Localize | undefined;
  text: Say;
  commands: Commands;
  /** Shows a room (FR-024). */
  open: (area: string) => void;
  /** The full screen of a device of a section. */
  sheet: (area: string, tile: ZelligeTile) => void;
}

/** Under what the lights of a card wait. */
export const lightsKey = (area: string) => `zellige:house-lights ${area}`;

/** What a press on the lights of a room runs: off when one is on, else all on. */
export function lightsCommand(house: House, area: string): Command | undefined {
  const { on, off } = lightsOf(house.hass, house.rooms, area);
  if (on.length > 0) return turnOff(on, lightsKey(area));
  return off.length > 0 ? turnOn(off, lightsKey(area)) : undefined;
}

const icon = (name: string) => html`<svg viewBox="0 0 24 24">${unsafeSVG(iconBody(name))}</svg>`;

const spoken = (parts: string[]) => parts.filter(Boolean).join(', ');

function card(house: House, room: HomeRoom) {
  const { text } = house;
  const temperature = temperatureOf(house.hass, room.temperature);
  const { all, on } = lightsOf(house.hass, house.rooms, room.area_id);
  const lines = linesOf(house.hass, house.rooms, room, text).slice(0, 2);
  const status = house.commands.pending(lightsKey(room.area_id))?.status;
  const count = on.length;
  const words = status
    ? text(STATUS_TEXT[status])
    : count > 0
      ? `${count} ${text(count === 1 ? 'wall_on_one' : 'wall_on_many')}`
      : text('wall_room_dark');
  const label = spoken([
    text('wall_open_room', { name: room.name }),
    temperature,
    ...lines.map((line) => line.words),
  ]);
  return html`<div class="card">
    <button
      type="button"
      class="open"
      aria-label=${label}
      ${touch(() => ({ tap: () => house.open(room.area_id) }))}
    ></button>
    <span class="card-head" aria-hidden="true">
      <span class="card-name">${room.name}</span>
      <span class="card-temp">${temperature}${icon('ui-chevron')}</span>
    </span>
    <span class="card-body">
      ${
        all.length > 0
          ? html`<button
              type="button"
              class=${count > 0 ? 'lights on' : 'lights'}
              aria-label=${`${room.name}: ${words}`}
              aria-pressed=${String(count > 0)}
              ${touch(() => ({
                tap: () => {
                  const command = lightsCommand(house, room.area_id);
                  if (command && house.hass) house.commands.send(house.hass, command);
                },
              }))}
            >
              ${icon('light-bulb')}<span>${words}</span>
            </button>`
          : nothing
      }
      ${lines.map(
        (line) =>
          html`<span class=${line.warning ? 'line warning' : 'line'} aria-hidden="true"
            >${icon(line.icon)}<span>${line.words}</span></span
          >`,
      )}
    </span>
  </div>`;
}

/** The cards of one page of « Maison », at most four (two by two). */
export const CARDS = 4;

export const cards = (house: House, rooms: HomeRoom[], style: string) =>
  html`<div class="cards" style=${style}>
    ${repeat(
      rooms,
      (room) => room.area_id,
      (room) => card(house, room),
    )}
  </div>`;

const TILES = new WeakMap<HomeDevice, Tile>();

/** The tile of a device of « Maison »: the same object each time, so it is redrawn for nothing. */
export function tileOfDevice(device: HomeDevice): Tile {
  let tile = TILES.get(device);
  if (!tile) {
    tile = { kind: 'entity', entity_id: device.entity_id, size: device.size };
    TILES.set(device, tile);
  }
  return tile;
}

export interface Grid {
  columns: number;
  cell: number;
  /** The margin on each side, and the width between. */
  margin: number;
  content: number;
}

/** The squares of the mockups, as many as hold, then a little larger to fill the width. */
export function sectionGrid(width: number): Grid {
  const margin = width >= 700 ? 28 : 17;
  const content = width - 2 * margin;
  const columns = Math.max(2, Math.floor((content + 10) / 114));
  const cell = Math.floor((content - (columns - 1) * 10) / columns);
  return { columns, cell, margin, content };
}

function section(house: House, room: HomeRoom, grid: Grid) {
  const temperature = temperatureOf(house.hass, room.temperature);
  const warning = linesOf(house.hass, house.rooms, room, house.text).find((line) => line.warning);
  const label = spoken([
    house.text('wall_open_room', { name: room.name }),
    temperature,
    warning?.words ?? '',
  ]);
  return html`<section class="room-section">
    <h2>
      <button
        type="button"
        class="room-title"
        aria-label=${label}
        ${touch(() => ({ tap: () => house.open(room.area_id) }))}
      >
        <span class="room-name">${room.name}</span>
        <span class="room-temp">${temperature}</span>
        <span class="room-warning">${warning?.words ?? ''}</span>
        ${icon('ui-chevron')}
      </button>
    </h2>
    <div
      class="room-tiles"
      style="grid-template-columns:repeat(${grid.columns},${grid.cell}px);grid-auto-rows:${grid.cell}px"
      @zellige-open=${(event: Event) => house.sheet(room.area_id, event.target as ZelligeTile)}
    >
      ${repeat(
        room.devices,
        (device) => device.entity_id,
        (device) =>
          html`<zellige-tile
            scrolls
            data-entity=${device.entity_id}
            style=${device.size === 'medium' ? 'grid-column:span 2' : ''}
            .tile=${tileOfDevice(device)}
            .hass=${house.hass}
            .commands=${house.commands}
            .pending=${house.commands.pending(device.entity_id)}
            .localize=${house.localize}
            .room=${room.name}
          ></zellige-tile>`,
      )}
    </div>
  </section>`;
}

/** The rooms one after the other, under what `top` holds: the header and the row of « Maison ». */
export const sections = (house: House, rooms: HomeRoom[], grid: Grid, top: unknown) =>
  html`<div class="sections" style="--margin:${grid.margin}px">
    ${top}
    ${repeat(
      rooms,
      (room) => room.area_id,
      (room) => section(house, room, grid),
    )}
  </div>`;
