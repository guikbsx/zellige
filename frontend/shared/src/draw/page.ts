// One page of a screen: its header, its grid and, when asked, its dots. The wall
// draws the pages of the screen of a panel with it, the editor draws its preview with it: the
// same code, so that what is seen in one is what is seen on the other (constitution III).
import { html, LitElement, nothing } from 'lit';
import { repeat } from 'lit/directives/repeat.js';

import { formatOf, SPANS } from '../formats';
import type { Hass, Localize } from '../hass';
import { roomsOf, type PlacedTile, type Rooms, type Screen, type Tile } from '../layout';
import type { Sender } from './commands';
import { type Geometry, geometryOf, gridStyle, largeHeight } from './geometry';
import { type Extras, fitHeader, header } from './header';
import { listen } from './gestures';
import { keyOf, type WallPage } from './pages';
import { roomName, type Scope, scopeOfRooms } from './rooms';
import { lightsOffKey } from './templates/lights-off';
import type { ZelligeTile } from './tile';
import './tile';

/** What the header says: the name, the line under it, the time, and what stands beside them. */
export interface PageHead {
  name: string;
  phrase: string;
  time: string;
  extras?: Extras;
  /** Held on the name of the page: the wall brings back the list of screens. */
  hold?: (() => void) | undefined;
}

/** Which page of how many, to draw the dots of. */
export interface PageDots {
  count: number;
  /** The first page in sight, from 0. */
  index: number;
  /** How many pages are in sight at once. */
  seen?: number;
  label: string;
}

/**
 * The name of a room: held, it brings the list of screens back (FR-026). Listens to each of
 * `titles` once, and lets go of those that are no longer there.
 */
export function holdTitles(
  held: Map<Element, () => void>,
  titles: Element[],
  hold: () => void,
): void {
  held.forEach((stop, element) => {
    if (titles.indexOf(element) >= 0) return;
    stop();
    held.delete(element);
  });
  for (const element of titles) {
    if (held.has(element)) continue;
    held.set(
      element,
      listen(element as HTMLElement, () => ({ tap: () => {}, press: () => {}, hold })),
    );
  }
}

/** What a tile waits under: its device, or the key of « Tout éteindre ». */
// A device waits under its entity; « Tout éteindre » under a key of its own, so that the
// one of a room does not say « Sending… » when the one of the house was pressed.
export const pendingKey = (page: WallPage, tile: Tile) =>
  tile.entity_id ?? (tile.kind === 'lights_off' ? lightsOffKey(keyOf(page, tile)) : '');

const SCOPES = new Map<string, Scope>();

/**
 * Where the tiles of a page stand, for what « Tout éteindre » turns off. The same object each
 * time: a tile is redrawn when what it is given changes.
 */
export function scopeOf(page: WallPage): Scope {
  const areas = page.kind === 'home' ? undefined : roomsOf(page.screen);
  const key = areas === undefined ? 'house' : `rooms ${areas.join(' ')}`;
  let scope = SCOPES.get(key);
  if (!scope) {
    // The tile of 0.3.0 on a screen without a room keeps turning nothing off.
    if (areas === undefined) scope = { kind: 'house' };
    else scope = areas.length > 0 ? scopeOfRooms(areas) : { kind: 'room', area: null };
    SCOPES.set(key, scope);
  }
  return scope;
}

const PLACE = [
  'format',
  'width',
  'height',
  'columns',
  'rows',
  'left',
  'top',
  'gapX',
  'gapY',
] as const;

export const drawDots = ({ count, index, seen = 1, label }: PageDots) =>
  html`<div class="dots" role="img" aria-label=${label}>
    ${Array.from(
      { length: count },
      (_, at) => html`<span class=${at >= index && at < index + seen ? 'dot on' : 'dot'}></span>`,
    )}
  </div>`;

/**
 * It is drawn in the tree of whatever holds it, not in a tree of its own: the holder reads
 * and styles what the page draws, and adopts `pageStyles` for it. The events of its tiles
 * (`zellige-open`: a tile asks for its full screen, `zellige-visit`: the tile of a room asks
 * for it) rise through it.
 *
 * Given `readonly`, nothing is sent and nothing is heard: the tiles are drawn and no more.
 */
export class ZelligePage extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    rooms: { attribute: false },
    screens: { attribute: false },
    page: { attribute: false },
    head: { attribute: false },
    dots: { attribute: false },
    readonly: { attribute: false },
    commands: { attribute: false },
    revision: { attribute: false },
    box: {
      attribute: false,
      // A holder works its geometry out anew at each drawing: only a change of place counts.
      hasChanged: (next?: Geometry, before?: Geometry) =>
        PLACE.some((key) => next?.[key] !== before?.[key]),
    },
  };

  declare hass?: Hass;

  declare localize?: Localize | undefined;

  declare rooms?: Rooms | undefined;

  /** For the tile of a room: the screens there are. */
  declare screens?: Screen[] | undefined;

  declare page?: WallPage;

  declare head?: PageHead | undefined;

  declare dots?: PageDots | undefined;

  declare readonly?: boolean;

  /** Where the commands on their way are; not read when `readonly`. */
  declare commands?: Sender | undefined;

  /** Goes with `commands.revision`: what is pending is asked for again when it changes. */
  declare revision?: number;

  /**
   * Where the grid stands (`geometryOf`); without it, the page of the format of its screen at
   * its smallest. Whoever holds the page gives it its size, with `pageStyle`.
   */
  declare box?: Geometry | undefined;

  override createRenderRoot() {
    return this;
  }

  /** The name of the page, where a long press is heard. */
  private readonly held = new Map<Element, () => void>();

  override connectedCallback() {
    super.connectedCallback();
    this.classList.add('page');
    // Back in the page after having left it: its listeners were given back.
    if (this.hasUpdated) this.listenToTitle();
  }

  override disconnectedCallback() {
    this.held.forEach((stop) => stop());
    this.held.clear();
    super.disconnectedCallback();
  }

  protected override updated(changed: Map<PropertyKey, unknown>) {
    // Wider tiles leave more room to their figures, which were fitted to the old width.
    if (changed.has('box')) {
      this.querySelectorAll<ZelligeTile>('zellige-tile').forEach((tile) => tile.refit?.());
    }
    // Not `forEach(fitHeader)`, which would hand the rank of the header as « again ».
    this.querySelectorAll('header').forEach((header) => fitHeader(header, changed.has('box')));
    this.listenToTitle();
  }

  private listenToTitle() {
    const named = this.head?.hold && this.isConnected;
    const titles = named ? Array.from(this.querySelectorAll('header .title')) : [];
    holdTitles(this.held, titles, () => this.head?.hold?.());
  }

  protected override render() {
    const { page, head } = this;
    if (!page) return nothing;
    const box = this.box ?? geometryOf(formatOf(page.screen));
    const room = page.kind === 'screen';
    return html`${head ? header(head.name, head.phrase, head.time, head.extras, room) : nothing}
      <div class="grid" style=${gridStyle(box) ?? nothing}>
        ${repeat(
          page.tiles,
          (tile) => keyOf(page, tile),
          (tile) => this.renderTile(page, tile, box),
        )}
      </div>
      ${this.dots ? drawDots(this.dots) : nothing}`;
  }

  private renderTile(page: WallPage, tile: PlacedTile, box: Geometry) {
    const { cols, rows } = SPANS[tile.size];
    const device = tile.kind === 'entity';
    const sender = this.readonly ? undefined : this.commands;
    const key = pendingKey(page, tile);
    // A screen of one room need not say its name again on each device; several must (FR-011).
    const areas = roomsOf(page.screen);
    const room =
      device && page.kind === 'screen' && areas.length === 1
        ? roomName(this.rooms, areas[0])
        : undefined;
    return html`<zellige-tile
      style="grid-column:${tile.col + 1} / span ${cols};grid-row:${tile.row + 1} / span ${rows}"
      .inner=${tile.size === 'large' ? largeHeight(box.gapY) : undefined}
      .hass=${this.hass}
      .tile=${tile}
      .readonly=${this.readonly}
      .commands=${sender}
      .pending=${sender?.pending(key)}
      .waitKey=${tile.kind === 'lights_off' ? key : undefined}
      .localize=${this.localize}
      .target=${
        tile.kind === 'screen'
          ? this.screens?.find((other) => other.id === tile.screen_id)
          : undefined
      }
      .rooms=${device ? undefined : this.rooms}
      .scope=${tile.kind === 'lights_off' ? scopeOf(page) : undefined}
      .room=${room}
    ></zellige-tile>`;
  }
}

// The same file can be loaded twice on one page (B-11).
if (!customElements.get('zellige-page')) {
  customElements.define('zellige-page', ZelligePage);
}
