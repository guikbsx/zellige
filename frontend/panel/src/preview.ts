// One page of a screen as the wall draws it, read-only, in the mode of the screen, at the size
// its place gives it. It is the drawing of the wall itself (constitution III): nothing here
// reads or changes a device, the tiles are drawn and no more.
import { css, html, LitElement, nothing } from 'lit';

import {
  clockText,
  homePhrase,
  lightsPhrase,
  measuresOf,
  openBadge,
  weatherOf,
} from '@zellige/shared/draw/header';
import '@zellige/shared/draw/page';
import type { PageDots, PageHead } from '@zellige/shared/draw/page';
import { homePageOf, type WallPage, windowsOf } from '@zellige/shared/draw/pages';
import { pageStyles } from '@zellige/shared/draw/styles';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Layout, Rooms, Screen } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';
import { DEFAULT_COLOR, isDark, themeTokens } from '@zellige/shared/theme';

import { styleOf } from './tokens';

/** What a page is drawn at, in pixels: the wall's panels are 480 across. */
const PAGE = 480;

/** The scale before the first measure, and where nothing can be measured. */
const FIRST_SCALE = 0.42;

export class ZelligeEdPreview extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    rooms: { attribute: false },
    layout: { attribute: false },
    screen: { attribute: false },
    index: { attribute: false },
    home: { attribute: false },
    scale: { state: true },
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
        aspect-ratio: 1 / 1;
        overflow: hidden;
        border-radius: 12px;
        background: var(--paper);
        color: var(--ink);
        pointer-events: none;
      }
      .page {
        position: absolute;
        top: 0;
        left: 0;
        width: ${PAGE}px;
        height: ${PAGE}px;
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

  declare private scale: number;

  private resizes: ResizeObserver | undefined;

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.scale = FIRST_SCALE;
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
    const page: WallPage = home
      ? homePageOf(screen, { weather: home.weather, tiles })
      : windowsOf({ key: `${screen.id}:${at}`, kind: 'screen', screen, tiles })[0]!;
    const tokens = themeTokens(
      isDark(screen.mode, this.hass?.states),
      layout.settings.color || DEFAULT_COLOR,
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
    const count = home ? 1 : screen.pages.length;
    const dots: PageDots | undefined =
      count > 1
        ? { count, index: at, label: this.text('wall_page_of', { page: at + 1, total: count }) }
        : undefined;
    // Inert as well as hidden: the drawing holds buttons of the wall, which the keys must not
    // reach from here.
    return html`<div class="frame" inert aria-hidden="true" style=${styleOf(tokens)}>
      <div class="page" style="transform:scale(${this.scale})">
        <zellige-page
          .hass=${this.hass}
          .localize=${this.localize}
          .rooms=${this.rooms}
          .screens=${layout.screens}
          .page=${page}
          .head=${head}
          .dots=${dots}
          .readonly=${true}
        ></zellige-page>
      </div>
    </div>`;
  }

  private measure() {
    const { width } = this.getBoundingClientRect();
    if (width > 0) this.scale = width / PAGE;
  }
}

// The same file can be loaded twice on one page (B-11).
if (!customElements.get('zellige-ed-preview')) {
  customElements.define('zellige-ed-preview', ZelligeEdPreview);
}
