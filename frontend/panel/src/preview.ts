// One page of a screen as the wall draws it, read-only, in the format, the mode and the colour
// of the screen, at the size its place gives it. It is the drawing of the wall itself
// (constitution III): nothing here reads or changes a device, the tiles are drawn and no more.
import { css, html, LitElement, nothing } from 'lit';

import {
  clockText,
  homePhrase,
  lightsPhrase,
  measuresOf,
  openBadge,
  weatherOf,
} from '@zellige/shared/draw/header';
import { geometryOf, pageStyle, type Geometry } from '@zellige/shared/draw/geometry';
import '@zellige/shared/draw/page';
import type { PageDots, PageHead } from '@zellige/shared/draw/page';
import { homePageOf, type WallPage, windowsOf } from '@zellige/shared/draw/pages';
import { pageStyles } from '@zellige/shared/draw/styles';
import { formatOf } from '@zellige/shared/formats';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Layout, Rooms, Screen } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';
import { colorOf, isDark, themeTokens } from '@zellige/shared/theme';

import { styleOf } from './tokens';

/** The width before the first measure, and where nothing can be measured: a thumbnail. */
const FIRST_WIDTH = 201.6;

export class ZelligeEdPreview extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    rooms: { attribute: false },
    layout: { attribute: false },
    screen: { attribute: false },
    index: { attribute: false },
    home: { attribute: false },
    windowAt: { attribute: false },
    width: { state: true },
  };

  // `zellige-page` draws in this tree, which therefore adopts what it is drawn with.
  static override styles = [
    pageStyles,
    css`
      :host {
        display: block;
      }
      .frame {
        position: relative;
        width: 100%;
        overflow: hidden;
        border-radius: var(--ed-frame-radius, 12px);
        background: var(--paper);
        color: var(--ink);
        pointer-events: none;
      }
      .page {
        position: absolute;
        top: 0;
        left: 0;
        transform-origin: 0 0;
        font-family: Onest, system-ui, Roboto, sans-serif;
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare rooms?: Rooms;

  declare layout?: Layout;

  declare screen?: Screen;

  /** Which page of the screen, from 0. */
  declare index?: number;

  /**
   * Draws the page « Maison » of the screen instead of one of its pages: the tiles are those of
   * the page `index` of `screen`, the weather is the one the page chose.
   */
  declare home?: { weather: string | null } | undefined;

  /** Which window of that page, from 0: an adaptive one may take several. */
  declare windowAt?: number;

  declare private width: number;

  private resizes: ResizeObserver | undefined;

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.width = FIRST_WIDTH;
  }

  override connectedCallback() {
    super.connectedCallback();
    this.resizes = new ResizeObserver(() => this.measure());
    this.resizes.observe(this);
  }

  override disconnectedCallback() {
    this.resizes?.disconnect();
    super.disconnectedCallback();
  }

  protected override render() {
    const { screen, layout } = this;
    if (!screen || !layout) return nothing;
    const at = this.index ?? 0;
    const tiles = screen.pages[at]?.tiles ?? [];
    const { home } = this;
    const box = geometryOf(formatOf(screen));
    const windows = home
      ? [homePageOf(screen, { weather: home.weather, tiles }, box)]
      : this.windowsAt(screen, at, box);
    const shown = Math.min(this.windowAt ?? 0, windows.length - 1);
    const page = windows[shown]!;
    const tokens = themeTokens(
      isDark(screen.mode, this.hass?.states),
      colorOf(screen, layout.settings),
    );
    const time = clockText(this.hass, new Date());
    const head: PageHead = home
      ? {
          name: this.text('wall_home'),
          phrase: homePhrase(this.hass, this.rooms, this.text),
          time,
          extras: {
            weather: weatherOf(this.hass, home.weather ?? this.rooms?.weather[0]),
            back: {
              name: screen.name,
              label: this.text('wall_back_to', { name: screen.name }),
              go: () => undefined,
            },
          },
        }
      : {
          name: screen.name,
          phrase: lightsPhrase(this.hass?.states, this.rooms, screen.area_id, this.text),
          time,
          extras: {
            measures: measuresOf(this.hass, screen.header),
            badge: openBadge(this.hass?.states, this.rooms, screen.area_id, this.text),
          },
        };
    // Where the page stands among the others, as the dots at the foot of the wall say it.
    const sizes = home ? [1] : screen.pages.map((_, i) => this.windowsAt(screen, i, box).length);
    const count = sizes.reduce((sum, one) => sum + one, 0);
    const index = home ? 0 : sizes.slice(0, at).reduce((sum, one) => sum + one, shown);
    const dots: PageDots | undefined =
      count > 1
        ? { count, index, label: this.text('wall_page_of', { page: index + 1, total: count }) }
        : undefined;
    // Inert as well as hidden: the drawing holds buttons of the wall, which the keys must not
    // reach from here.
    const frame = `${styleOf(tokens)};aspect-ratio:${box.width} / ${box.height}`;
    const place = `width:${box.width}px;height:${box.height}px;transform:scale(${this.width / box.width})`;
    return html`<div class="frame" inert aria-hidden="true" style=${frame}>
      <div class="page" style=${place}>
        <zellige-page
          style=${pageStyle(box)}
          .hass=${this.hass}
          .localize=${this.localize}
          .rooms=${this.rooms}
          .screens=${layout.screens}
          .page=${page}
          .head=${head}
          .dots=${dots}
          .readonly=${true}
          .box=${box}
        ></zellige-page>
      </div>
    </div>`;
  }

  /** The windows the page `at` of the screen takes: one on a grid, more on an adaptive screen. */
  private windowsAt(screen: Screen, at: number, box: Geometry): WallPage[] {
    const tiles = screen.pages[at]?.tiles ?? [];
    return windowsOf({ key: `${screen.id}:${at}`, kind: 'screen', screen, tiles }, box);
  }

  private measure() {
    const { width } = this.getBoundingClientRect();
    if (width > 0) this.width = width;
  }
}

// The same file can be loaded twice on one page (B-11).
if (!customElements.get('zellige-ed-preview')) {
  customElements.define('zellige-ed-preview', ZelligeEdPreview);
}
