// The view of an adaptive screen (specs/004-screen-formats, histoire 3), in the place of the grid
// of screen-view.ts: its tiles have no place, they are ordered. The list in the middle is what is
// edited, the previews above show what a phone, a tablet and a computer make of it. The other
// parts are those of the grid (devices, settings of a tile, suggestions, pages, page « Maison »,
// windows that ask), and their events stop here. Nothing here ever commands a device (FR-002).
import { css, html, LitElement, nothing, unsafeCSS, type PropertyValues } from 'lit';

import { ADAPTIVE_PLACES, homeTilesOf, placesOf, unplaced } from '@zellige/shared/formats';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { HomePage, Layout, Mode, NewScreen, Screen, Size, Tile } from '@zellige/shared/layout';
import { openWall } from '@zellige/shared/parent';
import { sayer } from '@zellige/shared/strings';
import { isDark } from '@zellige/shared/theme';

import { iconSvg } from '../../icon';
import type { KeyAction } from '../../keys';
import { BAR_HEIGHT, type Section } from '../../phone/bar';
import '../../phone/bar';
import { PHONE_WIDTH, PhoneLayout } from '../../phone/layout';
import '../../phone/sheet';
import '../../pickers/device';
import '../../pickers/icon';
import '../../pickers/scene-action';
import { tileFor, whereIs } from '../../pickers/refs';
import type { AddOption, DirectPlan } from '../../place';
import { go } from '../../route';
import { Saver, type Target } from '../../saving';
import { edited, type Draft } from '../../store/draft';
import type { EditorState } from '../../store/store';
import { editorStyles } from '../../styles';
import '../../suggestions/suggest';
import { waiting } from '../../suggestions/suggest';
import '../add';
import type { PageFullInput } from '../add';
import { defaultIcon, labelOf, listing, type Names } from '../devices';
import '../devices';
import { appendTile, patchTile, removeTile } from '../edits';
import { asScreen, SHARED, sharedBy } from '../home/home';
import '../home/list';
import type { ZelligeEdHomeList } from '../home/list';
import '../home/settings';
import { addPage, canAddPage, movePage, removePage } from '../pages/pages';
import '../remove';
import type { ZelligeEdScreen } from '../screen-view';
import '../tabs';
import type { ZelligeEdTabs } from '../tabs';
import '../tile-settings';
import {
  addTile,
  fitting,
  listOf,
  moveTile,
  pageWithRoom,
  planAdaptive,
  restoreTile,
  roomFor,
  sizeFits,
  type Rank,
} from './arrange';
import './list';
import type { ZelligeEdOrderList } from './list';
import './preview';
import { DEVICES, type Device } from './preview';

/** What screen-view.ts shows for an adaptive screen. */
export const orderView = (view: ZelligeEdScreen) =>
  html`<zellige-ed-order
    .hass=${view.hass}
    .localize=${view.localize}
    .state=${view.state}
    .saver=${view.saver}
    .revision=${view.revision}
    .screenId=${view.screenId}
    .draft=${view.draft}
    .suggesting=${view.suggesting}
  ></zellige-ed-order>`;

/** The identifier the previews give a screen that is not created yet (as the proposal does). */
const DRAFT_ID = 'proposal';

/** The draft keeps no identifier and no version: the server gives them at the creation. */
function withoutIdentity(screen: Screen): NewScreen {
  const copy: Partial<Screen> = { ...screen };
  delete copy.id;
  delete copy.rev;
  return copy as NewScreen;
}

/** `Saver` writes the page « Maison » of the square format: this one names the adaptive one. */
function adaptiveHass(hass: Hass): Hass {
  return {
    ...hass,
    callWS: <T>(message: Record<string, unknown>) =>
      hass.callWS
        ? hass.callWS<T>(
            message['type'] === 'zellige/home/save' ? { ...message, format: 'adaptive' } : message,
          )
        : Promise.reject(new Error('No connection to Home Assistant')),
  };
}

/** Where the line at `index` is once the line `from` went to `to` in the same list. */
function rankAfter(index: number, from: number, to: number): number {
  if (index === from) return to;
  if (from < index && index <= to) return index - 1;
  if (to <= index && index < from) return index + 1;
  return index;
}

interface Moving {
  from: Rank;
  to: Rank;
  via: 'keyboard' | 'pointer';
}

interface Removed extends Rank {
  tile: Tile;
  name: string;
}

interface Asking {
  entityId: string;
  input: PageFullInput;
}

export class ZelligeEdOrder extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    state: { attribute: false },
    saver: { attribute: false },
    revision: { attribute: false },
    screenId: { attribute: false },
    draft: { attribute: false },
    suggesting: { attribute: false },
    page: { state: true },
    home: { state: true },
    picked: { state: true },
    moving: { state: true },
    look: { state: true },
    device: { state: true },
    choosingIcon: { state: true },
    choosing: { state: true },
    asking: { state: true },
    removed: { state: true },
    refused: { state: true },
    blocked: { state: true },
    announcement: { state: true },
    section: { state: true },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        display: block;
      }
      header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px 16px;
        margin-bottom: 16px;
      }
      h1 {
        margin: 0;
        font-size: 22px;
      }
      h2 {
        margin: 0;
        font-size: 16px;
      }
      .back {
        gap: 6px;
        padding: 0 12px;
      }
      .wall {
        margin-left: auto;
      }
      .back svg {
        width: 18px;
        height: 18px;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.6;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .sr {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .previews {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-bottom: 16px;
        padding: 8px 16px 12px;
        border-radius: 14px;
        background: var(--ed-well);
      }
      .top {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 16px;
      }
      /* The sentence takes the room between the title and the light or dark of the previews. */
      .top .note {
        flex: 1 1 280px;
      }
      .choice {
        display: inline-flex;
        flex-wrap: wrap;
        box-sizing: border-box;
        padding: 3px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-surface);
      }
      .choice button {
        min-height: 44px;
        padding: 0 14px;
        border: 0;
        border-radius: 8px;
        background: none;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
      }
      .choice button[aria-pressed='true'] {
        background: var(--ed-accent);
        color: var(--ed-on-accent);
      }
      /* The frames grow with their own shape, so that all have the same height. */
      .row {
        display: flex;
        align-items: flex-start;
        justify-content: center;
        gap: 16px;
      }
      /* A frame is never wider than its height allows, even when the row has room to spare. */
      .row > * {
        max-width: 420px;
      }
      .note,
      .hint {
        margin: 0;
        color: var(--ed-muted);
        font-size: 13px;
        line-height: 1.4;
      }
      .places {
        margin: 0;
        font-size: 14px;
        font-weight: 600;
      }
      .zones {
        display: grid;
        grid-template-columns: minmax(220px, 300px) minmax(0, 1fr) minmax(240px, 320px);
        gap: 24px;
        align-items: start;
      }
      .middle,
      .side {
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
      }
      .blocked {
        margin: 0;
        color: var(--ed-danger);
        font-size: 14px;
      }
      zellige-ed-devices[hidden],
      zellige-ed-home-list[hidden],
      .previews[hidden],
      .middle[hidden] {
        display: none;
      }
      @media (max-width: ${unsafeCSS(PHONE_WIDTH)}px) {
        :host {
          --ed-bar-h: ${BAR_HEIGHT}px;
        }
        header {
          gap: 8px 12px;
          margin-bottom: 8px;
        }
        h1 {
          flex: 1 1 8ch;
          min-width: 8ch;
          overflow-wrap: anywhere;
        }
        .wall {
          order: 2;
          flex: 1 1 auto;
          margin-left: 0;
        }
        zellige-ed-tabs {
          order: 3;
          flex: 1 0 100%;
        }
        .previews {
          padding: 8px;
        }
        .devices button {
          flex: 1;
        }
        .zones {
          grid-template-columns: minmax(0, 1fr);
          gap: 12px;
        }
        /* The sheet covers the foot of the window: the list leaves room to scroll above it. */
        .zones.sheeted {
          --ed-sheet-room: 50vh;
          padding-bottom: 50vh;
        }
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare state?: EditorState;

  declare saver?: Saver;

  declare revision?: number;

  declare screenId?: string;

  declare draft?: Draft | undefined;

  declare suggesting?: boolean;

  /** The page in front, from 0. */
  declare private page: number;

  /** The tab « Maison » is in front: its page is then the only one the views see. */
  declare private home: boolean;

  declare private picked: Rank | undefined;

  declare private moving: Moving | undefined;

  declare private look: Mode | undefined;

  /** The width shown on a phone, which has room for one preview. */
  declare private device: Device['id'];

  declare private choosingIcon: boolean;

  declare private choosing: 'scene' | 'device' | undefined;

  declare private asking: Asking | undefined;

  declare private removed: Removed | undefined;

  /** Counts the gestures that were refused, so the fields go back to what is saved. */
  declare private refused: number;

  /** Why the last gesture was refused, when it is about the places of a page. */
  declare private blocked: string;

  declare private announcement: string;

  declare private section: Exclude<Section, 'suggestions' | 'settings'>;

  private readonly layout = new PhoneLayout(this);

  private readonly text = sayer(() => this.localize);

  /** The shared adaptive page « Maison », written through its own copy (saving.ts). */
  private readonly shared = new Saver(
    () => this.requestUpdate(),
    () => this.adaptiveLayout(),
  );

  private drawn?: { from: NewScreen; screen: Screen };

  private homeDrawn?: { real: Screen; home: HomePage; screen: Screen };

  /** A tile with the place its settings are asked for: it keeps the same object (see below). */
  private readonly alone = new WeakMap<Tile, Tile>();

  private frontKey = '';

  private readonly handlers: Record<string, (detail: never) => void> = {
    'zellige-ed-pick': (detail: Rank) => this.pick(detail),
    'zellige-ed-order-step': (detail: { index: number; delta: -1 | 1 }) => this.step(detail),
    'zellige-ed-order-drag': (detail: DragDetail) => this.dragged(detail),
    'zellige-ed-move-start': (detail: { page?: number; index?: number }) =>
      this.startMove(detail?.page ?? this.picked?.page, detail?.index ?? this.picked?.index),
    'zellige-ed-move-key': (detail: { action: KeyAction }) => this.moveKey(detail.action),
    'zellige-ed-page': (detail: { page: number }) => {
      this.leave();
      this.page = detail.page;
    },
    'zellige-ed-page-home': () => {
      this.leave();
      this.home = true;
      this.page = 0;
    },
    'zellige-ed-page-add': () => this.pageAdd(),
    'zellige-ed-page-remove': (detail: { page: number }) => this.pageRemove(detail.page),
    'zellige-ed-page-move': (detail: { from: number; to: number }) => this.pageMove(detail),
    'zellige-ed-add': (detail: { entityId: string; size?: Size; page?: number }) =>
      this.add(detail),
    'zellige-ed-home-add': (detail: { tile: Tile }) => {
      if (this.home) this.placeOnHome(detail.tile);
    },
    'zellige-ed-home-mode': (detail: { own: boolean }) => this.homeMode(detail.own),
    'zellige-ed-home-weather': (detail: { weather: string }) => this.homeWeather(detail.weather),
    'zellige-ed-home-reload': () => void this.shared.reload(SHARED),
    'zellige-ed-retry': () => this.shared.retry(SHARED),
    'zellige-ed-patch': (detail: Partial<Tile>) => {
      const at = this.picked;
      if (at) this.change((screen) => patchTile(screen, at.page, at.index, detail));
    },
    'zellige-ed-resize': (detail: { size: Size }) => this.resize(detail.size),
    'zellige-ed-remove': () => this.removePicked(),
    'zellige-ed-undo': () => this.undo(),
    'zellige-ed-undo-expire': () => {
      this.removed = undefined;
    },
    'zellige-ed-icon': () => {
      this.choosingIcon = true;
    },
    'zellige-ed-icon-chosen': (detail: { icon: string | undefined }) => {
      const at = this.picked;
      this.choosingIcon = false;
      if (at) this.change((screen) => patchTile(screen, at.page, at.index, { icon: detail.icon }));
    },
    'zellige-ed-icon-cancel': () => {
      this.choosingIcon = false;
    },
    'zellige-ed-picker': (detail: { kind: 'scene' | 'device' }) => {
      this.choosing = detail.kind;
    },
    'zellige-ed-picker-close': () => {
      this.choosing = undefined;
    },
    'zellige-ed-place-choose': (detail: { option: AddOption }) => {
      const asked = this.asking;
      this.asking = undefined;
      if (asked) this.place(asked.entityId, detail.option);
    },
    'zellige-ed-place-cancel': () => {
      this.asking = undefined;
    },
    'zellige-ed-suggest-aim': () => undefined,
    'zellige-ed-suggest-remove': (detail: { entityId: string }) => {
      const screen = this.screen;
      const at =
        screen &&
        whereIs(
          screen.pages.map((one) => one.tiles),
          detail.entityId,
        );
      if (!at) return;
      this.picked = at;
      this.removePicked();
    },
    'zellige-ed-bar': (detail: { section: Section }) => this.bar(detail.section),
    'zellige-ed-sheet-close': () => {
      this.picked = undefined;
    },
  };

  constructor() {
    super();
    this.page = 0;
    this.home = false;
    this.device = 'phone';
    this.choosingIcon = false;
    this.refused = 0;
    this.blocked = '';
    this.announcement = '';
    this.section = 'page';
  }

  // These events stop here: screen-view.ts, which holds this element, has the gestures of a grid.
  private readonly onEvent = (event: Event) => {
    event.stopPropagation();
    this.handlers[event.type]?.((event as CustomEvent).detail as never);
  };

  private readonly onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && this.moving?.via === 'keyboard') {
      event.preventDefault();
      this.cancelMove();
    }
  };

  override connectedCallback() {
    super.connectedCallback();
    for (const type of Object.keys(this.handlers)) this.addEventListener(type, this.onEvent);
    this.addEventListener('keydown', this.onKeyDown);
  }

  override disconnectedCallback() {
    for (const type of Object.keys(this.handlers)) this.removeEventListener(type, this.onEvent);
    this.removeEventListener('keydown', this.onKeyDown);
    this.shared.close(SHARED);
    super.disconnectedCallback();
  }

  private get target(): Target {
    return { kind: 'screen', id: this.screenId ?? '' };
  }

  /** The screen as it is written. */
  private get real(): Screen | undefined {
    const { draft } = this;
    if (!draft) return this.saver?.current<Screen>(this.target);
    if (this.drawn?.from !== draft.screen) {
      this.drawn = { from: draft.screen, screen: { ...draft.screen, id: DRAFT_ID, rev: 0 } };
    }
    return this.drawn.screen;
  }

  private get homePage(): HomePage | undefined {
    return this.real?.home ?? this.shared.current<HomePage>(SHARED);
  }

  /** What the views work on: the pages of the screen, or the page « Maison » as the only one. */
  private get screen(): Screen | undefined {
    const real = this.real;
    if (!this.home || !real) return real;
    const home = this.homePage;
    if (!home) return real;
    if (this.homeDrawn?.real !== real || this.homeDrawn.home !== home) {
      this.homeDrawn = { real, home, screen: asScreen(real, home) };
    }
    return this.homeDrawn.screen;
  }

  /** The document with, as the shared page, the one the adaptive screens show. */
  private adaptiveLayout(): Layout | undefined {
    const layout = this.state?.layout;
    if (!layout) return undefined;
    const { rev, weather } = layout.home;
    const home = { weather, tiles: homeTilesOf(layout.home, 'adaptive') };
    return { ...layout, home: rev === undefined ? home : { ...home, rev } };
  }

  private names(screen: Screen): Names {
    return {
      hass: this.hass,
      catalog: this.state?.catalog,
      screens: this.state?.layout?.screens ?? [screen],
      say: (key) => this.text(key),
    };
  }

  private nameOf(tile: Tile): string {
    const real = this.real;
    return real ? labelOf(tile, this.names(real)) : '';
  }

  private pageLabel(at: number): string {
    if (this.home) return this.text('wall_home');
    return this.text('editor_screen_page_name', { name: this.real?.name ?? '', number: at + 1 });
  }

  /** A gesture: the saver writes it, or refuses it (no connection, a change elsewhere). */
  private change(next: (screen: Screen) => Screen): boolean {
    const real = this.real;
    const { draft, saver } = this;
    if (!real) return false;
    this.blocked = '';
    // A change while a tile is held would leave the move on another line.
    this.moving = undefined;
    if (draft) {
      const after = next(real);
      this.dispatchEvent(
        new CustomEvent('zellige-ed-draft', {
          detail: edited(draft, () => withoutIdentity(after)),
          bubbles: true,
          composed: true,
        }),
      );
      return true;
    }
    const tilesAfter = (screen: Screen, home: HomePage) =>
      next(asScreen(screen, home)).pages[0]?.tiles ?? home.tiles;
    let done: boolean;
    if (!this.home) {
      done = saver?.edit<Screen>(this.target, next) ?? false;
    } else if (real.home) {
      done =
        saver?.edit<Screen>(this.target, (copy) => ({
          ...copy,
          home: { ...copy.home!, tiles: tilesAfter(copy, copy.home!) },
        })) ?? false;
    } else {
      done = this.shared.edit<HomePage>(SHARED, (copy) => ({
        ...copy,
        tiles: tilesAfter(real, copy),
      }));
    }
    if (!done) this.refused += 1;
    return done;
  }

  protected override willUpdate(changed: PropertyValues) {
    if (changed.has('hass') && this.hass) this.shared.update(adaptiveHass(this.hass));
    if (changed.has('state')) this.shared.observe();
    if (this.home && this.real && !this.real.home) this.shared.open(SHARED);
    else this.shared.close(SHARED);
    const screen = this.screen;
    if (!screen) return;
    // The page or the tile may be gone after a change from elsewhere.
    if (this.page >= screen.pages.length) this.page = Math.max(0, screen.pages.length - 1);
    if (this.picked && !listOf(screen, this.picked.page)[this.picked.index])
      this.picked = undefined;
    const { moving } = this;
    if (moving && !listOf(screen, moving.from.page)[moving.from.index]) this.moving = undefined;
  }

  protected override updated() {
    const key = this.picked ? `${this.picked.page}:${this.picked.index}` : '';
    if (key === this.frontKey) return;
    this.frontKey = key;
    // A line under the sheet of a phone is brought above it.
    if (this.layout.phone && this.picked?.page === this.page) {
      void this.list()?.reveal(this.picked.index);
    }
  }

  // The list is drawn after the view: the focus is put once the line has moved there.
  private async focusRow(index: number, delta?: -1 | 1) {
    await this.updateComplete;
    await this.list()?.focusRow(index, delta);
  }

  private list(): ZelligeEdOrderList | null {
    return this.renderRoot.querySelector('zellige-ed-order-list');
  }

  private tabs(): ZelligeEdTabs | null {
    return this.renderRoot.querySelector('zellige-ed-tabs');
  }

  private pick(at: Rank) {
    this.moving = undefined;
    this.page = at.page;
    this.picked = { page: at.page, index: at.index };
    this.blocked = '';
    this.section = 'page';
    // The settings of the tile take the place of the suggestions.
    if (this.suggesting) go(this, { view: 'screen', id: this.screenId ?? '' });
  }

  /** Back to the pages: what was picked, removed or moved was on the page that is left. */
  private leave() {
    this.home = false;
    this.picked = undefined;
    this.removed = undefined;
    this.moving = undefined;
    this.blocked = '';
  }

  private position(at: Rank, length: number) {
    return { position: at.index + 1, total: length };
  }

  // The arrows of a line, and Shift with an arrow: one step, written on the spot.
  private step({ index, delta }: { index: number; delta: -1 | 1 }) {
    const screen = this.screen;
    const page = this.page;
    if (!screen) return;
    const tiles = listOf(screen, page);
    const to = index + delta;
    const tile = tiles[index];
    if (!tile || to < 0 || to >= tiles.length) return;
    const name = this.nameOf(tile);
    if (!this.change((copy) => moveTile(copy, { page, index }, { page, index: to }))) return;
    const { picked } = this;
    if (picked?.page === page) this.picked = { page, index: rankAfter(picked.index, index, to) };
    this.announcement = this.text('editor_order_moved', {
      name,
      ...this.position({ page, index: to }, tiles.length),
    });
    void this.focusRow(to, delta);
  }

  private startMove(
    page: number | undefined,
    index: number | undefined,
    via: Moving['via'] = 'keyboard',
  ) {
    const screen = this.screen;
    if (!screen || page === undefined || index === undefined) return;
    const tiles = listOf(screen, page);
    const tile = tiles[index];
    if (!tile) return;
    const from = { page, index };
    this.page = page;
    this.blocked = '';
    this.moving = { from, to: from, via };
    if (via !== 'keyboard') return;
    this.picked = from;
    this.announcement = this.text('editor_order_started', {
      name: this.nameOf(tile),
      ...this.position(from, tiles.length),
    });
    void this.focusRow(index);
  }

  private moveKey(action: KeyAction) {
    switch (action.kind) {
      case 'arrow':
        this.stepMove(action.direction === 'up' || action.direction === 'left' ? -1 : 1);
        break;
      case 'page':
        this.pageStepMove(action.delta);
        break;
      case 'drop':
        this.commitMove();
        break;
      case 'cancel':
        this.cancelMove();
        break;
      case 'start':
        break;
    }
  }

  private moved(): Screen | undefined {
    const { moving } = this;
    const screen = this.screen;
    return screen && moving ? moveTile(screen, moving.from, moving.to) : screen;
  }

  private stepMove(delta: -1 | 1) {
    const { moving } = this;
    const moved = this.moved();
    if (!moving || !moved) return;
    const tiles = listOf(moved, moving.to.page);
    const index = Math.min(Math.max(moving.to.index + delta, 0), tiles.length - 1);
    const to = { page: moving.to.page, index };
    this.page = to.page;
    this.moving = { ...moving, to };
    this.announcement = this.text('editor_order_position', {
      name: this.nameOf(tiles[moving.to.index]!),
      ...this.position(to, tiles.length),
    });
    void this.focusRow(index);
  }

  private pageStepMove(delta: 1 | -1) {
    const { moving } = this;
    const screen = this.screen;
    if (!moving || !screen) return;
    const page = Math.min(Math.max(moving.to.page + delta, 0), screen.pages.length - 1);
    const tile = listOf(screen, moving.from.page)[moving.from.index]!;
    if (page === moving.to.page) return;
    const name = this.nameOf(tile);
    let to = moving.from;
    if (page !== moving.from.page) {
      if (!roomFor(listOf(screen, page), tile.size)) {
        this.announcement = this.text('editor_drag_now_full', { name, page: this.pageLabel(page) });
        return;
      }
      to = { page, index: listOf(screen, page).length };
    }
    this.page = page;
    this.moving = { ...moving, to };
    const total = listOf(screen, page).length + (page === moving.from.page ? 0 : 1);
    this.announcement = this.text('editor_order_position_page', {
      name,
      page: this.pageLabel(page),
      ...this.position(to, total),
    });
    void this.focusRow(to.index);
  }

  // A finger or a mouse: the list shows where the line would go; over a tab, the tab says it.
  private dragged({ phase, index, to, client }: DragDetail) {
    if (phase === 'start') {
      this.startMove(this.page, index, 'pointer');
      return;
    }
    const { moving } = this;
    const screen = this.screen;
    if (phase === 'cancel' || !moving || !screen) {
      this.cancelMove();
      return;
    }
    const { from } = moving;
    const over = client && !this.home ? this.tabs()?.pageAt(client.x, client.y) : undefined;
    let next: Rank = { page: from.page, index: to };
    if (over !== undefined && over !== from.page) {
      const tile = listOf(screen, from.page)[from.index]!;
      next = roomFor(listOf(screen, over), tile.size)
        ? { page: over, index: listOf(screen, over).length }
        : from;
    }
    this.moving = { ...moving, to: next };
    if (phase === 'drop') this.commitMove();
  }

  private cancelMove() {
    const { moving } = this;
    if (!moving) return;
    this.moving = undefined;
    this.page = moving.from.page;
    this.announcement = this.text('editor_drag_cancelled');
    if (moving.via === 'keyboard') void this.focusRow(moving.from.index);
  }

  /** The move ends: the line goes where it aims, and the saver writes it. */
  private commitMove() {
    const { moving } = this;
    const screen = this.screen;
    if (!moving || !screen) return;
    const { from, to, via } = moving;
    this.moving = undefined;
    const tile = listOf(screen, from.page)[from.index]!;
    const name = this.nameOf(tile);
    const same = from.page === to.page && from.index === to.index;
    if (same || !this.change((copy) => moveTile(copy, from, to))) {
      this.page = from.page;
      this.announcement = same
        ? this.text('editor_drag_now_same', { name })
        : this.text('editor_drag_done_refused');
      if (via === 'keyboard') void this.focusRow(from.index);
      return;
    }
    const total = listOf(screen, to.page).length + (from.page === to.page ? 0 : 1);
    this.announcement =
      from.page === to.page
        ? this.text('editor_order_moved', { name, ...this.position(to, total) })
        : this.text('editor_drag_done_page', { name, page: this.pageLabel(to.page) });
    this.page = to.page;
    // A finger that drops a line wants to see the list, not the sheet of that tile.
    this.picked = this.layout.phone && via === 'pointer' ? undefined : to;
    if (via === 'keyboard') void this.focusRow(to.index);
  }

  private add({ entityId, size, page }: { entityId: string; size?: Size; page?: number }) {
    const screen = this.screen;
    if (!screen) return;
    if (this.home) {
      this.addToHome(entityId);
      return;
    }
    // A suggestion, which names a page: it goes at the end of the first page with room (T033).
    if (page !== undefined) this.page = pageWithRoom(screen, size ?? 'small') ?? this.page;
    const plan = planAdaptive(screen, this.page, entityId, size);
    if (plan.kind === 'placed') {
      this.page = plan.page;
      this.section = 'page';
      return;
    }
    if (plan.kind === 'direct') {
      this.place(entityId, plan);
      return;
    }
    this.asking = {
      entityId,
      input: {
        plan,
        name: this.nameOf(tileFor(entityId, 'small', { col: 0, row: 0 })),
        pages: screen.pages.map((_, at) => this.pageLabel(at)),
        page: this.page,
        tileNames: listOf(screen, this.page).map((one) => this.nameOf(one)),
      },
    };
  }

  private place(entityId: string, choice: DirectPlan | AddOption) {
    const screen = this.screen;
    if (!screen) return;
    const next = addTile(screen, entityId, choice);
    if (!this.change((copy) => addTile(copy, entityId, choice))) return;
    const at = whereIs(
      next.pages.map((one) => one.tiles),
      entityId,
    );
    if (!at) return;
    // Not `pick`: the suggestions stay open after one of them was added.
    this.page = at.page;
    this.picked = at;
    this.section = 'page';
  }

  private refuseHome(name: string) {
    this.choosing = undefined;
    this.renderRoot.querySelector<ZelligeEdHomeList>('zellige-ed-home-list')?.refuse(name);
  }

  private placeOnHome(tile: Tile) {
    const screen = this.screen;
    if (!screen) return;
    const tiles = listOf(screen, 0);
    if (!roomFor(tiles, tile.size)) {
      this.refuseHome(this.nameOf(tile));
      return;
    }
    const added = unplaced(tile);
    if (this.change((copy) => appendTile(copy, 0, added))) {
      this.pick({ page: 0, index: tiles.length });
    }
  }

  // The choice « Scene or action » on the page « Maison ».
  private addToHome(ref: string) {
    const screen = this.screen;
    if (!screen) return;
    const tiles = listOf(screen, 0);
    const at = whereIs([tiles], ref);
    if (at) {
      this.pick(at);
      return;
    }
    const size = fitting(tiles, ref);
    const tile = tileFor(ref, size ?? 'small', { col: 0, row: 0 });
    if (size) this.placeOnHome(tile);
    else this.refuseHome(this.nameOf(tile));
  }

  private resize(size: Size) {
    const at = this.picked;
    const screen = this.screen;
    if (!at || !screen) return;
    const tiles = listOf(screen, at.page);
    const tile = tiles[at.index];
    if (!tile || tile.size === size) return;
    if (!sizeFits(tiles, at.index, size)) {
      this.refused += 1;
      this.blocked = this.text('editor_order_resize_full', {
        name: this.nameOf(tile),
        page: this.pageLabel(at.page),
        max: ADAPTIVE_PLACES,
      });
      this.announcement = this.blocked;
      return;
    }
    this.change((copy) => patchTile(copy, at.page, at.index, { size }));
  }

  private removePicked() {
    const at = this.picked;
    const screen = this.screen;
    if (!at || !screen) return;
    const tile = listOf(screen, at.page)[at.index];
    if (!tile) return;
    const name = this.nameOf(tile);
    if (!this.change((copy) => removeTile(copy, at.page, at.index))) return;
    this.removed = { tile, page: at.page, index: at.index, name };
    this.picked = undefined;
  }

  private undo() {
    const back = this.removed;
    this.removed = undefined;
    if (!back) return;
    this.change((screen) => restoreTile(screen, back.page, back.index, back.tile) ?? screen);
  }

  private pageAdd() {
    this.leave();
    const screen = this.screen;
    if (!screen || !canAddPage(screen) || !this.change(addPage)) return;
    this.page = screen.pages.length;
  }

  private pageRemove(page: number) {
    const before = this.screen?.pages.length ?? 0;
    if (!this.change((screen) => removePage(screen, page))) return;
    this.leave();
    this.page = Math.min(page, before - 2);
  }

  private pageMove({ from, to }: { from: number; to: number }) {
    this.leave();
    const total = this.screen?.pages.length ?? 0;
    if (!this.change((screen) => movePage(screen, from, to))) return;
    this.page = to;
    this.announcement = this.text('editor_pages_moved', { number: to + 1, total });
  }

  // To an own page: a copy of the shared one, from which the two part. Back: the own page goes.
  private homeMode(own: boolean) {
    const shared = this.shared.current<HomePage>(SHARED);
    if (!shared) return;
    const home = own ? { weather: shared.weather, tiles: structuredClone(shared.tiles) } : null;
    if (this.saver?.edit<Screen>(this.target, (screen) => ({ ...screen, home }))) {
      this.picked = undefined;
      this.removed = undefined;
    }
  }

  private homeWeather(weather: string) {
    if (this.real?.home) {
      this.saver?.edit<Screen>(this.target, (screen) => ({
        ...screen,
        home: { ...screen.home!, weather },
      }));
    } else {
      this.shared.edit<HomePage>(SHARED, (home) => ({ ...home, weather }));
    }
  }

  private bar(section: Section) {
    const id = this.screenId ?? '';
    if (section === 'settings') {
      go(this, { view: 'screen-settings', id });
    } else if (section === 'suggestions') {
      // The suggestions are those of the pages of the screen, not of the page « Maison ».
      if (this.home) this.leave();
      go(this, { view: 'suggestions', id });
    } else {
      this.section = section;
      if (this.suggesting) go(this, { view: 'screen', id });
    }
  }

  private back() {
    if (this.draft) {
      this.dispatchEvent(
        new CustomEvent('zellige-ed-draft-back', { bubbles: true, composed: true }),
      );
      return;
    }
    go(this, { view: 'list' });
  }

  protected override render() {
    const screen = this.screen;
    const real = this.real;
    if (!screen || !real) return html`<p>${this.text('editor_common_loading')}</p>`;
    const { moving, picked } = this;
    const names = this.names(real);
    const shared = this.home ? this.homePage : undefined;
    // Over the tab of another page, the list stays as it is: the line has not left yet.
    const staying = !moving || moving.via === 'keyboard' || moving.to.page === moving.from.page;
    const shown = staying ? this.moved()! : screen;
    const tiles = listOf(shown, this.page);
    const lifted = moving && (staying ? moving.to : moving.from);
    const liftedHere = lifted?.page === this.page ? lifted.index : undefined;
    const here = liftedHere ?? (picked?.page === this.page ? picked.index : undefined);
    const suggesting = !!this.suggesting && !this.draft && !this.home;
    const { phone } = this.layout;
    const listed = phone && !suggesting && this.section === 'devices';
    const selected = picked && listOf(screen, picked.page)[picked.index];
    const sheet = phone && !listed && !suggesting && !moving && selected;
    return html`${this.renderHeader(real)}
      ${
        this.draft || this.home || suggesting || phone
          ? nothing
          : html`<zellige-ed-suggest
              .hass=${this.hass}
              .localize=${this.localize}
              .state=${this.state}
              .screenId=${this.screenId}
              .banner=${true}
            ></zellige-ed-suggest>`
      }
      ${this.renderPreviews(real, shown, here, listed)}
      <div class="zones ${sheet ? 'sheeted' : ''}">
        ${
          shared
            ? html`<zellige-ed-home-list
                ?hidden=${phone && !listed}
                .hass=${this.hass}
                .localize=${this.localize}
                .home=${shared}
                .screen=${real}
                .screens=${names.screens}
                .catalog=${this.state?.catalog}
                .selected=${picked}
              ></zellige-ed-home-list>`
            : nothing
        }
        <zellige-ed-devices
          ?hidden=${this.home || (phone && !listed)}
          .hass=${this.hass}
          .localize=${this.localize}
          .screen=${screen}
          .screens=${names.screens}
          .catalog=${this.state?.catalog}
          .page=${this.page}
          .selected=${picked}
        ></zellige-ed-devices>
        <div class="middle" ?hidden=${listed}>
          ${this.renderList(real, tiles, here, liftedHere)} ${this.renderHomeSettings(real, shared)}
        </div>
        ${
          suggesting
            ? this.renderSuggest(screen)
            : phone
              ? nothing
              : html`<div class="side">
                  ${this.renderBlocked()}
                  ${
                    selected
                      ? this.renderTile(selected, false)
                      : html`<h2>${this.text('editor_tile_title')}</h2>
                          <p class="hint">${this.text('editor_order_none')}</p>`
                  }
                </div>`
        }
      </div>
      ${
        sheet
          ? html`<zellige-ed-sheet .localize=${this.localize} .heading=${this.nameOf(selected)}>
              ${this.renderBlocked()} ${this.renderTile(selected, true)}
            </zellige-ed-sheet>`
          : nothing
      }
      ${phone ? this.renderBar(screen) : nothing}
      <div class="sr" role="status" aria-live="polite">${this.announcement}</div>
      ${this.renderWindows(screen)}`;
  }

  private renderHeader(real: Screen) {
    const { moving } = this;
    const { phone } = this.layout;
    return html`<header>
      <button class="btn back" type="button" @click=${() => this.back()}>
        ${iconSvg('ui-back')}
        ${this.text(this.draft ? 'editor_screen_back_proposal' : 'editor_common_back')}
      </button>
      <h1>${real.name}</h1>
      <zellige-ed-tabs
        .localize=${this.localize}
        .labels=${real.pages.map((_, at) =>
          this.text('editor_screen_page_name', { name: real.name, number: at + 1 }),
        )}
        .counts=${real.pages.map((one) => one.tiles.length)}
        .page=${this.page}
        .home=${!this.draft}
        .homeActive=${this.home}
        .hot=${
          moving?.via === 'pointer' && moving.to.page !== moving.from.page
            ? moving.to.page
            : undefined
        }
      ></zellige-ed-tabs>
      ${
        this.draft
          ? nothing
          : html`<button class="btn wall" type="button" @click=${() => openWall(real.id)}>
                ${this.text('editor_screen_view_wall')}
              </button>
              ${
                // The settings are in the bar of a phone.
                phone
                  ? nothing
                  : html`<button
                      class="btn"
                      type="button"
                      @click=${() => go(this, { view: 'screen-settings', id: real.id })}
                    >
                      ${this.text('editor_settings_open')}
                    </button>`
              }`
      }
    </header>`;
  }

  private renderPreviews(real: Screen, shown: Screen, here: number | undefined, hidden: boolean) {
    const stored = this.state?.layout;
    if (!stored) return nothing;
    const { phone } = this.layout;
    const mode = this.look ?? real.mode;
    const dark = isDark(mode, this.hass?.states);
    // The page that is edited as the previews draw it: with the move that is on, unwritten.
    let screen: Screen = { ...shown, mode };
    let layout = stored;
    let anchor = `${real.id}:${this.page}`;
    let follow = here;
    if (this.home) {
      const tiles = listOf(shown, 0);
      const page = this.homePage;
      anchor = 'home';
      screen = { ...real, mode, home: real.home ? { ...real.home, tiles } : null };
      if (page && !real.home) {
        layout = {
          ...stored,
          home: {
            ...stored.home,
            weather: page.weather,
            formats: { ...stored.home.formats, adaptive: { tiles } },
          },
        };
      }
      // The page leaves out the room of its own panel, which shifts the ranks after it.
      const hides = (tile: Tile) => tile.kind === 'screen' && tile.screen_id === real.id;
      if (follow !== undefined) {
        follow =
          tiles[follow] && !hides(tiles[follow]!)
            ? follow - tiles.slice(0, follow).filter(hides).length
            : undefined;
      }
    }
    const look = (value: Mode, label: string) =>
      html`<button
        type="button"
        aria-pressed=${(value === 'dark') === dark ? 'true' : 'false'}
        @click=${() => {
          this.look = value;
        }}
      >
        ${label}
      </button>`;
    const devices = phone ? DEVICES.filter((one) => one.id === this.device) : DEVICES;
    // On a phone the sentence goes under the preview, which is what is looked at first.
    const explain = html`<p class="note">${this.text('editor_order_explain')}</p>`;
    return html`<section
      class="previews"
      ?hidden=${hidden}
      aria-label=${this.text('editor_order_preview')}
    >
      <div class="top">
        <h2>${this.text('editor_order_preview')}</h2>
        ${phone ? nothing : explain}
        <div class="choice look" role="group" aria-label=${this.text('editor_screen_mode')}>
          ${look('light', this.text('editor_screen_mode_light'))}
          ${look('dark', this.text('editor_screen_mode_dark'))}
        </div>
      </div>
      ${
        phone
          ? html`<div
              class="choice devices"
              role="group"
              aria-label=${this.text('editor_order_preview')}
            >
              ${DEVICES.map(
                (one) =>
                  html`<button
                    type="button"
                    aria-pressed=${one.id === this.device ? 'true' : 'false'}
                    @click=${() => {
                      this.device = one.id;
                    }}
                  >
                    ${this.text(one.name)}
                  </button>`,
              )}
            </div>`
          : nothing
      }
      <div class="row">
        ${devices.map((device) => {
          const shape = device.width / device.height;
          // The list below is what is edited: the previews leave it on the screen.
          const tall = phone ? 300 : 220;
          return html`<zellige-ed-order-preview
            data-device=${device.id}
            style="flex:${shape} 1 0;min-width:${phone ? 0 : 168}px;--ed-frame-width:${Math.round(shape * tall)}px"
            .hass=${this.hass}
            .localize=${this.localize}
            .rooms=${this.state?.rooms}
            .layout=${layout}
            .screen=${screen}
            .device=${device}
            .anchor=${anchor}
            .follow=${follow}
          ></zellige-ed-order-preview>`;
        })}
      </div>
      ${phone ? explain : nothing}
    </section>`;
  }

  private renderList(
    real: Screen,
    tiles: Tile[],
    selected: number | undefined,
    lifted: number | undefined,
  ) {
    const follows = this.home && !real.home && !this.state?.layout?.home.formats?.adaptive;
    return html`<h2>${this.text('editor_order_title')}</h2>
      <p class="hint">
        ${this.text(this.layout.phone ? 'editor_order_hint_touch' : 'editor_order_hint')}
      </p>
      ${follows ? html`<p class="hint follows">${this.text('editor_order_home_follows')}</p>` : nothing}
      <p class="places">
        ${this.text('editor_order_places', { used: placesOf(tiles), max: ADAPTIVE_PLACES })}
      </p>
      <p class="hint">${this.text('editor_order_places_rule')}</p>
      <zellige-ed-order-list
        .hass=${this.hass}
        .localize=${this.localize}
        .tiles=${tiles}
        .names=${tiles.map((tile) => this.nameOf(tile))}
        .page=${this.page}
        .pages=${this.home ? 1 : real.pages.length}
        .selected=${selected}
        .lifted=${lifted}
        .via=${this.moving?.via}
      ></zellige-ed-order-list>
      ${tiles.length === 0 ? html`<p class="hint">${this.text('editor_order_empty')}</p>` : nothing}`;
  }

  private renderHomeSettings(real: Screen, shared: HomePage | undefined) {
    if (!shared) return nothing;
    const all = this.state?.layout?.screens ?? [real];
    // Only the adaptive screens show this page: a square one has its own places.
    const alike = all.filter((screen) => screen.format === 'adaptive');
    return html`<zellige-ed-home-page
      .hass=${this.hass}
      .localize=${this.localize}
      .common=${!real.home}
      .shownOn=${sharedBy(alike, real).map((one) => one.name)}
      .screenName=${real.name}
      .others=${alike.length - 1}
      .weather=${shared.weather}
      .weathers=${this.state?.rooms?.weather ?? []}
      .status=${this.shared.status(SHARED)}
    ></zellige-ed-home-page>`;
  }

  private renderBlocked() {
    return this.blocked ? html`<p class="blocked" role="alert">${this.blocked}</p>` : nothing;
  }

  // The settings of a tile work out what fits from a place on a grid, which this tile has not:
  // alone at the corner, every size it may take fits; the places of the page are checked here.
  private renderTile(tile: Tile, compact: boolean) {
    let placed = this.alone.get(tile);
    if (!placed) {
      placed = { ...tile, col: 0, row: 0 };
      this.alone.set(tile, placed);
    }
    return html`<zellige-ed-tile
      .hass=${this.hass}
      .localize=${this.localize}
      .catalog=${this.state?.catalog}
      .screens=${this.state?.layout?.screens ?? []}
      .tiles=${[placed]}
      .index=${0}
      .again=${this.refused}
      .home=${this.home}
      .compact=${compact}
    ></zellige-ed-tile>`;
  }

  private renderSuggest(screen: Screen) {
    return html`<zellige-ed-suggest
      .hass=${this.hass}
      .localize=${this.localize}
      .state=${this.state}
      .screen=${screen}
      .screenId=${this.screenId}
    ></zellige-ed-suggest>`;
  }

  private renderBar(screen: Screen) {
    const suggesting = this.suggesting && !this.draft && !this.home;
    const unplacedCount = this.home
      ? 0
      : listing({
          hass: this.hass,
          screen,
          page: this.page,
          catalog: this.state?.catalog,
          screens: this.state?.layout?.screens ?? [screen],
          query: '',
          now: Date.now(),
          say: (key) => this.text(key),
        }).unplaced.length;
    return html`<zellige-ed-bar
      .localize=${this.localize}
      .section=${suggesting ? 'suggestions' : this.section}
      .devices=${unplacedCount}
      .suggestions=${this.draft ? 0 : waiting(this.state?.suggestions, this.screenId).length}
      .sections=${this.draft ? ['page', 'devices'] : undefined}
    ></zellige-ed-bar>`;
  }

  private renderWindows(screen: Screen) {
    const { picked, choosing } = this;
    const tile = picked && listOf(screen, picked.page)[picked.index];
    const pages = screen.pages.map((one) => one.tiles);
    const labels = screen.pages.map((_, at) => this.pageLabel(at));
    return html`${
      this.choosingIcon && tile
        ? html`<zellige-ed-icon-picker
            .localize=${this.localize}
            .start=${defaultIcon(this.hass, tile)}
            .current=${tile.icon}
          ></zellige-ed-icon-picker>`
        : nothing
    }
    ${
      choosing === 'scene'
        ? html`<zellige-ed-scene-action
            .hass=${this.hass}
            .localize=${this.localize}
            .catalog=${this.state?.catalog}
            .pages=${pages}
            .labels=${labels}
            .lightsOff=${this.home || screen.area_id !== null}
          ></zellige-ed-scene-action>`
        : choosing === 'device'
          ? html`<zellige-ed-device-picker
              .hass=${this.hass}
              .localize=${this.localize}
              .catalog=${this.state?.catalog}
              .pages=${pages}
              .labels=${labels}
            ></zellige-ed-device-picker>`
          : nothing
    }
    ${
      this.asking
        ? html`<zellige-ed-page-full
            .localize=${this.localize}
            .input=${this.asking.input}
          ></zellige-ed-page-full>`
        : nothing
    }
    ${
      this.removed
        ? html`<zellige-ed-undo
            .localize=${this.localize}
            .name=${this.removed.name}
          ></zellige-ed-undo>`
        : nothing
    }`;
  }
}

interface DragDetail {
  phase: 'start' | 'over' | 'drop' | 'cancel';
  index: number;
  to: number;
  client?: { x: number; y: number };
}

// The same file can be loaded twice on one page (B-11).
if (!customElements.get('zellige-ed-order')) {
  customElements.define('zellige-ed-order', ZelligeEdOrder);
}
