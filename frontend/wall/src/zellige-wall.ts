// The wall: the screen of this panel, on a page of 480 × 480 scaled to the room
// it is given (research.md, R14).
import { html, LitElement, nothing, type PropertyValues } from 'lit';
import { repeat } from 'lit/directives/repeat.js';

import type { Hass, Localize, PanelInfo } from '@zellige/shared/hass';
import type { Layout, Rooms, Screen, Tile } from '@zellige/shared/layout';
import { loadStrings, text, type TextKey } from '@zellige/shared/strings';
import { Subscription } from '@zellige/shared/subscription';
import { DEFAULT_COLOR, isDark, themeTokens } from '@zellige/shared/theme';
import { LAYOUT_SUBSCRIBE, type LayoutEvent } from '@zellige/shared/websocket/layout-subscribe';
import { ROOMS_SUBSCRIBE } from '@zellige/shared/websocket/rooms-subscribe';

import { Commands } from './commands';
import { Link, lostCard } from './connection';
import { clockText, header, lightsPhrase } from './header';
import { listen } from './gestures';
import { ScreenMemory } from './memory';
import type { Frame } from './sheets/sheet';
import './sheets/sheet';
import { wallStyles } from './styles';
import './tile';
import { choices } from './waiting';

const PAGE = 480;

/** One tile of one screen: the same place, size and device. */
const keyOf = (screen: Screen, tile: Tile) =>
  `${screen.id} ${tile.col} ${tile.row} ${tile.size} ${tile.entity_id}`;

export class ZelligeWall extends LitElement {
  static override properties = {
    hass: { attribute: false },
    narrow: { attribute: false },
    route: { attribute: false },
    panel: { attribute: false },
    layout: { state: true },
    rooms: { state: true },
    localize: { state: true },
    now: { state: true },
    scale: { state: true },
    open: { state: true },
    retrying: { state: true },
    picking: { state: true },
  };

  static override styles = wallStyles;

  declare hass?: Hass;

  declare narrow?: boolean;

  declare route?: unknown;

  declare panel?: PanelInfo;

  declare private layout: Layout | undefined;

  declare private rooms: Rooms | undefined;

  declare private localize: Localize | undefined;

  declare private now: Date;

  declare private scale: number;

  /** A new attempt to connect was asked for a moment ago. */
  declare private retrying: boolean;

  /** The list of screens is shown, to give this panel another one. */
  declare private picking: boolean;

  /** The tile whose full screen is shown, and where it stands. */
  declare private open: { key: string; from: Frame } | undefined;

  private language: string | undefined;

  private theme = '';

  private clock: ReturnType<typeof setTimeout> | undefined;

  private resizes: ResizeObserver | undefined;

  private readonly commands = new Commands(() => this.requestUpdate());

  private readonly link = new Link();

  private readonly memory = new ScreenMemory();

  /** The name of the room, where a long press brings the list back. */
  private held: { element: Element; stop: () => void } | undefined;

  private retried: ReturnType<typeof setTimeout> | undefined;

  private readonly layoutFeed = new Subscription<LayoutEvent>(LAYOUT_SUBSCRIBE, (event) => {
    this.layout = event.layout;
  });

  private readonly roomsFeed = new Subscription<Rooms>(ROOMS_SUBSCRIBE, (rooms) => {
    this.rooms = rooms;
  });

  private readonly measure = () => {
    const { width, height } = this.getBoundingClientRect();
    const scale = Math.min(width, height) / PAGE;
    if (scale > 0) this.scale = scale;
  };

  override connectedCallback() {
    super.connectedCallback();
    this.scale ??= 1;
    this.retrying = false;
    this.picking = false;
    this.tick();
    this.follow();
    window.addEventListener('resize', this.measure);
    if (window.ResizeObserver) {
      this.resizes = new ResizeObserver(this.measure);
      this.resizes.observe(this);
    }
  }

  override disconnectedCallback() {
    this.layoutFeed.stop();
    this.roomsFeed.stop();
    this.commands.clear();
    clearTimeout(this.clock);
    clearTimeout(this.retried);
    this.held?.stop();
    this.held = undefined;
    window.removeEventListener('resize', this.measure);
    this.resizes?.disconnect();
    super.disconnectedCallback();
  }

  protected override willUpdate(changed: PropertyValues) {
    if (changed.has('hass')) {
      // What was asked cannot be answered any more: the last real state shows.
      if (this.link.update(this.hass)) this.commands.clear();
      this.follow();
      void this.loadTexts();
    }
    // A full screen whose tile has left the screen closes.
    if (changed.has('layout') && this.open && !this.openTile()) this.open = undefined;
  }

  protected override updated() {
    this.paint();
    this.listenToTitle();
    if (this.hass?.language) document.documentElement.lang = this.hass.language;
  }

  protected override render() {
    return html`<div
      class=${this.link.lostAt ? 'stage offline' : 'stage'}
      style="transform:scale(${this.scale})"
    >
      ${this.renderPage()}
      ${lostCard(
        this.hass,
        this.link,
        this.retrying,
        (key) => this.text(key),
        () => this.retry(),
      )}
    </div>`;
  }

  private renderPage() {
    // Nothing until the screens arrive: the paper, not a message that flashes.
    if (!this.layout) return nothing;
    const screen = this.picking ? undefined : this.screen();
    if (!screen) return this.renderWaiting();
    const phrase = lightsPhrase(this.hass?.states, this.rooms, screen.area_id, (key) =>
      this.text(key),
    );
    return html`${header(screen.name, phrase, clockText(this.hass, this.now))}
      <div class="grid">
        ${repeat(
          screen.pages[0]!.tiles,
          (tile) => keyOf(screen, tile),
          (tile) => this.renderTile(screen, tile),
        )}
      </div>
      ${this.renderSheet()}`;
  }

  // No screen yet, none left, or another one to give: the list of the screens.
  private renderWaiting() {
    const screens = this.layout?.screens ?? [];
    const none = screens.length === 0;
    return html`${header(
      this.text(none ? 'wall_none_title' : 'wall_choose_title'),
      this.text(none ? 'wall_none_hint' : 'wall_choose_hint'),
      clockText(this.hass, this.now),
    )}
    ${
      none
        ? html`<p class="waiting">${this.text('wall_no_screen')}</p>`
        : choices(
            screens,
            this.screen()?.id,
            (id) => this.choose(id),
            this.text('wall_choose_title'),
          )
    }`;
  }

  private choose(id: string) {
    this.memory.write(id);
    this.picking = false;
    this.open = undefined;
    // The memory is not reactive.
    this.requestUpdate();
  }

  // The name of the room: held, it brings the list of screens back (FR-026).
  private listenToTitle() {
    const element = this.renderRoot.querySelector('header .title');
    if (element === this.held?.element) return;
    this.held?.stop();
    this.held = undefined;
    if (!element || this.picking) return;
    this.held = {
      element,
      stop: listen(element as HTMLElement, () => ({
        tap: () => {},
        press: () => {},
        hold: () => {
          this.open = undefined;
          this.picking = true;
        },
      })),
    };
  }

  private renderTile(screen: Screen, tile: Tile) {
    const columns = tile.size === 'small' ? 1 : 2;
    const rows = tile.size === 'large' ? 2 : 1;
    return html`<zellige-tile
      style="grid-column:${tile.col + 1} / span ${columns};grid-row:${tile.row + 1} / span ${rows}"
      .hass=${this.hass}
      .tile=${tile}
      .commands=${this.commands}
      .pending=${this.commands.pending(tile.entity_id ?? '')}
      .localize=${this.localize}
      .label=${this.layout?.screens.find((other) => other.id === tile.screen_id)?.name}
      @zellige-open=${(event: Event) =>
        this.openSheet(keyOf(screen, tile), event.currentTarget as HTMLElement, tile)}
    ></zellige-tile>`;
  }

  private renderSheet() {
    const tile = this.openTile();
    if (!tile) return nothing;
    return html`<zellige-sheet
      .hass=${this.hass}
      .tile=${tile}
      .from=${this.open!.from}
      .commands=${this.commands}
      .pending=${this.commands.pending(tile.entity_id ?? '')}
      .localize=${this.localize}
      @zellige-closed=${() => (this.open = undefined)}
    ></zellige-sheet>`;
  }

  private openTile(): Tile | undefined {
    const screen = this.screen();
    const key = this.open?.key;
    if (!screen || !key) return undefined;
    return screen.pages[0]!.tiles.find((tile) => keyOf(screen, tile) === key);
  }

  private openSheet(key: string, element: HTMLElement, tile: Tile) {
    if (this.open) return;
    const page = this.renderRoot.querySelector<HTMLElement>('.stage')!.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    // In the measures of the page, which is scaled to its room.
    this.open = {
      key,
      from: {
        x: (box.left - page.left) / this.scale,
        y: (box.top - page.top) / this.scale,
        width: box.width / this.scale,
        height: box.height / this.scale,
        radius: tile.size === 'large' ? 24 : 20,
      },
    };
  }

  private retry() {
    this.link.retry(this.hass);
    this.follow();
    this.retrying = true;
    clearTimeout(this.retried);
    this.retried = setTimeout(() => (this.retrying = false), 3000);
  }

  private screen(): Screen | undefined {
    const screens = this.layout?.screens ?? [];
    const chosen = this.memory.read();
    // Not the first one when it is gone: the panel asks again (FR-026).
    return screens.find((screen) => screen.id === chosen);
  }

  private follow() {
    this.layoutFeed.update(this.hass);
    this.roomsFeed.update(this.hass);
    if (this.hass) this.commands.update(this.hass);
  }

  // The colours live on the host, where the tiles inherit them.
  private paint() {
    const dark = isDark(this.screen()?.mode ?? 'auto', this.hass?.states);
    const color = this.layout?.settings.color ?? DEFAULT_COLOR;
    if (`${dark} ${color}` === this.theme) return;
    this.theme = `${dark} ${color}`;
    for (const [name, value] of Object.entries(themeTokens(dark, color))) {
      this.style.setProperty(name, value);
    }
    if (dark) this.setAttribute('dark', '');
    else this.removeAttribute('dark');
  }

  private tick() {
    this.now = new Date();
    clearTimeout(this.clock);
    // Just after the next minute starts.
    this.clock = setTimeout(() => this.tick(), 60_050 - (Date.now() % 60_000));
  }

  private text(key: TextKey) {
    return text(this.localize, key);
  }

  private async loadTexts() {
    const hass = this.hass;
    const language = hass?.language;
    if (!hass?.loadBackendTranslation || !language || language === this.language) return;
    this.language = language;
    const localize = await loadStrings(hass);
    // A newer language may have been asked for while this one was loading.
    if (this.language === language) this.localize = localize;
  }
}

// The same file can be loaded twice on one page (B-11).
if (!customElements.get('zellige-wall')) {
  customElements.define('zellige-wall', ZelligeWall);
}
