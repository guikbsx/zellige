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

import { alertPill, alertView } from './alert';
import { Commands } from './commands';
import { Link, lostCard } from './connection';
import { cancelGestures, listen } from './gestures';
import {
  clockText,
  fitHeader,
  header,
  homePhrase,
  lightsPhrase,
  measuresOf,
  openBadge,
  weatherOf,
} from './header';
import { ScreenMemory } from './memory';
import { Spring } from './motion';
import { keyOf, pagesOf, type WallPage } from './pages';
import { swipe } from './pager';
import { activeAlerts, type Alert, type Scope } from './rooms';
import type { Frame } from './sheets/sheet';
import './sheets/sheet';
import { wallStyles } from './styles';
import './tile';
import { LIGHTS_OFF } from './templates/lights-off';
import { nameOf } from './shown';
import { choices } from './waiting';

const PAGE = 480;

/** What a tile waits under: its device, or the key of « Tout éteindre ». */
const pendingKey = (tile: Tile) => tile.entity_id ?? (tile.kind === 'lights_off' ? LIGHTS_OFF : '');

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
    page: { state: true },
    visiting: { state: true },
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

  /** The page in front, counted from 0. */
  declare private page: number;

  /** The screen of another room that this panel is showing, if any. */
  declare private visiting: string | undefined;

  /** The tile whose full screen is shown, and where it stands. */
  declare private open: { key: string; from: Frame } | undefined;

  private language: string | undefined;

  private theme = '';

  private clock: ReturnType<typeof setTimeout> | undefined;

  private resizes: ResizeObserver | undefined;

  private readonly commands = new Commands(() => this.requestUpdate());

  private readonly link = new Link();

  private readonly memory = new ScreenMemory();

  /** Where the pages stand, in pages: 1.5 is half way from the second to the third. */
  private readonly slide = new Spring(0, () => this.requestUpdate());

  private swiping: (() => void) | undefined;

  private readonly scopes = new Map<string, Scope>();

  /** The detectors whose alert was dismissed and that are still going off. */
  private readonly seen = new Set<string>();

  private alerting = false;

  /** The name of each room, where a long press brings the list back. */
  private readonly held = new Map<Element, () => void>();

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
    this.page = 0;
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
    this.held.forEach((stop) => stop());
    this.held.clear();
    this.swiping?.();
    this.swiping = undefined;
    this.slide.stop();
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
    if (
      changed.has('layout') &&
      this.visiting &&
      !this.layout?.screens.some((s) => s.id === this.visiting)
    ) {
      this.visiting = undefined;
    }
    if (changed.has('hass') || changed.has('rooms')) this.watchAlerts();
    // A page that has gone leaves the panel on the last one.
    const last = Math.max(0, this.pages().length - 1);
    if (this.page > last) this.goTo(last, true);
    // A full screen whose tile has left the screen closes.
    if (changed.has('layout') && this.open && !this.openTile()) this.open = undefined;
  }

  protected override updated() {
    this.paint();
    this.listenToTitle();
    this.listenToSwipe();
    this.renderRoot.querySelectorAll<HTMLElement>('header').forEach(fitHeader);
    this.focusAlert();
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
      ${alertView(
        this.unseen(),
        (key) => this.text(key),
        () => this.markSeen(),
      )}
    </div>`;
  }

  /** The detectors that are going off, whether or not the person has been told. */
  private alerts(): Alert[] {
    const hass = this.hass;
    return activeAlerts(hass?.states, this.rooms, (id) => {
      const state = hass?.states?.[id];
      return hass && state ? nameOf(hass, state) : id;
    });
  }

  /** What the alert is about: everything that goes off, as soon as one of it is new. */
  private unseen(): Alert[] {
    const all = this.alerts();
    return all.some((alert) => !this.seen.has(alert.key)) ? all : [];
  }

  // A detector that stops going off is forgotten: if it starts again, the alert comes back.
  private watchAlerts() {
    const all = this.alerts();
    const going = new Set(all.map((alert) => alert.key));
    this.seen.forEach((key) => {
      if (!going.has(key)) this.seen.delete(key);
    });
    const showing = all.some((alert) => !this.seen.has(alert.key));
    // The alert is in front of what the finger was doing: that finger sends nothing.
    if (showing && !this.alerting) cancelGestures();
    this.alerting = showing;
  }

  private markSeen() {
    this.alerts().forEach((alert) => this.seen.add(alert.key));
    this.alerting = false;
    this.requestUpdate();
  }

  private showAlert() {
    this.seen.clear();
    this.alerting = true;
    cancelGestures();
    this.requestUpdate();
  }

  private focusAlert() {
    if (!this.alerting) return;
    const button = this.renderRoot.querySelector<HTMLElement>('.alert-seen');
    if (button && this.shadowRoot?.activeElement !== button) button.focus();
  }

  private renderPage() {
    // Nothing until the screens arrive: the paper, not a message that flashes.
    if (!this.layout) return nothing;
    const own = this.picking ? undefined : this.screen();
    if (!own) return this.renderWaiting();
    const pages = pagesOf(this.layout, own, this.displayed(own));
    const position = this.slide.value;
    return html`<div class="track" style="transform:translateX(${-position * PAGE}px)">
        ${repeat(
          pages,
          (page) => page.key,
          (page, index) => this.renderPageOf(page, index, own, position),
        )}
      </div>
      ${this.renderDots(pages.length)} ${this.renderSheet(pages)}`;
  }

  private renderPageOf(page: WallPage, index: number, own: Screen, position: number) {
    const time = clockText(this.hass, this.now);
    const text = (key: TextKey) => this.text(key);
    const alerts = this.alerts();
    const alert = alertPill(alerts, text, () => this.showAlert());
    // Only the page in front is there to read, touch or tab to.
    const hidden = Math.abs(index - position) >= 1;
    const head =
      page.kind === 'home'
        ? header(this.text('wall_home'), homePhrase(this.hass, this.rooms, text), time, {
            alert,
            back: this.backTo(own),
            weather: weatherOf(this.hass, this.layout!.home.weather ?? this.rooms?.weather[0]),
          })
        : header(
            page.screen.name,
            lightsPhrase(this.hass?.states, this.rooms, page.screen.area_id, text),
            time,
            {
              alert,
              measures: measuresOf(this.hass, page.screen.header),
              badge: openBadge(this.hass?.states, this.rooms, page.screen.area_id, text),
              ...(page.screen.id === own.id ? {} : { back: this.backTo(own) }),
            },
          );
    return html`<section
      class="page"
      style="left:${index * PAGE}px;visibility:${hidden ? 'hidden' : 'visible'}"
      aria-hidden=${hidden ? 'true' : nothing}
    >
      ${head}
      <div class="grid">
        ${repeat(
          page.tiles,
          (tile) => keyOf(page, tile),
          (tile) => this.renderTile(page, tile),
        )}
      </div>
    </section>`;
  }

  private renderDots(count: number) {
    if (count < 2) return nothing;
    const label = this.text('wall_page_of')
      .replace('{page}', String(this.page + 1))
      .replace('{total}', String(count));
    return html`<div class="dots" role="img" aria-label=${label}>
      ${Array.from(
        { length: count },
        (_, index) => html`<span class=${index === this.page ? 'dot on' : 'dot'}></span>`,
      )}
    </div>`;
  }

  private backTo(own: Screen) {
    return {
      name: own.name,
      label: this.text('wall_back_to').replace('{name}', own.name),
      go: () => this.back(),
    };
  }

  /** The screen in front: the room that is visited, or the one of this panel. */
  private displayed(own: Screen): Screen {
    return this.layout?.screens.find((screen) => screen.id === this.visiting) ?? own;
  }

  private pages(): WallPage[] {
    const own = this.picking ? undefined : this.screen();
    if (!this.layout || !own) return [];
    return pagesOf(this.layout, own, this.displayed(own));
  }

  private goTo(index: number, now: boolean) {
    this.page = index;
    if (now) this.slide.jump(index);
    else this.slide.to(index);
    this.requestUpdate();
  }

  private back() {
    this.open = undefined;
    this.visiting = undefined;
    this.goTo(0, true);
  }

  private visit(id: string) {
    this.open = undefined;
    this.visiting = id;
    this.goTo(0, true);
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
    this.visiting = undefined;
    this.goTo(0, true);
    // The memory is not reactive.
    this.requestUpdate();
  }

  // The name of a room: held, it brings the list of screens back (FR-026).
  private listenToTitle() {
    const titles = Array.from(this.renderRoot.querySelectorAll('header .title'));
    this.held.forEach((stop, element) => {
      if (titles.indexOf(element) >= 0) return;
      stop();
      this.held.delete(element);
    });
    for (const element of titles) {
      if (this.held.has(element)) continue;
      this.held.set(
        element,
        listen(element as HTMLElement, () => ({
          tap: () => {},
          press: () => {},
          hold: () => {
            this.open = undefined;
            this.picking = true;
          },
        })),
      );
    }
  }

  // The finger that goes from side to side turns the pages (FR-019).
  private listenToSwipe() {
    const stage = this.renderRoot.querySelector<HTMLElement>('.stage');
    if (this.swiping || !stage) return;
    this.swiping = swipe(stage, {
      enabled: () =>
        !this.open &&
        !this.picking &&
        !this.alerting &&
        !this.link.lostAt &&
        this.pages().length > 1,
      count: () => this.pages().length,
      index: () => this.page,
      follow: (position) => {
        this.slide.jump(position);
        this.requestUpdate();
      },
      settle: (index) => this.goTo(index, false),
    });
  }

  private renderTile(page: WallPage, tile: Tile) {
    const columns = tile.size === 'small' ? 1 : 2;
    const rows = tile.size === 'large' ? 2 : 1;
    const device = tile.kind === 'entity';
    return html`<zellige-tile
      style="grid-column:${tile.col + 1} / span ${columns};grid-row:${tile.row + 1} / span ${rows}"
      .hass=${this.hass}
      .tile=${tile}
      .commands=${this.commands}
      .pending=${this.commands.pending(pendingKey(tile))}
      .localize=${this.localize}
      .target=${
        tile.kind === 'screen'
          ? this.layout?.screens.find((other) => other.id === tile.screen_id)
          : undefined
      }
      .rooms=${device ? undefined : this.rooms}
      .scope=${tile.kind === 'lights_off' ? this.scopeOf(page) : undefined}
      @zellige-open=${(event: Event) =>
        this.openSheet(keyOf(page, tile), event.currentTarget as HTMLElement, tile)}
      @zellige-visit=${(event: Event) => this.visit((event as CustomEvent<string>).detail)}
    ></zellige-tile>`;
  }

  // The same object each time: a tile is redrawn when what it is given changes.
  private scopeOf(page: WallPage): Scope {
    const area = page.kind === 'home' ? undefined : page.screen.area_id;
    const key = area === undefined ? 'house' : `room ${area ?? ''}`;
    let scope = this.scopes.get(key);
    if (!scope) {
      scope = area === undefined ? { kind: 'house' } : { kind: 'room', area };
      this.scopes.set(key, scope);
    }
    return scope;
  }

  private renderSheet(pages: WallPage[]) {
    const tile = this.openTile(pages);
    if (!tile) return nothing;
    const page = pages.find((one) => one.tiles.includes(tile));
    return html`<zellige-sheet
      .hass=${this.hass}
      .tile=${tile}
      .rooms=${this.rooms}
      .scope=${page ? this.scopeOf(page) : undefined}
      .from=${this.open!.from}
      .commands=${this.commands}
      .pending=${this.commands.pending(pendingKey(tile))}
      .localize=${this.localize}
      @zellige-closed=${() => (this.open = undefined)}
    ></zellige-sheet>`;
  }

  private openTile(pages = this.pages()): Tile | undefined {
    const key = this.open?.key;
    if (!key) return undefined;
    for (const page of pages) {
      for (const tile of page.tiles) if (keyOf(page, tile) === key) return tile;
    }
    return undefined;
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
