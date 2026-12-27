// The wall: the screen of this panel, on pages scaled to the room it is given
// (research.md, R14): squares of 480 × 480, or pages of the screen's format that fill
// the room (specs/004-screen-formats). « Maison » and the rooms open over it, and slide back
// (specs/006-home-screens).
//
// The same wall stands in a card of a Home Assistant dashboard (specs/007, FR-034 to FR-036):
// given a `card`, it shows that screen on a page that is not its own. It never sleeps nor loads
// the page again, is no panel, keeps nothing and writes nothing outside itself.
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { repeat } from 'lit/directives/repeat.js';

import { installFont } from '@zellige/shared/draw/font';
import { cancelGestures } from '@zellige/shared/draw/gestures';
import {
  type Geometry,
  geometryOf,
  pageOf,
  pageStyle,
  type Room,
  withRow,
} from '@zellige/shared/draw/geometry';
import {
  clockText,
  type Extras,
  fitHeader,
  header,
  measuresOf,
  openBadge,
  weatherOf,
} from '@zellige/shared/draw/header';
import { IconFollower } from '@zellige/shared/draw/icon-follower';
import { Spring } from '@zellige/shared/draw/motion';
import {
  capsulesOfPage,
  drawDots,
  holdTitles,
  type PageHead,
  pendingKey,
  scopeOf,
} from '@zellige/shared/draw/page';
import { keyOf, screenPages, type WallPage } from '@zellige/shared/draw/pages';
import {
  activeAlerts,
  type Alert,
  lightsOn,
  type Scope,
  scopeOfRooms,
} from '@zellige/shared/draw/rooms';
import { barOf, drawRow, showFront, type Capsule } from '@zellige/shared/draw/row';
import { nameOf, STATUS_TEXT } from '@zellige/shared/draw/shown';
import type { ZelligeTile } from '@zellige/shared/draw/tile';
import { lightsWord } from '@zellige/shared/draw/templates/room';
import { formatOf, GRIDS } from '@zellige/shared/formats';
import type { Hass, Localize, PanelInfo } from '@zellige/shared/hass';
import { screenOfRoom } from '@zellige/shared/home';
import { setIcons } from '@zellige/shared/icons';
import type { Format, Layout, PlacedTile, Rooms, Screen, Tile } from '@zellige/shared/layout';
import { HOME_SCREEN_ID, roomsOf } from '@zellige/shared/layout';
import { reloadPage } from '@zellige/shared/parent';
import { loadStrings, sayer } from '@zellige/shared/strings';
import { Subscription } from '@zellige/shared/subscription';
import { colorOf, isDark, themeTokens } from '@zellige/shared/theme';
import { DISPLAY_SUBSCRIBE, type DisplayEvent } from '@zellige/shared/websocket/display-subscribe';
import {
  HOME_SUBSCRIBE,
  type HomeEvent,
  type HomeRoom,
} from '@zellige/shared/websocket/home-subscribe';
import { LAYOUT_SUBSCRIBE, type LayoutEvent } from '@zellige/shared/websocket/layout-subscribe';
import {
  followPanel,
  type PanelState,
  type PanelStateEvent,
} from '@zellige/shared/websocket/panels-follow';
import { restorePanel } from '@zellige/shared/websocket/panels-restore';
import { ROOMS_SUBSCRIBE } from '@zellige/shared/websocket/rooms-subscribe';

import { askedScreen } from './address';
import { alertView, type Shutoff } from './alert';
import { barCard, barCardStyles, type Line } from './bar-card';
import { frontCapsules, happening, sinceText, type Happening } from './events';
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
import { composedScreen, houseScreen } from './house';
import { CARDS, cards, type House, sectionGrid, sections, tileOfDevice } from './house-view';
import { ScreenMemory } from './memory';
import { Navigation, type Place, type Step, type View, viewKey } from './navigation';
import { Presence } from './presence';
import { swipe } from './pager';
import { removedView } from './removed';
import type { Around, Frame, ZelligeSheet } from './sheets/sheet';
import './sheets/sheet';
import { delayOf, SHIELD_TAIL, Sleep, sleepView } from './sleep';
import { wallStyles } from './styles';
import { choices } from './waiting';

const TOUCHES = ['pointerdown', 'pointermove', 'keydown'];

/** An adaptive screen has no shape of its own: its card takes that of a tablet lying down. */
const ADAPTIVE_SHAPE: Room = { width: 1024, height: 768 };

/** The pages in sight, and the geometry each of them is drawn with. */
type Shape = Arrangement & { box: Geometry };

/** A view as it is drawn: its screen, and whether it is « Maison ». */
interface Front {
  screen: Screen;
  house: boolean;
}

/** A page of the wall: one of a screen, or one of the cards of « Maison ». */
type ViewPage = WallPage & { cards?: HomeRoom[] };

/** A view to draw: the one in front, or the one that is leaving. */
interface Layer {
  key: string;
  step: Step;
  depth: number;
  front: boolean;
  /** How it moves; nothing when it stands still. */
  look: '' | 'enter' | 'recede' | 'return' | 'leave';
}

const stepsOf = (shape: Shape) => ({
  width: shape.across * shape.box.width,
  height: shape.down * shape.box.height,
});

/** A tile of a page, by the page and its rank on an adaptive one (which the window moves). */
interface Looked {
  source: string;
  rank: number | undefined;
}

const HOUSE: Scope = { kind: 'house' };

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
    card: { attribute: false },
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
    removed: { state: true },
    listing: { state: true },
    home: { state: true },
    shield: { state: true },
  };

  static override styles = css`
    ${wallStyles}${barCardStyles}
  `;

  readonly icons = new IconFollower(this);

  declare hass?: Hass;

  declare narrow?: boolean;

  declare route?: unknown;

  declare panel?: PanelInfo;

  /** The screen a dashboard card gives to show; nothing on a panel (`_home` for « Maison »). */
  declare card?: string;

  private shapeSaid = '';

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

  /** An administrator deleted this panel. */
  declare private removed: boolean;

  /** The card open over the page, from the bar. */
  declare private listing: 'people' | 'events' | undefined;

  /** What happens now, and the capsules it puts in front of the bars. */
  private happens: Happening[] = [];

  private ahead: Capsule[] = [];

  private nextLook: ReturnType<typeof setTimeout> | undefined;

  /** The rooms of « Maison » and their devices. */
  declare private home: HomeRoom[] | undefined;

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
    idle: () => this.wandered(),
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

  private readonly homeFeed = new Subscription<HomeEvent>(HOME_SUBSCRIBE, (event) => {
    this.home = event.rooms;
  });

  /** Whether this panel was deleted or sent back to the list; none for a look at an address. */
  private followFeed: Subscription<PanelStateEvent> | undefined;

  /** The address was read: until then nothing says whether this window is a panel. */
  private addressRead = false;

  private readonly navigation = new Navigation(() => this.requestUpdate());

  /** The scroll to give the view that comes back. */
  private restore: number | undefined;

  private houseKept: Screen | undefined;

  private readonly composing = new Map<
    string,
    { room: HomeRoom; own: Screen; format: Format; screen: Screen }
  >();

  private readonly scopes = new Map<string, Scope>();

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

  // In a card, the window is Home Assistant's: Escape is heard on the wall only.
  private readonly escape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || this.card === undefined) return;
    this.renderRoot.querySelector<ZelligeSheet>('zellige-sheet')?.close();
  };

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
    this.navigation.reset();
    this.tick();
    this.follow();
    // A first connection waits for the address to be read, in `willUpdate`.
    if (this.hasUpdated) this.present();
    window.addEventListener('resize', this.measure);
    for (const type of TOUCHES) this.addEventListener(type, this.touched, true);
    this.addEventListener('keydown', this.escape);
    // A card never sleeps: the page is not the wall's to darken or to load again.
    if (this.card === undefined) this.sleep.start();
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
    this.homeFeed.stop();
    this.followFeed?.stop();
    this.navigation.still();
    this.commands.clear();
    clearTimeout(this.clock);
    clearTimeout(this.retried);
    clearTimeout(this.unshielding);
    clearTimeout(this.nextLook);
    this.held.forEach((stop) => stop());
    this.held.clear();
    this.swiping?.();
    this.swiping = undefined;
    this.slide.stop();
    window.removeEventListener('resize', this.measure);
    for (const type of TOUCHES) this.removeEventListener(type, this.touched, true);
    this.removeEventListener('keydown', this.escape);
    this.sleep.stop();
    this.resizes?.disconnect();
    super.disconnectedCallback();
  }

  protected override willUpdate(changed: PropertyValues) {
    if (changed.has('card') && this.card !== undefined) {
      this.setAttribute('card', '');
      // Another screen: its first page, and nothing of the last one stays open.
      this.reset();
    }
    if (this.card === undefined && (!this.hasUpdated || changed.has('route'))) this.readAddress();
    if (changed.has('hass')) {
      // What was asked cannot be answered any more: the last real state shows.
      if (this.link.update(this.hass)) this.commands.clear();
      this.follow();
      void this.loadTexts();
      this.followTexts();
    }
    if (changed.has('layout') || changed.has('home')) this.prune();
    if (changed.has('hass') || changed.has('layout')) {
      setIcons(this.layout?.settings.icons ?? 'zellige', this.hass);
    }
    if (changed.has('hass') || changed.has('rooms')) this.watchAlerts();
    this.sleep.configure(delayOf(this.screen()), this.alerting);
    this.look();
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
    const rank = this.found()?.placed?.rank ?? (still ? kept!.rank : page.tiles[0]?.rank);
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
    const found = this.found();
    if (!found) {
      this.open = undefined;
      return;
    }
    if (!found.page || !found.placed) return;
    const from = this.frameOf(this.pages(), found.page, found.placed);
    if (!sameFrame(from, this.open.from)) this.open = { key: this.open.key, from };
  }

  // The address asks for a screen, for this window only: what the panel kept is not read, and
  // not written.
  private readAddress() {
    this.addressRead = true;
    const asked = askedScreen(this.route);
    if (asked === this.asked) return;
    this.asked = asked;
    // Another screen: its first page, and nothing of the last one stays open.
    this.picking = false;
    this.reset();
  }

  protected override updated() {
    this.paint();
    this.dim();
    this.listenToTitle();
    this.listenToSwipe();
    this.fitHeaders();
    this.scrollBack();
    this.focusAlert();
    showFront(this.renderRoot);
    if (this.card !== undefined) this.sayShape();
    else if (this.hass?.language) document.documentElement.lang = this.hass.language;
  }

  // What happens now is worked out before each drawing, and again when time alone changes it.
  private look() {
    const { list, next } = happening(
      this.hass,
      this.rooms,
      this.screen()?.bar,
      this.alerts(),
      this.text,
    );
    this.happens = list;
    this.ahead = frontCapsules(list);
    clearTimeout(this.nextLook);
    // Drawn once more after leaving the page: no timer to start for nobody.
    if (next !== undefined && this.isConnected) {
      this.nextLook = setTimeout(() => this.requestUpdate(), Math.min(next, 60_000) + 20);
    }
  }

  /** A capsule that asks for more than a press: a list, a full screen, the alert. */
  private more(key: string) {
    if (key === 'people') this.listing = 'people';
    else if (key === 'more') this.listing = 'events';
    else {
      const one = this.happens.find((each) => each.capsule.key === key);
      if (one) this.look_at(one);
    }
  }

  private look_at(one: Happening) {
    this.listing = undefined;
    if (one.kind === 'urgent') this.showAlert();
    // A doorbell has no full screen: its capsule says it all.
    else if (one.kind !== 'doorbell' && !this.open) {
      const { x, y, scale } = this.sheetSpot();
      this.open = {
        key: `event ${one.entityId}`,
        from: {
          x: (17 - x) / scale,
          y: (61 - y) / scale,
          width: 142 / scale,
          height: 46 / scale,
          radius: 23 / scale,
        },
      };
    }
  }

  private personLines(hass: Hass): Line[] {
    const lines: Line[] = [];
    for (const id of this.rooms?.persons ?? []) {
      const state = hass.states?.[id];
      if (!state) continue;
      const name = nameOf(hass, state);
      const since = Date.parse(state.last_changed ?? '');
      const where = hass.formatEntityState?.(state) ?? state.state;
      lines.push({
        key: id,
        title: name,
        detail: since
          ? this.text('wall_since_place', { where, time: sinceText(hass, since) })
          : where,
        initial: name.charAt(0).toUpperCase(),
        dim: state.state !== 'home',
      });
    }
    return lines;
  }

  private renderListing() {
    const hass = this.hass;
    if (!this.listing || !hass) return nothing;
    const lines: Line[] =
      this.listing === 'people'
        ? this.personLines(hass)
        : this.happens.map((one): Line => ({
            key: one.capsule.key,
            title:
              one.kind === 'timer' ? `${one.capsule.note}: ${one.capsule.name}` : one.capsule.name,
            detail: one.detail,
            icon: one.capsule.icon,
            look: one.capsule.look,
            tap: one.kind === 'doorbell' ? undefined : () => this.look_at(one),
          }));
    return barCard(
      this.text(this.listing === 'people' ? 'wall_who_is_here' : 'wall_happening'),
      lines,
      this.text('wall_close'),
      () => (this.listing = undefined),
    );
  }

  /** The valve the screen chose, offered on the alert it can stop. */
  private shutoff(alerts: Alert[]): Shutoff | undefined {
    const id = this.screen()?.bar?.shutoff;
    const state = id ? this.hass?.states?.[id] : undefined;
    if (!id || !state || state.state === 'unavailable') return undefined;
    const carries = state.attributes.device_class as string | undefined;
    const alert = alerts.find(
      ({ kind }) =>
        (kind === 'moisture' && carries !== 'gas') || (kind === 'gas' && carries !== 'water'),
    );
    if (!alert) return undefined;
    if (state.state === 'closed') return { label: this.text('wall_supply_closed') };
    const status = this.commands.pending(id)?.status;
    return {
      label: status
        ? this.text(STATUS_TEXT[status])
        : this.text(alert.kind === 'gas' ? 'wall_close_gas' : 'wall_close_water'),
      run: () => {
        if (this.hass) {
          this.commands.send(this.hass, {
            entityId: id,
            domain: 'valve',
            service: 'close_valve',
            expected: { state: 'closed' },
            done: (now) => now.state === 'closed' || now.state === 'closing',
          });
        }
      },
    };
  }

  // The card takes the shape of the screen it shows, which only the wall knows.
  private sayShape() {
    const screen = this.layout && this.screen();
    if (!screen) return;
    const format = formatOf(screen);
    const detail = format === 'adaptive' ? ADAPTIVE_SHAPE : pageOf(GRIDS[format]);
    const said = `${detail.width} ${detail.height}`;
    if (said === this.shapeSaid) return;
    this.shapeSaid = said;
    this.dispatchEvent(new CustomEvent('zellige-shape', { detail }));
  }

  /** The size of the pages in sight, in the measures of the pages. */
  private stageSize() {
    return stepsOf(this.shape);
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

  // Two views of different sizes slide in the whole window, each at its own size.
  private split(own: Screen | undefined): Shape | undefined {
    const { leaving } = this.navigation;
    if (!own || !leaving || !this.room) return undefined;
    const shape = this.arranged(this.front(leaving.step.view, own));
    const [one, other] = [stepsOf(shape), this.stageSize()];
    const same =
      one.width === other.width && one.height === other.height && shape.scale === this.shape.scale;
    return same ? undefined : shape;
  }

  /** Where a view stands in the window, when the stage takes all of it. */
  private placeStyle(shape: Shape): string {
    const { width, height } = stepsOf(shape);
    const { scale } = shape;
    const room = this.room!;
    return (
      `position:absolute;left:${(room.width - width * scale) / 2}px;` +
      `top:${(room.height - height * scale) / 2}px;width:${width}px;height:${height}px;` +
      `transform:scale(${scale});transform-origin:0 0`
    );
  }

  protected override render() {
    const own = this.picking || this.removed ? undefined : this.screen();
    const split = this.split(own);
    const { width, height } = split ? this.room! : this.stageSize();
    const scale = split ? 1 : this.scale;
    return html`<div
        class=${this.link.lostAt ? 'stage offline' : 'stage'}
        style="width:${width}px;height:${height}px;margin:${-height / 2}px 0 0 ${-width / 2}px;transform:scale(${scale});visibility:${this.sleep.asleep ? 'hidden' : 'visible'}"
      >
        ${this.removed ? removedView(this.text, () => this.replug()) : this.renderViews(own, split)}
        ${lostCard(this.hass, this.link, this.retrying, this.text, () => this.retry())}
        ${this.renderListing()}
        ${alertView(this.unseen(), this.text, () => this.markSeen(), this.shutoff(this.unseen()))}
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
    if (this.card !== undefined) return 0;
    const kept = this.memory.read();
    return this.asked === null && kept !== null ? veilOpacity(this.levels?.[kept]) : 0;
  }

  private renderSleep() {
    const own = this.screen();
    const rooms = this.rooms;
    const scope = own ? scopeOfRooms(roomsOf(own)) : ({ kind: 'house' } as const);
    return sleepView({
      hass: this.hass,
      now: this.now,
      temperature: own
        ? measuresOf(
            this.hass,
            // Its temperature alone, and nothing added: no room is read.
            { header: { temperature: own.header.temperature, humidity: null, third: null } },
            undefined,
          )[0]?.value
        : undefined,
      // A screen that does not want the reminder says only the time, the date and the temperature.
      lights:
        rooms && !this.removed && own?.remind_lights !== false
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
      this.picking = false;
      this.reset();
    }
    this.requestUpdate();
  }

  // A panel that never sleeps comes back to its screen on its own (FR-026).
  private wandered() {
    const own = this.screen();
    if (own && delayOf(own) === null) this.goRoot();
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
    const button = this.renderRoot.querySelector<HTMLElement>('.alert-seen:not(.alert-shut)');
    if (button && this.shadowRoot?.activeElement !== button) button.focus();
  }

  /** The view in front and, while it slides, the one leaving: the older one below. */
  private layers(): Layer[] {
    const { depth, top, leaving } = this.navigation;
    const current: Layer = {
      key: `${depth} ${viewKey(top.view)}`,
      step: top,
      depth,
      front: true,
      look: leaving ? (leaving.motion === 'push' ? 'enter' : 'return') : '',
    };
    if (!leaving) return [current];
    const gone: Layer = {
      key: `${leaving.depth} ${viewKey(leaving.step.view)}`,
      step: leaving.step,
      depth: leaving.depth,
      front: false,
      look: leaving.motion === 'push' ? 'recede' : 'leave',
    };
    return leaving.depth < depth ? [gone, current] : [current, gone];
  }

  private renderViews(own: Screen | undefined, split: Shape | undefined) {
    // Nothing until the screens arrive: the paper, not a message that flashes.
    if (!this.layout) return nothing;
    if (!own) return this.renderWaiting();
    return html`${repeat(
      this.layers(),
      (layer) => layer.key,
      (layer) => this.renderLayer(layer, own, split),
    )}
    ${this.renderSheet()}`;
  }

  private renderLayer(layer: Layer, own: Screen, split: Shape | undefined) {
    const front = this.front(layer.step.view, own) ?? this.current(own);
    const shape = layer.front ? this.shape : (split ?? this.shape);
    const scrolls = front.house && !this.summary(own);
    return html`<div
      class=${layer.look ? `view ${layer.look}` : 'view'}
      aria-hidden=${layer.front ? nothing : 'true'}
      @animationend=${(event: Event) => {
        if (event.target === event.currentTarget) this.navigation.still();
      }}
    >
      <div class="place" style=${split ? this.placeStyle(shape) : nothing}>
        ${
          scrolls
            ? this.renderSections(front, layer, own)
            : this.renderTrack(front, layer, own, shape)
        }
      </div>
    </div>`;
  }

  private renderTrack(front: Front, layer: Layer, own: Screen, shape: Shape) {
    const pages = this.pagesFor(front, own, shape.box);
    const position = layer.front ? this.slide.value : layer.step.page;
    return html`<div class="track" style="transform:translateX(${-position * shape.box.width}px)">
        ${repeat(
          pages,
          (page) => page.key,
          (page, index) => this.renderPageOf(page, index, own, position, layer, shape, front),
        )}
      </div>
      ${this.renderDots(pages, layer, shape)}`;
  }

  /** What the header of a view says beside its name. */
  private extrasOf(front: Front, depth: number, own: Screen): Extras {
    const text = this.text;
    const back = depth > 0 ? { back: this.backTo(depth, own) } : {};
    if (front.house) {
      const weather = weatherOf(this.hass, this.layout?.home.weather ?? this.rooms?.weather[0]);
      return { weather, ...back };
    }
    const { screen } = front;
    return {
      measures: measuresOf(this.hass, screen, this.rooms),
      badge: openBadge(this.hass?.states, this.rooms, roomsOf(screen), text),
      ...back,
      ...this.homeButton(screen, depth, own),
    };
  }

  // On the screen of a room, unless the person came from « Maison » (FR-026).
  private homeButton(screen: Screen, depth: number, own: Screen) {
    const steps = this.navigation.steps.slice(0, depth + 1);
    const came = steps.some((step) => step.view.kind === 'house');
    if (came || own.id === HOME_SCREEN_ID || roomsOf(screen).length === 0) return {};
    return { home: { label: this.text('wall_home'), go: () => this.push({ kind: 'house' }) } };
  }

  private backTo(depth: number, own: Screen) {
    const name = this.front(this.navigation.steps[depth - 1]!.view, own)?.screen.name ?? own.name;
    return { name, label: this.text('wall_back_to', { name }), go: () => this.back() };
  }

  private renderPageOf(
    page: ViewPage,
    index: number,
    own: Screen,
    position: number,
    layer: Layer,
    shape: Shape,
    front: Front,
  ) {
    // Only the pages in sight are there to read, touch or tab to.
    const { across, down, box } = shape;
    const hidden = index <= position - 1 || index >= position + across * down;
    const place = `${pageStyle(box)}left:${down > 1 ? 0 : index * box.width}px;top:${down > 1 ? index * box.height : 0}px;visibility:${hidden ? 'hidden' : 'visible'}`;
    const head: PageHead = {
      name: page.screen.name,
      phrase: '',
      time: clockText(this.hass, this.now),
      hold: () => this.pick(),
      extras: this.extrasOf(front, layer.depth, own),
    };
    if (page.cards) return this.renderCards(page.cards, head, place, hidden, box);
    return html`<zellige-page
      style=${place}
      aria-hidden=${hidden ? 'true' : nothing}
      .box=${box.format === 'square' ? undefined : box}
      .page=${page}
      .head=${head}
      .hass=${this.hass}
      .localize=${this.localize}
      .rooms=${this.rooms}
      .events=${this.ahead}
      .screens=${this.layout?.screens}
      .commands=${this.commands}
      .revision=${this.commands.revision}
      @zellige-open=${(event: Event) => this.openSheet(page, event.target as ZelligeTile)}
      @zellige-visit=${(event: Event) => this.visit((event as CustomEvent<string>).detail)}
      @zellige-capsule=${(event: Event) => this.more((event as CustomEvent<string>).detail)}
    ></zellige-page>`;
  }

  /** The bar of « Maison », whose lights are those of the whole house. */
  private houseRow(): Capsule[] {
    return barOf(
      this.hass,
      this.rooms,
      { actions: this.layout?.home.actions, areas: [], place: HOME_SCREEN_ID },
      this.ahead,
      this.text,
    );
  }

  private drawHouseRow(capsules: Capsule[]) {
    return drawRow(
      capsules,
      {
        label: this.text('wall_actions'),
        status: (key) => this.commands.pending(key)?.status,
        press: (key) => {
          const one = this.houseRow().find((each) => each.key === key);
          if (one?.go) this.more(key);
          else if (one?.command && this.hass) this.commands.send(this.hass, one.command);
        },
      },
      this.text,
    );
  }

  private renderCards(
    rooms: HomeRoom[],
    head: PageHead,
    place: string,
    hidden: boolean,
    box: Geometry,
  ) {
    const capsules = this.houseRow();
    const rowed = capsules.length > 0;
    const top = (rowed ? withRow(box) : box).top;
    return html`<div
      class=${rowed ? 'page summary rowed' : 'page summary'}
      style=${place}
      aria-hidden=${hidden ? 'true' : nothing}
    >
      ${header(head.name, '', head.time, { ...head.extras, compact: true }, true)}
      ${this.drawHouseRow(capsules)}
      ${
        this.home
          ? cards(this.houseContext(), rooms, `top:${top}px`)
          : html`<p class="loading">${this.text('wall_loading')}</p>`
      }
    </div>`;
  }

  private renderSections(front: Front, layer: Layer, own: Screen) {
    const room = this.room!;
    const grid = sectionGrid(room.width);
    const extras = this.extrasOf(front, layer.depth, own);
    const top = html`${header(front.screen.name, '', clockText(this.hass, this.now), extras, true)}
    ${this.drawHouseRow(this.houseRow())}
    ${this.home ? nothing : html`<p class="loading">${this.text('wall_loading')}</p>`}`;
    return sections(this.houseContext(), this.shownRooms(), grid, top);
  }

  private houseContext(): House {
    return {
      hass: this.hass,
      rooms: this.rooms,
      localize: this.localize,
      text: this.text,
      commands: this.commands,
      open: (area) => this.push({ kind: 'room', area }),
      sheet: (area, tile) => this.openSectionSheet(area, tile),
    };
  }

  private renderDots(pages: ViewPage[], layer: Layer, shape: Shape) {
    const { across, down } = shape;
    const seen = across * down;
    const count = pages.length;
    // Every page in sight: nothing to turn to.
    if (count <= seen) return nothing;
    const index = layer.front ? this.page : layer.step.page;
    const rowed = this.capsulesOn(pages[0]!).length > 0;
    const label = this.text('wall_page_of', { page: index + 1, total: count });
    const dots = drawDots({ count, index, seen, label });
    return rowed ? html`<div class="rowed">${dots}</div>` : dots;
  }

  /** The row of a page, which moves its tiles down. */
  private capsulesOn(page: ViewPage): Capsule[] {
    if (page.cards) return this.houseRow();
    return capsulesOfPage(this.hass, this.rooms, page, this.ahead, this.localize);
  }

  /** The rooms « Maison » shows: a hidden one is left out, and can still be opened. */
  private shownRooms(): HomeRoom[] {
    return (this.home ?? []).filter((room) => !room.hidden);
  }

  private houseScreen(): Screen {
    const name = this.text('wall_home');
    if (this.houseKept?.name !== name) this.houseKept = houseScreen(name);
    return this.houseKept;
  }

  // The same screen for the same room: its tiles are not drawn again for nothing.
  private composed(area: string, own: Screen): Screen | undefined {
    const room = this.home?.find((one) => one.area_id === area);
    if (!room) return undefined;
    const format = this.summary(own) ? 'square' : 'adaptive';
    const kept = this.composing.get(area);
    if (kept && kept.room === room && kept.own === own && kept.format === format) {
      return kept.screen;
    }
    const screen = composedScreen(room, format, own);
    this.composing.set(area, { room, own, format, screen });
    return screen;
  }

  private front(view: View, own: Screen): Front | undefined {
    if (view.kind === 'root') return { screen: own, house: own.id === HOME_SCREEN_ID };
    if (view.kind === 'house') return { screen: this.houseScreen(), house: true };
    const screen =
      view.kind === 'screen'
        ? this.layout?.screens.find((one) => one.id === view.id)
        : (screenOfRoom(this.layout?.screens ?? [], view.area) ?? this.composed(view.area, own));
    return screen && { screen, house: false };
  }

  /** The view in front, and the screen of this panel when what was open is gone. */
  private current(own: Screen): Front {
    return this.front(this.navigation.top.view, own) ?? this.front({ kind: 'root' }, own)!;
  }

  // What was open and is gone, with what was opened from it, closes.
  private prune() {
    const own = this.screen();
    if (!own) return;
    const gone = this.navigation.steps.findIndex(
      (step, at) => at > 0 && !this.front(step.view, own),
    );
    if (gone < 0) return;
    this.navigation.cut(gone);
    this.open = undefined;
    this.goTo(this.navigation.top.page, true);
  }

  /**
   * The square panel says each room in a card; a window that is taller, wider or large shows
   * them one after the other, and scrolls (FR-022 and FR-023).
   */
  private summary(own: Screen): boolean {
    const room = this.room;
    if (!room) return true;
    const long = Math.max(room.width, room.height);
    const short = Math.min(room.width, room.height);
    if (long / short > 1.25) return false;
    return own.id === HOME_SCREEN_ID ? short <= 600 : formatOf(own) === 'square';
  }

  private arranged(front?: Front): Shape {
    const own = this.screen();
    const room = this.room;
    // The list of screens stands on the page of the screen that was in front.
    const shown = front ?? (own && this.current(own));
    if (room && own && shown?.house && !this.removed && !this.summary(own)) {
      return { across: 1, down: 1, scale: 1, box: geometryOf('adaptive', room) };
    }
    const box = geometryOf(formatOf(this.removed ? undefined : shown?.screen), room);
    if (!room) return { across: 1, down: 1, scale: this.scale, box };
    // Square pages keep their size, one or two in sight; the others fill the room, one at a time.
    if (box.format !== 'square') return { across: 1, down: 1, scale: box.scale, box };
    const count = own && shown ? this.pagesFor(shown, own, box).length : 0;
    return { ...arrange(room.width, room.height, count), box };
  }

  /** The pages of a view; none for one that scrolls. */
  private pagesFor(front: Front, own: Screen, box: Geometry): ViewPage[] {
    if (!this.layout) return [];
    if (!front.house) return screenPages(front.screen, box);
    if (!this.summary(own)) return [];
    const rooms = this.shownRooms();
    const pages: ViewPage[] = [];
    for (let at = 0; at === 0 || at < rooms.length; at += CARDS) {
      const cards = rooms.slice(at, at + CARDS);
      pages.push({ key: `house:${at}`, kind: 'home', screen: front.screen, tiles: [], cards });
    }
    return pages;
  }

  /** The pages of the view in front. */
  private pages(): ViewPage[] {
    const own = this.picking || this.removed ? undefined : this.screen();
    if (!own) return [];
    return this.pagesFor(this.current(own), own, this.shape.box);
  }

  private goTo(index: number, now: boolean) {
    this.page = index;
    if (now) this.slide.jump(index);
    else this.slide.to(index);
    this.requestUpdate();
  }

  private sectionsInFront(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.view:not(.leave):not(.recede) .sections');
  }

  private scrollBack() {
    const sections = this.restore === undefined ? null : this.sectionsInFront();
    if (!sections) return;
    sections.scrollTop = this.restore!;
    this.restore = undefined;
  }

  /** Where the person is in the view in front. */
  private place(): Place {
    return { page: this.page, scroll: this.sectionsInFront()?.scrollTop ?? 0 };
  }

  private push(view: View) {
    if (!this.screen()) return;
    this.open = undefined;
    this.navigation.push(view, this.place());
    this.goTo(0, true);
  }

  private back() {
    const before = this.navigation.back(this.place());
    if (!before) return;
    this.open = undefined;
    this.restore = before.scroll;
    this.goTo(before.page, true);
  }

  // All the way back, to the first page of the screen of this panel.
  private goRoot() {
    if (!this.navigation.home(this.place())) return;
    this.open = undefined;
    this.goTo(0, true);
  }

  /** Nothing of what was opened stays. */
  private reset() {
    this.open = undefined;
    this.listing = undefined;
    this.navigation.reset();
    this.restore = undefined;
    this.goTo(0, true);
  }

  /** The tile of a room, on a screen: it opens the screen of that room. */
  private visit(id: string) {
    this.push({ kind: 'screen', id });
  }

  // No screen yet, none left, or another one to give: the list of the screens.
  private renderWaiting() {
    // A card shows its screen or says it is gone: there is no other one to give.
    if (this.card !== undefined) {
      return header(this.text('wall_card_gone'), '', clockText(this.hass, this.now));
    }
    // An address that names no screen: there is nothing to give to a window that keeps nothing.
    if (this.asked !== null) {
      return header(
        this.text('wall_none_title'),
        this.text('wall_none_hint'),
        clockText(this.hass, this.now),
      );
    }
    // « Maison » is one of them as soon as there is something in it.
    const screens = [...(this.layout?.screens ?? [])];
    if (this.shownRooms().length > 0) screens.push(this.houseScreen());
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
    this.reset();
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
    if (this.asked !== null || this.card !== undefined) return;
    this.open = undefined;
    this.navigation.still();
    this.picking = true;
  }

  // The finger that goes from side to side turns the pages (FR-019).
  private listenToSwipe() {
    const stage = this.renderRoot.querySelector<HTMLElement>('.stage');
    if (this.swiping || !stage) return;
    this.swiping = swipe(stage, {
      enabled: () =>
        !this.open &&
        !this.listing &&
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

  private renderSheet() {
    const found = this.found();
    if (!found) return nothing;
    const { tile, scope, pending } = found;
    const place = this.sheetSpot();
    return html`<zellige-sheet
      style=${this.sheetBox(place)}
      .around=${this.around(place)}
      .hass=${this.hass}
      .tile=${tile}
      .rooms=${this.rooms}
      .view=${this.layout?.settings.energy_view ?? 'a'}
      .scope=${scope}
      .from=${this.open!.from}
      .commands=${this.commands}
      .pending=${this.commands.pending(pending)}
      .revision=${this.commands.revision}
      .localize=${this.localize}
      .local=${this.card !== undefined}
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

  /** The open full screen's tile, and where it is: a page, or a section of « Maison ». */
  private found():
    | { tile: Tile; scope: Scope; pending: string; page?: ViewPage; placed?: PlacedTile }
    | undefined {
    const key = this.open?.key;
    if (!key) return undefined;
    if (key.startsWith('event ')) {
      const entity_id = key.slice('event '.length);
      const tile: Tile = { kind: 'entity', size: 'small', entity_id };
      return { tile, scope: HOUSE, pending: entity_id };
    }
    for (const room of this.shownRooms()) {
      for (const device of room.devices) {
        if (key !== `section ${room.area_id} ${device.entity_id}`) continue;
        const tile = tileOfDevice(device);
        return { tile, scope: this.scopeIn(room.area_id), pending: device.entity_id };
      }
    }
    for (const page of this.pages()) {
      for (const tile of page.tiles) {
        if (keyOf(page, tile) !== key) continue;
        return { tile, scope: scopeOf(page), pending: pendingKey(page, tile), page, placed: tile };
      }
    }
    return undefined;
  }

  private scopeIn(area: string): Scope {
    let scope = this.scopes.get(area);
    if (!scope) this.scopes.set(area, (scope = { kind: 'room', area }));
    return scope;
  }

  /** Where a tile stands, in the measures of the full screen. */
  private frameOf(pages: ViewPage[], page: ViewPage, tile: PlacedTile): Frame {
    const { down } = this.shape;
    const rowed = this.capsulesOn(page).length > 0;
    const box = rowed ? withRow(this.shape.box) : this.shape.box;
    const index = pages.findIndex((one) => one.key === page.key);
    const place = tilePlace(box, tile);
    const sheet = this.sheetSpot();
    const x = place.x + (down > 1 ? 0 : (index - this.slide.value) * box.width);
    const y = place.y + (down > 1 ? index * box.height : 0);
    return {
      x: (x - sheet.x) / sheet.scale,
      y: (y - sheet.y) / sheet.scale,
      width: place.width / sheet.scale,
      height: place.height / sheet.scale,
      radius: (tile.size === 'large' || tile.size === 'tall' ? 24 : 20) / sheet.scale,
    };
  }

  private openSheet(from: ViewPage, element: ZelligeTile) {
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

  // A section scrolls: its tile is where the browser drew it.
  private openSectionSheet(area: string, element: ZelligeTile) {
    const stage = this.renderRoot.querySelector<HTMLElement>('.stage');
    if (this.open || !stage) return;
    const at = element.getBoundingClientRect();
    const base = stage.getBoundingClientRect();
    const sheet = this.sheetSpot();
    this.open = {
      key: `section ${area} ${element.tile!.entity_id}`,
      from: {
        x: (at.left - base.left - sheet.x) / sheet.scale,
        y: (at.top - base.top - sheet.y) / sheet.scale,
        width: at.width / sheet.scale,
        height: at.height / sheet.scale,
        radius: 20 / sheet.scale,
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
    const chosen = this.card ?? this.asked ?? this.memory.read();
    if (chosen === HOME_SCREEN_ID) return this.houseScreen();
    // Not the first one when it is gone: the panel asks again (FR-026).
    return this.layout?.screens.find((screen) => screen.id === chosen);
  }

  // A window opened on the address of a screen is a look at it: it never says it is a panel.
  private present() {
    if (this.card !== undefined) return;
    this.presence.update(this.hass, this.memory.read(), this.asked !== null, {
      page: this.shownPage(),
      asleep: this.sleep.asleep,
    });
  }

  /** `1` to `5`, or `home` on « Maison »: the page in front, when it is one of this panel's. */
  private shownPage(): string | null {
    // The pages of another room, the list of screens and the look at an address are not it.
    if (this.picking || this.removed || this.asked !== null) return null;
    const own = this.screen();
    if (!own) return null;
    if (this.current(own).house) return 'home';
    if (this.navigation.depth > 0) return null;
    const page = this.pages()[this.page];
    if (!page) return null;
    // An adaptive page may take several pages of the window: the number is the screen's.
    return String(page.number ?? this.page + 1);
  }

  private follow() {
    this.layoutFeed.update(this.hass);
    this.roomsFeed.update(this.hass);
    // The dimming is that of a panel.
    if (this.card === undefined) this.displayFeed.update(this.hass);
    this.homeFeed.update(this.hass);
    // As the signal of presence, which only a panel sends.
    if (this.addressRead && this.asked === null && this.hass?.callWS) {
      this.followFeed ??= new Subscription<PanelStateEvent>(
        followPanel(this.presence.id()),
        (event) => this.panelState(event.state),
      );
      this.followFeed.update(this.hass);
    } else this.followFeed?.stop();
    if (this.hass) this.commands.update(this.hass);
  }

  // Deleted, the panel says so; sent back to the list, it forgets its screen (FR-050, FR-051).
  private panelState(state: PanelState) {
    if (state === 'linked') this.removed = false;
    if (state !== 'deleted' && state !== 'dissociated') return;
    cancelGestures();
    this.memory.forget();
    this.picking = false;
    this.reset();
    this.removed = state === 'deleted';
    this.sleep.touch();
    // The server waits to be told the panel shows no screen.
    if (state === 'dissociated') this.presence.again();
    this.requestUpdate();
  }

  private replug() {
    if (!this.hass) return;
    // The feed says when it is done; a failure leaves the button to press again.
    void restorePanel(this.hass, this.presence.id()).catch(() => {});
  }

  // The colours live on the host, where the tiles inherit them.
  private paint() {
    const own = this.screen();
    const dark = isDark(own?.mode ?? 'auto', this.hass?.states);
    // The colour of the screen in front, a visited room's own one included; the mode stays
    // the panel's.
    const color = colorOf(own && this.current(own).screen, this.layout?.settings);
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
    if (this.language !== language) return;
    if (this.card === undefined || !this.hass?.localize) this.localize = localize;
  }

  // The cards of one page ask for the texts at the same time, and Home Assistant answers all
  // but the first before it has them: a card reads them where they arrive, in `hass.localize`.
  private followTexts() {
    if (this.card !== undefined && this.hass?.localize) this.localize = this.hass.localize;
  }
}

// The same file can be loaded twice on one page (B-11).
if (!customElements.get('zellige-wall')) {
  customElements.define('zellige-wall', ZelligeWall);
}
