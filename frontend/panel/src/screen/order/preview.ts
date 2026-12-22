// An adaptive screen at one width (specs/004-screen-formats, histoire 3): the pages the wall would
// make of it in a window of that size, one at a time, turned sideways. It is the drawing of the
// wall itself (constitution III), read-only: nothing here reads or changes a device, and nothing
// ever scrolls from top to bottom.
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';

import { onFontLoaded } from '@zellige/shared/draw/fit';
import {
  clockText,
  fitHeader,
  homePhrase,
  lightsPhrase,
  measuresOf,
  openBadge,
  weatherOf,
} from '@zellige/shared/draw/header';
import { geometryOf, pageStyle, type Geometry, type Room } from '@zellige/shared/draw/geometry';
import '@zellige/shared/draw/page';
import type { PageDots, PageHead } from '@zellige/shared/draw/page';
import { homePageOf, pagesOf, type WallPage } from '@zellige/shared/draw/pages';
import { pageStyles } from '@zellige/shared/draw/styles';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Layout, Rooms, Screen } from '@zellige/shared/layout';
import { sayer, type PlainKey } from '@zellige/shared/strings';
import { colorOf, isDark, themeTokens } from '@zellige/shared/theme';

import { iconStyles, iconSvg } from '../../icon';
import { editorStyles } from '../../styles';
import { styleOf } from '../../tokens';

/** The widths the preview is shown at: a phone, a tablet upright, a computer. */
export const DEVICES = [
  { id: 'phone', name: 'editor_order_phone', width: 390, height: 844 },
  { id: 'tablet', name: 'editor_order_tablet', width: 800, height: 1280 },
  { id: 'computer', name: 'editor_order_computer', width: 1280, height: 800 },
] as const satisfies ReadonlyArray<Room & { id: string; name: PlainKey }>;

export type Device = (typeof DEVICES)[number];

/** A finger that goes this far sideways, in pixels, turns the page. */
export const SWIPE = 30;

/** The scale before the first measure, and where nothing can be measured. */
const FIRST_SCALE = 0.25;

export class ZelligeEdOrderPreview extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    rooms: { attribute: false },
    layout: { attribute: false },
    screen: { attribute: false },
    device: { attribute: false },
    anchor: { attribute: false },
    follow: { attribute: false },
    at: { state: true },
    scale: { state: true },
  };

  // `zellige-page` draws in this tree, which therefore adopts what it is drawn with.
  static override styles = [
    pageStyles,
    editorStyles,
    iconStyles,
    css`
      :host {
        display: block;
        min-width: 0;
      }
      .frame {
        position: relative;
        width: 100%;
        /* The height the view allows, said as a width: the frame stays in its shape. */
        max-width: var(--ed-frame-width, none);
        margin: 0 auto;
        overflow: hidden;
        border-radius: 12px;
        background: var(--paper);
        color: var(--ink);
        /* The finger turns the page sideways; up and down it scrolls the editor. */
        touch-action: pan-y;
      }
      .scaler {
        position: absolute;
        top: 0;
        left: 0;
        transform-origin: 0 0;
        font-family: Onest, system-ui, Roboto, sans-serif;
        pointer-events: none;
      }
      .turn {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        min-height: 44px;
        margin-top: 6px;
        font-size: 13px;
      }
      .caption {
        display: flex;
        flex-direction: column;
        align-items: center;
        min-width: 0;
        margin: 0;
        line-height: 1.3;
        white-space: nowrap;
      }
      .count {
        color: var(--ed-muted);
        font-size: 12px;
      }
      .turn button {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        width: 44px;
        height: 44px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-surface);
        cursor: pointer;
      }
      .turn button:disabled {
        opacity: 0.4;
        cursor: default;
      }
      .next svg {
        transform: scaleX(-1);
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare rooms?: Rooms;

  /** The screens and the settings; the page « Maison » is the one being edited. */
  declare layout?: Layout;

  /** The adaptive screen, in the mode that is looked at. */
  declare screen?: Screen;

  declare device?: Device;

  /** What is being edited: the key of a page of the screen (`<id>:<n>`), or `home`. */
  declare anchor?: string;

  /** The rank of the tile in front, which is kept in sight. */
  declare follow?: number | undefined;

  /** The page of the window that is shown. */
  declare private at: number;

  declare private scale: number;

  private windows: WallPage[] = [];

  private box: Geometry = geometryOf('adaptive');

  /** Where the page shown was put last: a turn of the person stays until that changes. */
  private placed = '';

  private resizes: ResizeObserver | undefined;

  private fonts: (() => void) | undefined;

  private readonly text = sayer(() => this.localize);

  private from: { id: number; x: number } | undefined;

  constructor() {
    super();
    this.at = 0;
    this.scale = FIRST_SCALE;
  }

  override connectedCallback() {
    super.connectedCallback();
    this.resizes = new ResizeObserver(() => this.measure());
    this.resizes.observe(this);
    this.fonts = onFontLoaded(this.ownerDocument, () => this.fitName());
  }

  override disconnectedCallback() {
    this.resizes?.disconnect();
    this.fonts?.();
    super.disconnectedCallback();
  }

  protected override willUpdate(changed: PropertyValues) {
    const { screen, layout, device, anchor } = this;
    if (!screen || !layout || !device) return;
    this.box = geometryOf('adaptive', device);
    this.windows = pagesOf(layout, screen, screen, this.box);
    // A page « Maison » with nothing on it is not turned to on the wall, but it is edited.
    if (anchor === 'home' && !this.windows.some((page) => page.kind === 'home')) {
      const home = screen.home ?? { weather: layout.home.weather, tiles: [] };
      this.windows = [...this.windows, homePageOf(screen, home, this.box)];
    }
    const mine = (page: WallPage) => (page.source ?? page.key) === anchor;
    const followed = this.windows.findIndex(
      (page) => mine(page) && page.tiles.some((tile) => tile.rank === this.follow),
    );
    const first = this.windows.findIndex(mine);
    const place = `${anchor} ${device.id} ${this.follow} ${followed}`;
    if (place !== this.placed || changed.has('anchor')) {
      this.placed = place;
      this.at = followed >= 0 ? followed : Math.max(first, 0);
    }
    this.at = Math.min(this.at, this.windows.length - 1);
  }

  protected override render() {
    const { screen, layout, device } = this;
    const page = this.windows[this.at];
    if (!screen || !layout || !device || !page) return nothing;
    const total = this.windows.length;
    const name = this.text(device.name);
    const tokens = themeTokens(
      isDark(screen.mode, this.hass?.states),
      colorOf(screen, layout.settings),
    );
    const dots: PageDots | undefined =
      total > 1
        ? {
            count: total,
            index: this.at,
            label: this.text('wall_page_of', { page: this.at + 1, total }),
          }
        : undefined;
    const { box } = this;
    return html`<div
      role="group"
      aria-label=${this.text('editor_order_preview_of', { device: name })}
    >
      <div
        class="frame"
        style="aspect-ratio:${device.width} / ${device.height};${styleOf(tokens)}"
        @pointerdown=${this.down}
        @pointerup=${this.up}
        @pointercancel=${this.lost}
      >
        <div
          class="scaler"
          inert
          aria-hidden="true"
          style="transform:scale(${box.scale * this.scale})"
        >
          <zellige-page
            style=${pageStyle(box)}
            .box=${box}
            .hass=${this.hass}
            .localize=${this.localize}
            .rooms=${this.rooms}
            .screens=${layout.screens}
            .page=${page}
            .head=${this.headOf(page)}
            .dots=${dots}
            .readonly=${true}
          ></zellige-page>
        </div>
      </div>
      <div class="turn">
        ${total > 1 ? this.arrow('previous', name, this.at === 0, -1) : nothing}
        <p class="caption">
          <span>${name}</span>
          ${
            total > 1
              ? html`<span class="count" role="status">${this.at + 1} / ${total}</span>`
              : nothing
          }
        </p>
        ${total > 1 ? this.arrow('next', name, this.at === total - 1, 1) : nothing}
      </div>
    </div>`;
  }

  private arrow(side: 'previous' | 'next', device: string, off: boolean, by: number) {
    return html`<button
      class=${side}
      type="button"
      aria-label=${this.text(side === 'previous' ? 'editor_order_previous' : 'editor_order_next', {
        device,
      })}
      ?disabled=${off}
      @click=${() => this.turn(by)}
    >
      ${iconSvg('ui-back')}
    </button>`;
  }

  private headOf(page: WallPage): PageHead {
    const { screen } = page;
    const time = clockText(this.hass, new Date());
    if (page.kind === 'home') {
      return {
        name: this.text('wall_home'),
        phrase: homePhrase(this.hass, this.rooms, this.text),
        time,
        extras: {
          weather: weatherOf(this.hass, page.weather ?? this.rooms?.weather[0]),
          back: {
            name: screen.name,
            label: this.text('wall_back_to', { name: screen.name }),
            go: () => undefined,
          },
        },
      };
    }
    return {
      name: screen.name,
      phrase: lightsPhrase(this.hass?.states, this.rooms, screen.area_id, this.text),
      time,
      extras: {
        measures: measuresOf(this.hass, screen.header),
        badge: openBadge(this.hass?.states, this.rooms, screen.area_id, this.text),
      },
    };
  }

  private turn(by: number) {
    this.at = Math.min(Math.max(this.at + by, 0), this.windows.length - 1);
  }

  private readonly down = (event: PointerEvent) => {
    this.from = { id: event.pointerId, x: event.clientX };
  };

  private readonly up = (event: PointerEvent) => {
    const { from } = this;
    this.from = undefined;
    if (!from || from.id !== event.pointerId) return;
    const far = event.clientX - from.x;
    if (Math.abs(far) >= SWIPE) this.turn(far < 0 ? 1 : -1);
  };

  private readonly lost = () => {
    this.from = undefined;
  };

  private measure() {
    const width = this.renderRoot.querySelector('.frame')?.getBoundingClientRect().width;
    if (width && this.device) this.scale = width / this.device.width;
    this.fitName();
  }

  // A name measured while the preview was hidden, or before the font, thought it had the room.
  private fitName() {
    const header = this.renderRoot.querySelector<HTMLElement>('header');
    if (header) fitHeader(header, true);
  }
}

// The same file can be loaded twice on one page (B-11).
if (!customElements.get('zellige-ed-order-preview')) {
  customElements.define('zellige-ed-order-preview', ZelligeEdOrderPreview);
}
