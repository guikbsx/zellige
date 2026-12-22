// The wall: the screen of this panel, on pages scaled to the room it is given
// (research.md, R14): squares of 480 × 480, or pages of the screen's format that fill
// the room (specs/004-screen-formats).
import { html, LitElement, nothing, type PropertyValues } from 'lit';
import { repeat } from 'lit/directives/repeat.js';

import { installFont } from '@zellige/shared/draw/font';
import { cancelGestures } from '@zellige/shared/draw/gestures';
import { type Geometry, geometryOf, pageStyle } from '@zellige/shared/draw/geometry';
import {
  clockText,
  fitHeader,
  header,
  homePhrase,
  lightsPhrase,
  measuresOf,
  openBadge,
  weatherOf,
} from '@zellige/shared/draw/header';
import { IconFollower } from '@zellige/shared/draw/icon-follower';
import { Spring } from '@zellige/shared/draw/motion';
import {
  drawDots,
  holdTitles,
  type PageHead,
  pendingKey,
  scopeOf,
} from '@zellige/shared/draw/page';
import { keyOf, pagesOf, type WallPage } from '@zellige/shared/draw/pages';
import { activeAlerts, type Alert, lightsOn, type Scope } from '@zellige/shared/draw/rooms';
import { nameOf } from '@zellige/shared/draw/shown';
import type { ZelligeTile } from '@zellige/shared/draw/tile';
import { lightsWord } from '@zellige/shared/draw/templates/room';
import { formatOf } from '@zellige/shared/formats';
import type { Hass, Localize, PanelInfo } from '@zellige/shared/hass';
import { setIcons } from '@zellige/shared/icons';
import type { Layout, PlacedTile, Rooms, Screen } from '@zellige/shared/layout';
import { reloadPage } from '@zellige/shared/parent';
import { loadStrings, sayer } from '@zellige/shared/strings';
import { Subscription } from '@zellige/shared/subscription';
import { colorOf, isDark, themeTokens } from '@zellige/shared/theme';
import { DISPLAY_SUBSCRIBE, type DisplayEvent } from '@zellige/shared/websocket/display-subscribe';
import { LAYOUT_SUBSCRIBE, type LayoutEvent } from '@zellige/shared/websocket/layout-subscribe';
import { ROOMS_SUBSCRIBE } from '@zellige/shared/websocket/rooms-subscribe';

import { askedScreen } from './address';
import { alertPill, alertView } from './alert';
import {
  arrange,
  type Arrangement,
  lastPosition,
  PAGE,
  sheetPlace,
  tilePlace,
} from './arrangement';
import { Commands } from './commands';
import { Link, lostCard } from './connection';
import { veilOpacity } from './dimming';
import { ScreenMemory } from './memory';
import { Presence } from './presence';
import { swipe } from './pager';
import type { Around, Frame } from './sheets/sheet';
import './sheets/sheet';
import { delayOf, SHIELD_TAIL, Sleep, sleepView } from './sleep';
import { wallStyles } from './styles';
import { choices } from './waiting';

const TOUCHES = ['pointerdown', 'pointermove', 'keydown'];

/** The pages in sight, and the geometry each of them is drawn with. */
type Shape = Arrangement & { box: Geometry };

/** A tile of a page, by the page and its rank on an adaptive one (which the window moves). */
interface Looked {
  source: string;
  rank: number | undefined;
}

const sameFrame = (one: Frame, other: Frame) =>
  one.x === other.x &&
  one.y === other.y &&
  one.width === other.width &&
  one.height === other.height &&
  one.radius === other.radius;

export class ZelligeWall extends LitElement {
  static override properties = {
    hass: { attribute: false },
    narrow: { attribute: false },
    route: { attribute: false },
    panel: { attribute: false },
    layout: { state: true },
    rooms: { state: true },
    levels: { state: true },
    localize: { state: true },
    now: { state: true },
    scale: { state: true },
    room: { state: true },
    open: { state: true },
    retrying: { state: true },
    picking: { state: true },
    page: { state: true },
    visiting: { state: true },
    shield: { state: true },
  };

  static override styles = wallStyles;

  readonly icons = new IconFollower(this);

  declare hass?: Hass;

  declare narrow?: boolean;

  declare route?: unknown;

  declare panel?: PanelInfo;

  declare private layout: Layout | undefined;

  declare private rooms: Rooms | undefined;

  /** The dimming level of each screen that has one (research.md, R21). */
  declare private levels: Record<string, number> | undefined;

  declare private localize: Localize | undefined;

  declare private now: Date;

  declare private scale: number;

  /** The room the panel gives the pages, in pixels. */
  declare private room: { width: number; height: number } | undefined;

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

  /** Awake again, with the finger that woke the panel still down. */
  declare private shield: boolean;

  /** How many pages are in sight, how big and of what format: worked out before each drawing. */
  private shape: Shape = { across: 1, down: 1, scale: 1, box: geometryOf('square') };

  /** The width of the page the headers were fitted to. */
  private fitted = PAGE;

  /** What was in view when the window last took another grid: turned back, it is found again. */
  private anchor: Looked | undefined;

  /**
   * The screen the address of the wall names (`/zellige_wall/<id>`), if it names one: this window
   * shows it, and keeps nothing of it (contracts/wall.md, 3).
   */
  private asked: string | null = null;

  private language: string | undefined;

  private theme = '';

  private clock: ReturnType<typeof setTimeout> | undefined;

  private resizes: ResizeObserver | undefined;

  private readonly commands = new Commands(() => this.requestUpdate());

  private readonly link = new Link();

  private readonly memory = new ScreenMemory();

  private readonly presence = new Presence();

  /** Where the pages stand, in pages: 1.5 is half way from the second to the third. */
  private readonly slide = new Spring(0, () => this.requestUpdate());

  private swiping: (() => void) | undefined;

  /** The detectors whose alert was dismissed and that are still going off. */
  private readonly seen = new Set<string>();

  private alerting = false;

  /** The name of each room, where a long press brings the list back. */
  private readonly held = new Map<Element, () => void>();

  private retried: ReturnType<typeof setTimeout> | undefined;

  private readonly sleep = new Sleep({
    changed: () => this.slept(),
    reload: reloadPage,
  });

  private readonly layoutFeed = new Subscription<LayoutEvent>(LAYOUT_SUBSCRIBE, (event) => {
    this.layout = event.layout;
    this.sleep.serve(event.wall);
  });

  private readonly roomsFeed = new Subscription<Rooms>(ROOMS_SUBSCRIBE, (rooms) => {
    this.rooms = rooms;
  });

  private readonly displayFeed = new Subscription<DisplayEvent>(DISPLAY_SUBSCRIBE, (event) => {
    this.levels = event.levels;
  });

  // Any finger or key keeps the panel awake; the one that finds it asleep only wakes it.
  private readonly touched = (event: Event) => {
    if (this.sleep.asleep && event.type === 'pointermove') return;
    if (this.sleep.touch() && event.type === 'pointerdown') this.shield = true;
  };

  // The click comes after the lift, once the page has been drawn again: the shield stays
  // a little longer, so that it lands on the shield and not on a button underneath.
  private readonly unshield = () => {
    clearTimeout(this.unshielding);
    this.unshielding = setTimeout(() => {
      this.shield = false;
    }, SHIELD_TAIL);
  };

  private unshielding: ReturnType<typeof setTimeout> | undefined;

  private readonly measure = () => {
    const { width, height } = this.getBoundingClientRect();
    if (width > 0 && height > 0) this.room = { width, height };
  };

  /** Opened on the address of a screen: a look at it, not a panel that was given it. */
  get openedByAddress(): boolean {
    return this.asked !== null;
  }

  override connectedCallback() {
    super.connectedCallback();
    installFont(this.ownerDocument);
    this.scale ??= 1;
    clearTimeout(this.unshielding);
    this.shield = false;
    this.retrying = false;
    this.picking = false;
    this.page = 0;
    this.tick();
    this.follow();
    // A first connection waits for the address to be read, in `willUpdate`.
    if (this.hasUpdated) this.present();
    window.addEventListener('resize', this.measure);
    for (const type of TOUCHES) this.addEventListener(type, this.touched, true);
    this.sleep.start();
    if (window.ResizeObserver) {
      this.resizes = new ResizeObserver(this.measure);
      this.resizes.observe(this);
    }
  }

  override disconnectedCallback() {
    this.presence.stop();
    this.layoutFeed.stop();
    this.roomsFeed.stop();
    this.displayFeed.stop();
    this.commands.clear();
    clearTimeout(this.clock);
    clearTimeout(this.retried);
    clearTimeout(this.unshielding);
    this.held.forEach((stop) => stop());
    this.held.clear();
    this.swiping?.();
    this.swiping = undefined;
    this.slide.stop();
    window.removeEventListener('resize', this.measure);
    for (const type of TOUCHES) this.removeEventListener(type, this.touched, true);
    this.sleep.stop();
    this.resizes?.disconnect();
    super.disconnectedCallback();
  }

  protected override willUpdate(changed: PropertyValues) {
    if (!this.hasUpdated || changed.has('route')) this.readAddress();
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
    if (changed.has('hass') || changed.has('layout')) {
      setIcons(this.layout?.settings.icons ?? 'zellige', this.hass);
    }
    if (changed.has('hass') || changed.has('rooms')) this.watchAlerts();
    this.sleep.configure(delayOf(this.screen()), this.alerting);
    // Read before the window takes another grid, which moves the tiles from page to page.
    const looked = changed.has('room') ? this.looked() : undefined;
    const before = this.shape.box;
    this.shape = this.arranged();
    if (this.shape.scale > 0) this.scale = this.shape.scale;
    const { columns, rows } = this.shape.box;
    if (looked && (before.columns !== columns || before.rows !== rows)) this.keepInView(looked);
    // A page that has gone leaves the panel on the last one.
    const last = lastPosition(this.pages().length, this.shape);
    if (this.page > last) this.goTo(last, true);
    this.followOpen();
    // Last, once the page in front is known: it is what the signal says.
    this.present();
  }

  /** The tile the person is looking at on an adaptive screen, where the pages can change. */
  private looked(): Looked | undefined {
    const page = this.pages()[this.page];
    if (!page?.source) return undefined;
    const kept = this.anchor;
    const still =
      kept?.source === page.source && page.tiles.some((tile) => tile.rank === kept.rank);
    const rank = this.found()?.tile.rank ?? (still ? kept!.rank : page.tiles[0]?.rank);
    return { source: page.source, rank };
  }

  private keepInView(looked: Looked) {
    this.anchor = looked;
    const at = this.pages().findIndex(
      (page) =>
        page.source === looked.source &&
        (looked.rank === undefined || page.tiles.some((tile) => tile.rank === looked.rank)),
    );
    if (at >= 0) this.goTo(at, true);
  }

  // A full screen whose tile has left the screen closes. Whatever the change: a long press
  // that ends after the screen has changed asks for a tile that is no longer there, and
  // would block every other full screen. One whose tile has moved goes back to where it is now.
  private followOpen() {
    if (!this.open) return;
    const pages = this.pages();
    const found = this.found(pages);
    if (!found) {
      this.open = undefined;
      return;
    }
    const from = this.frameOf(pages, found.page, found.tile);
    if (!sameFrame(from, this.open.from)) this.open = { key: this.open.key, from };
  }

  // The address asks for a screen, for this window only: what the panel kept is not read, and
  // not written.
  private readAddress() {
    const asked = askedScreen(this.route);
    if (asked === this.asked) return;
    this.asked = asked;
    // Another screen: its first page, and nothing of the last one stays open.
    this.open = undefined;
    this.visiting = undefined;
    this.picking = false;
    this.goTo(0, true);
  }

  protected override updated() {
    this.paint();
    this.dim();
    this.listenToTitle();
    this.listenToSwipe();
    this.fitHeaders();
    this.focusAlert();
    if (this.hass?.language) document.documentElement.lang = this.hass.language;
  }

  /** The size of the pages in sight, in the measures of the pages. */
  private stageSize() {
    const { across, down, box } = this.shape;
    return { width: across * box.width, height: down * box.height };
  }

  // A header is measured again only when its words change, or here when its page takes another
  // width: what had the room may not have it any more.
  private fitHeaders() {
    const { width } = this.shape.box;
    this.renderRoot.querySelectorAll<HTMLElement>('header').forEach((header) => {
      if (width !== this.fitted) delete header.dataset.written;
      fitHeader(header);
    });
    this.fitted = width;
  }

  protected override render() {
    const { width, height } = this.stageSize();
    return html`<div
        class=${this.link.lostAt ? 'stage offline' : 'stage'}
        style="width:${width}px;height:${height}px;margin:${-height / 2}px 0 0 ${-width / 2}px;transform:scale(${this.scale});visibility:${this.sleep.asleep ? 'hidden' : 'visible'}"
      >
        ${this.renderPage()}
        ${lostCard(this.hass, this.link, this.retrying, this.text, () => this.retry())}
        ${alertView(this.unseen(), this.text, () => this.markSeen())}
      </div>
      ${this.sleep.asleep || this.shield ? this.renderSleep() : nothing}`;
  }

  // The veil is a variable of the host, like the colours: the style sheet draws it.
  private dim() {
    const opacity = String(this.veil());
    if ((this.style.getPropertyValue('--veil') || '0') !== opacity) {
      this.style.setProperty('--veil', opacity);
    }
  }

  /**
   * How dark the wall draws itself. It follows the screen the panel was given, whichever room it
   * visits; a window opened on an address is a look and is not dimmed (contracts/wall.md, 5).
   */
  private veil(): number {
    const kept = this.memory.read();
    return this.asked === null && kept !== null ? veilOpacity(this.levels?.[kept]) : 0;
  }

  private renderSleep() {
    const own = this.screen();
    const rooms = this.rooms;
    const scope: Scope = own?.area_id ? { kind: 'room', area: own.area_id } : { kind: 'house' };
    return sleepView({
      hass: this.hass,
      now: this.now,
      temperature: own
        ? measuresOf(this.hass, {
            temperature: own.header.temperature,
            humidity: null,
            third: null,
          })[0]?.value
        : undefined,
      // A screen that does not want the reminder says only the time, the date and the temperature.
      lights:
        rooms && own?.remind_lights !== false
          ? lightsWord(lightsOn(this.hass?.states, rooms, scope).length, this.text)
          : '',
      shield: !this.sleep.asleep,
      unshield: this.unshield,
    });
  }

  // Asleep, the panel forgets where it was: it wakes on the first page of its own screen.
  private slept() {
    if (this.sleep.asleep) {
      cancelGestures();
      this.open = undefined;
      this.picking = false;
      this.visiting = undefined;
      this.goTo(0, true);
    }
    this.requestUpdate();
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
    const pages = this.pages();
    const position = this.slide.value;
    return html`<div
        class="track"
        style="transform:translateX(${-position * this.shape.box.width}px)"
      >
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
    const text = this.text;
    const alerts = this.alerts();
    const alert = alertPill(alerts, text, () => this.showAlert());
    // Only the pages in sight are there to read, touch or tab to.
    const { across, down, box } = this.shape;
    const hidden = index <= position - 1 || index >= position + across * down;
    const hold = () => this.pick();
    const head: PageHead =
      page.kind === 'home'
        ? {
            name: this.text('wall_home'),
            phrase: homePhrase(this.hass, this.rooms, text),
            time,
            hold,
            extras: {
              alert,
              back: this.backTo(own),
              weather: weatherOf(this.hass, page.weather ?? this.rooms?.weather[0]),
            },
          }
        : {
            name: page.screen.name,
            phrase: lightsPhrase(this.hass?.states, this.rooms, page.screen.area_id, text),
            time,
            hold,
            extras: {
              alert,
              measures: measuresOf(this.hass, page.screen.header),
              badge: openBadge(this.hass?.states, this.rooms, page.screen.area_id, text),
              ...(page.screen.id === own.id ? {} : { back: this.backTo(own) }),
            },
          };
    return html`<zellige-page
      style="${pageStyle(box)}left:${down > 1 ? 0 : index * box.width}px;top:${down > 1 ? index * box.height : 0}px;visibility:${hidden ? 'hidden' : 'visible'}"
      aria-hidden=${hidden ? 'true' : nothing}
      .box=${box.format === 'square' ? undefined : box}
      .page=${page}
      .head=${head}
      .hass=${this.hass}
      .localize=${this.localize}
      .rooms=${this.rooms}
      .screens=${this.layout?.screens}
      .commands=${this.commands}
      .revision=${this.commands.revision}
      @zellige-open=${(event: Event) => this.openSheet(page, event.target as ZelligeTile)}
      @zellige-visit=${(event: Event) => this.visit((event as CustomEvent<string>).detail)}
    ></zellige-page>`;
  }

  private renderDots(count: number) {
    const { across, down } = this.shape;
    const seen = across * down;
    // Every page in sight: nothing to turn to.
    if (count <= seen) return nothing;
    const label = this.text('wall_page_of', { page: this.page + 1, total: count });
    return drawDots({ count, index: this.page, seen, label });
  }

  private backTo(own: Screen) {
    return {
      name: own.name,
      label: this.text('wall_back_to', { name: own.name }),
      go: () => this.back(),
    };
  }

  /** The screen in front: the room that is visited, or the one of this panel. */
  private displayed(own: Screen): Screen {
    return this.layout?.screens.find((screen) => screen.id === this.visiting) ?? own;
  }

  private arranged(): Shape {
    const own = this.screen();
    const room = this.room;
    // The list of screens stands on the page of the screen that was in front.
    const box = geometryOf(formatOf(own && this.displayed(own)), room);
    if (!room) return { across: 1, down: 1, scale: this.scale, box };
    // Square pages keep their size, one or two in sight; the others fill the room, one at a time.
    if (box.format !== 'square') return { across: 1, down: 1, scale: box.scale, box };
    return { ...arrange(room.width, room.height, this.pages(box).length), box };
  }

  private pages(box = this.shape.box): WallPage[] {
    const own = this.picking ? undefined : this.screen();
    if (!this.layout || !own) return [];
    return pagesOf(this.layout, own, this.displayed(own), box);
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
    // An address that names no screen: there is nothing to give to a window that keeps nothing.
    if (this.asked !== null) {
      return header(
        this.text('wall_none_title'),
        this.text('wall_none_hint'),
        clockText(this.hass, this.now),
      );
    }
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

  // The pages hear a long press on their own name; the wall, on the name of the list.
  private listenToTitle() {
    const titles = Array.from(this.renderRoot.querySelectorAll('header .title')).filter(
      (title) => !title.closest('zellige-page'),
    );
    holdTitles(this.held, titles, () => this.pick());
  }

  /** The list of screens, to give this panel another one. */
  private pick() {
    if (this.asked !== null) return;
    this.open = undefined;
    this.picking = true;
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
        lastPosition(this.pages().length, this.shape) > 0,
      count: () => lastPosition(this.pages().length, this.shape) + 1,
      index: () => this.page,
      pageWidth: () => this.shape.box.width * this.scale,
      follow: (position) => {
        this.slide.jump(position);
        this.requestUpdate();
      },
      settle: (index) => this.goTo(index, false),
    });
  }

  private renderSheet(pages: WallPage[]) {
    const found = this.found(pages);
    if (!found) return nothing;
    const { page, tile } = found;
    const place = this.sheetSpot();
    return html`<zellige-sheet
      style=${this.sheetBox(place)}
      .around=${this.around(place)}
      .hass=${this.hass}
      .tile=${tile}
      .rooms=${this.rooms}
      .scope=${scopeOf(page)}
      .from=${this.open!.from}
      .commands=${this.commands}
      .pending=${this.commands.pending(pendingKey(page, tile))}
      .localize=${this.localize}
      @zellige-closed=${() => (this.open = undefined)}
    ></zellige-sheet>`;
  }

  /** Where the full screen stands: a square of 480 in the middle of the stage. */
  private sheetSpot() {
    const { width, height } = this.stageSize();
    return sheetPlace(width, height);
  }

  private sheetBox({ x, y, scale }: ReturnType<typeof sheetPlace>) {
    if (x === 0 && y === 0 && scale === 1) return '';
    const shrunk = scale === 1 ? '' : `;transform:scale(${scale});transform-origin:0 0`;
    return `left:${x}px;top:${y}px;right:auto;bottom:auto;width:${PAGE}px;height:${PAGE}px${shrunk}`;
  }

  /**
   * On a page that is not square, the stage around the full screen, in its measures: the tile it
   * grows out of may stand there, and what is left of the page is veiled.
   */
  private around({ x, y, scale }: ReturnType<typeof sheetPlace>): Around | undefined {
    if (this.shape.box.format === 'square') return undefined;
    const { width, height } = this.stageSize();
    return { x: x / scale, y: y / scale, width: width / scale, height: height / scale };
  }

  /** The open full screen's tile, and the page it is on. */
  private found(pages = this.pages()): { page: WallPage; tile: PlacedTile } | undefined {
    const key = this.open?.key;
    if (!key) return undefined;
    for (const page of pages) {
      for (const tile of page.tiles) if (keyOf(page, tile) === key) return { page, tile };
    }
    return undefined;
  }

  /** Where a tile stands, in the measures of the full screen. */
  private frameOf(pages: WallPage[], page: WallPage, tile: PlacedTile): Frame {
    const { box, down } = this.shape;
    const index = pages.indexOf(page);
    const place = tilePlace(box, tile);
    const sheet = this.sheetSpot();
    const x = place.x + (down > 1 ? 0 : (index - this.slide.value) * box.width);
    const y = place.y + (down > 1 ? index * box.height : 0);
    return {
      x: (x - sheet.x) / sheet.scale,
      y: (y - sheet.y) / sheet.scale,
      width: place.width / sheet.scale,
      height: place.height / sheet.scale,
      radius: (tile.size === 'large' ? 24 : 20) / sheet.scale,
    };
  }

  private openSheet(from: WallPage, element: ZelligeTile) {
    if (this.open) return;
    const pages = this.pages();
    const key = keyOf(from, element.tile!);
    for (const page of pages) {
      const tile = page.tiles.find((one) => keyOf(page, one) === key);
      if (!tile) continue;
      this.open = { key, from: this.frameOf(pages, page, tile) };
      return;
    }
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
    const chosen = this.asked ?? this.memory.read();
    // Not the first one when it is gone: the panel asks again (FR-026).
    return screens.find((screen) => screen.id === chosen);
  }

  // A window opened on the address of a screen is a look at it: it never says it is a panel.
  private present() {
    this.presence.update(this.hass, this.memory.read(), this.asked !== null, {
      page: this.shownPage(),
      asleep: this.sleep.asleep,
    });
  }

  /** `1` to `5`, or `home`: the page in front, when it is one of the screen this panel was given. */
  private shownPage(): string | null {
    // The pages of another room, the list of screens and the look at an address are not it.
    if (this.visiting || this.picking || this.asked !== null) return null;
    const page = this.pages()[this.page];
    if (!page) return null;
    // An adaptive page may take several pages of the window: the number is the screen's.
    return page.kind === 'home' ? 'home' : String(page.number ?? this.page + 1);
  }

  private follow() {
    this.layoutFeed.update(this.hass);
    this.roomsFeed.update(this.hass);
    this.displayFeed.update(this.hass);
    if (this.hass) this.commands.update(this.hass);
  }

  // The colours live on the host, where the tiles inherit them.
  private paint() {
    const own = this.screen();
    const dark = isDark(own?.mode ?? 'auto', this.hass?.states);
    // The colour of the screen in front, a visited room's own one included; the mode stays
    // the panel's.
    const color = colorOf(own && this.displayed(own), this.layout?.settings);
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

  private readonly text = sayer(() => this.localize);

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
