// An open screen (FR-023 to FR-030; mockup ED-3): the devices of the room on the left, the
// preview in the middle, the settings of the tile in front on the right. Each gesture changes
// the copy of the screen that the saver holds (saving.ts) and is written on the spot; the
// wall follows what is saved. Nothing here ever commands a device (FR-002).
import { css, html, LitElement, nothing, unsafeCSS } from 'lit';

import { formatOf } from '@zellige/shared/formats';
import type { Hass, Localize } from '@zellige/shared/hass';
import type {
  HomePage,
  Mode,
  NewScreen,
  PlacedTile,
  Screen,
  SharedHome,
  Size,
  Tile,
} from '@zellige/shared/layout';
import { openWall } from '@zellige/shared/parent';
import { sayer } from '@zellige/shared/strings';
import { isDark } from '@zellige/shared/theme';

import '../pickers/device';
import '../pickers/icon';
import '../pickers/scene-action';
import { gridOf } from '../format';
import { tileFor, whereIs } from '../pickers/refs';
import { stepFrom, type Direction, type KeyAction } from '../keys';
import { BAR_HEIGHT, type Section } from '../phone/bar';
import '../phone/bar';
import { PHONE_WIDTH, PhoneLayout } from '../phone/layout';
import '../phone/sheet';
import { isFree, resizeTile, type AddOption, type Spot } from '../place';
import { go } from '../route';
import '../soon';
import type { Saver, Target } from '../saving';
import { edited, type Draft } from '../store/draft';
import type { EditorState } from '../store/store';
import { editorStyles } from '../styles';
import { iconSvg } from '../icon';
import { placeFor, waiting, type Aim } from '../suggestions/suggest';
import '../suggestions/suggest';
import { applyAdd, planFor, type PageFullInput } from './add';
import './add';
import { defaultIcon, labelOf, listing, type Names } from './devices';
import './devices';
import { appendTile, patchTile, tilesOf } from './edits';
import {
  asScreen,
  editHome,
  editTiles,
  homeTileFor,
  homeViewOf,
  isWritten,
  SHARED,
  sharedBy,
  shownHome,
} from './home/home';
import './home/list';
import type { ZelligeEdHomeList } from './home/list';
import './home/settings';
import { addPage, canAddPage, movePage, removePage } from './pages/pages';
import './preview';
import { removeAt, restore } from './remove';
import './remove';
import './move-panel';
import {
  landing,
  outcomeOf,
  ruleOf,
  sayAny,
  targetOf,
  wordsOf,
  type Moving,
  type Outcome,
} from './moves';
import type { ZelligeEdStage } from './preview';
import './tabs';
import type { ZelligeEdTabs } from './tabs';
import './tile-settings';

/** The identifier the previews give a screen that is not created yet (as the proposal does). */
const DRAFT_ID = 'proposal';

/** The draft keeps no identifier and no version: the server gives them at the creation. */
function withoutIdentity(screen: Screen): NewScreen {
  const copy: Partial<Screen> = { ...screen };
  delete copy.id;
  delete copy.rev;
  return copy as NewScreen;
}

/** The screen after the move, worked out again on the copy the saver holds. */
function applied(screen: Screen, moving: Moving): Screen {
  const outcome: Outcome = outcomeOf(screen, moving);
  return outcome.kind === 'place' || outcome.kind === 'swap' || outcome.kind === 'page'
    ? outcome.screen
    : screen;
}

interface Picked {
  page: number;
  index: number;
}

/** What a move that is on says, for the panel that shows it. */
interface MoveView {
  heading: string;
  now: string;
  rule: ReturnType<typeof ruleOf>;
  refused: boolean;
  ready: boolean;
}

interface Asking {
  entityId: string;
  input: PageFullInput;
}

interface Removed {
  tile: Tile;
  page: number;
  name: string;
}

export class ZelligeEdScreen extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    state: { attribute: false },
    saver: { attribute: false },
    revision: { attribute: false },
    screenId: { attribute: false },
    draft: { attribute: false },
    suggesting: { attribute: false },
    aim: { state: true },
    page: { state: true },
    home: { state: true },
    picked: { state: true },
    look: { state: true },
    choosingIcon: { state: true },
    choosing: { state: true },
    asking: { state: true },
    removed: { state: true },
    refused: { state: true },
    moving: { state: true },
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
      .back {
        gap: 6px;
        padding: 0 12px;
      }
      .wall {
        margin-left: auto;
      }
      .sr {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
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
      zellige-ed-devices[hidden],
      zellige-ed-home-list[hidden],
      .middle[hidden] {
        display: none;
      }
      .zones {
        display: grid;
        grid-template-columns: minmax(220px, 300px) minmax(0, 1fr) minmax(240px, 320px);
        gap: 24px;
        align-items: start;
      }
      .middle {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
        min-width: 0;
      }
      .middle > * {
        width: 100%;
        max-width: 480px;
      }
      .look {
        display: inline-flex;
        align-self: flex-start;
        box-sizing: border-box;
        padding: 3px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-surface);
      }
      .look button {
        flex: 1;
        min-height: 44px;
        padding: 0 16px;
        border: 0;
        border-radius: 8px;
        background: none;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
      }
      .look button[aria-pressed='true'] {
        background: var(--ed-accent);
        color: var(--ed-on-accent);
      }
      .caption,
      .hint {
        margin: 0;
        color: var(--ed-muted);
        font-size: 13px;
      }
      /* The phone's layout (FR-054): one column, the pages on their own line, the settings of
         the tile in the sheet and the choice of what to look at in the bar. */
      @media (max-width: ${unsafeCSS(PHONE_WIDTH)}px) {
        :host {
          --ed-bar-h: ${BAR_HEIGHT}px;
        }
        header {
          gap: 8px 12px;
          margin-bottom: 8px;
        }
        /* The name keeps at least a few letters of room: when the buttons crowd it, the
           button for the wall goes to the next line, not the name into a column. */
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
        .zones {
          grid-template-columns: minmax(0, 1fr);
          gap: 12px;
          padding-bottom: var(--ed-sheet-h, 0px);
        }
        .look {
          align-self: center;
        }
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare state?: EditorState;

  declare saver?: Saver;

  /** Moves each time the saver changes: the copy it holds is read again. */
  declare revision?: number;

  /** The screen that is open. */
  declare screenId?: string;

  /**
   * A screen that exists only in the page (« Touch up first » of a proposal): the gestures
   * change this draft and give it back, nothing goes to the saver, nothing is written.
   */
  declare draft?: Draft | undefined;

  /** The suggestions are shown in place of the settings of a tile (FR-050). */
  declare suggesting?: boolean;

  /** The new device whose place the preview draws in dashes, as the suggestions say. */
  declare private aim: Aim | undefined;

  /** The draft as a screen, kept as long as the draft is the same. */
  private drawn?: { from: NewScreen; screen: Screen };

  /** The page in front, from 0. */
  declare private page: number;

  /** The tab « Maison » is in front: its page is then the only page of the screen the views see. */
  declare private home: boolean;

  /** That screen, kept as long as the screen and its page are the same. */
  private shown?: { real: Screen; home: HomePage; screen: Screen };

  declare private picked: Picked | undefined;

  /** Light or dark, as the toggle says; nothing: as the screen is. */
  declare private look: Mode | undefined;

  declare private choosingIcon: boolean;

  /** The choice of a scene, an action or a device from another room, when one is open. */
  declare private choosing: 'scene' | 'device' | undefined;

  declare private asking: Asking | undefined;

  declare private removed: Removed | undefined;

  /** Counts the gestures that the saver refused, so the fields go back to what is saved. */
  declare private refused: number;

  /** A tile being moved, by the pointer or by the keys. */
  declare private moving: Moving | undefined;

  /** What a screen reader is told about a move that has happened or was dropped. */
  declare private announcement: string;

  /** What the bar of a phone has in front, when it is not the suggestions (those are a route). */
  declare private section: Exclude<Section, 'suggestions' | 'settings'>;

  private readonly layout = new PhoneLayout(this);

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.section = 'page';
    this.page = 0;
    this.home = false;
    this.choosingIcon = false;
    this.refused = 0;
    this.announcement = '';
  }

  private get target(): Target {
    return { kind: 'screen', id: this.screenId ?? '' };
  }

  private get screen(): Screen | undefined {
    const { draft } = this;
    if (!draft) {
      const real = this.saver?.current<Screen>(this.target);
      return this.home && real ? this.inHome(real) : real;
    }
    if (this.drawn?.from !== draft.screen) {
      // The previews draw a screen that has an identifier: the draft has none until it is created.
      this.drawn = { from: draft.screen, screen: { ...draft.screen, id: DRAFT_ID, rev: 0 } };
    }
    return this.drawn.screen;
  }

  /** The screen as the views of a page see it while the tab « Maison » is in front. */
  private inHome(real: Screen): Screen {
    const home = shownHome(this.saver!, real);
    if (!home) return real;
    if (this.shown?.real !== real || this.shown.home !== home) {
      this.shown = { real, home, screen: asScreen(real, home) };
    }
    return this.shown.screen;
  }

  private names(screen: Screen): Names {
    return {
      hass: this.hass,
      catalog: this.state?.catalog,
      screens: this.state?.layout?.screens ?? [screen],
      say: (key) => this.text(key),
    };
  }

  /** A gesture: the saver writes it, or refuses it (no connection, a change elsewhere). */
  private change(next: (screen: Screen) => Screen): boolean {
    const { draft } = this;
    if (draft) {
      const screen = this.screen;
      if (!screen) return false;
      const after = next(screen);
      this.dispatchEvent(
        new CustomEvent('zellige-ed-draft', {
          detail: edited(draft, () => withoutIdentity(after)),
          bubbles: true,
          composed: true,
        }),
      );
      return true;
    }
    const done =
      (this.home
        ? this.saver && editTiles(this.saver, this.target, next)
        : this.saver?.edit<Screen>(this.target, next)) ?? false;
    if (!done) this.refused += 1;
    return done;
  }

  override connectedCallback() {
    super.connectedCallback();
    this.addEventListener('zellige-ed-pick', this.onPick as EventListener);
    this.addEventListener('zellige-ed-home-add', this.onHomeAdd as EventListener);
    this.addEventListener('zellige-ed-page', this.onPage as EventListener);
    this.addEventListener('zellige-ed-add', this.onAdd as EventListener);
    this.addEventListener('zellige-ed-patch', this.onPatch as EventListener);
    this.addEventListener('zellige-ed-resize', this.onResize as EventListener);
    this.addEventListener('zellige-ed-remove', this.onRemove);
    this.addEventListener('zellige-ed-icon', this.onIcon);
    this.addEventListener('zellige-ed-picker', this.onChoose as EventListener);
    this.addEventListener('zellige-ed-picker-close', this.onChooseDone);
    this.addEventListener('zellige-ed-icon-chosen', this.onIconChosen as EventListener);
    this.addEventListener('zellige-ed-icon-cancel', this.onIconCancel);
    this.addEventListener('zellige-ed-place-choose', this.onPlaceChoose as EventListener);
    this.addEventListener('zellige-ed-place-cancel', this.onPlaceCancel);
    this.addEventListener('zellige-ed-undo', this.onUndo);
    this.addEventListener('zellige-ed-undo-expire', this.onUndoExpire);
    this.addEventListener('zellige-ed-drag', this.onDrag as EventListener);
    this.addEventListener('zellige-ed-move-start', this.onMoveStart as EventListener);
    this.addEventListener('zellige-ed-move-key', this.onMoveKey as EventListener);
    this.addEventListener('zellige-ed-move-step', this.onMoveStep as EventListener);
    this.addEventListener('zellige-ed-move-page', this.onMovePage as EventListener);
    this.addEventListener('zellige-ed-move-drop', this.onMoveDrop);
    this.addEventListener('zellige-ed-move-cancel', this.onMoveCancel);
    this.addEventListener('keydown', this.onKeyDown);
  }

  override disconnectedCallback() {
    this.sheetSizes?.disconnect();
    this.sheetSizes = undefined;
    this.sheetSeen = undefined;
    this.removeEventListener('zellige-ed-pick', this.onPick as EventListener);
    this.removeEventListener('zellige-ed-home-add', this.onHomeAdd as EventListener);
    this.removeEventListener('zellige-ed-page', this.onPage as EventListener);
    this.removeEventListener('zellige-ed-add', this.onAdd as EventListener);
    this.removeEventListener('zellige-ed-patch', this.onPatch as EventListener);
    this.removeEventListener('zellige-ed-resize', this.onResize as EventListener);
    this.removeEventListener('zellige-ed-remove', this.onRemove);
    this.removeEventListener('zellige-ed-icon', this.onIcon);
    this.removeEventListener('zellige-ed-picker', this.onChoose as EventListener);
    this.removeEventListener('zellige-ed-picker-close', this.onChooseDone);
    this.removeEventListener('zellige-ed-icon-chosen', this.onIconChosen as EventListener);
    this.removeEventListener('zellige-ed-icon-cancel', this.onIconCancel);
    this.removeEventListener('zellige-ed-place-choose', this.onPlaceChoose as EventListener);
    this.removeEventListener('zellige-ed-place-cancel', this.onPlaceCancel);
    this.removeEventListener('zellige-ed-undo', this.onUndo);
    this.removeEventListener('zellige-ed-undo-expire', this.onUndoExpire);
    this.removeEventListener('zellige-ed-drag', this.onDrag as EventListener);
    this.removeEventListener('zellige-ed-move-start', this.onMoveStart as EventListener);
    this.removeEventListener('zellige-ed-move-key', this.onMoveKey as EventListener);
    this.removeEventListener('zellige-ed-move-step', this.onMoveStep as EventListener);
    this.removeEventListener('zellige-ed-move-page', this.onMovePage as EventListener);
    this.removeEventListener('zellige-ed-move-drop', this.onMoveDrop);
    this.removeEventListener('zellige-ed-move-cancel', this.onMoveCancel);
    this.removeEventListener('keydown', this.onKeyDown);
    this.saver?.close(SHARED);
    super.disconnectedCallback();
  }

  /** The sheet of a phone covers the foot of the page: the page leaves room for it. */
  private sheetSizes: ResizeObserver | undefined;

  private sheetSeen: Element | undefined;

  /** The tile in front, as of the last drawing: a new one is brought above the sheet. */
  private frontKey = '';

  private reveal = false;

  protected override updated() {
    const sheet = this.renderRoot.querySelector('zellige-ed-sheet') ?? undefined;
    const { picked } = this;
    const key = picked ? `${picked.page}:${picked.index}` : '';
    const changed = key !== this.frontKey && key !== '';
    this.frontKey = key;
    if (sheet === this.sheetSeen) {
      if (changed && sheet) this.bringIntoView();
      return;
    }
    this.sheetSizes?.disconnect();
    this.sheetSeen = sheet;
    if (!sheet) {
      this.style.removeProperty('--ed-sheet-h');
      return;
    }
    // Measured once the sheet is drawn: that is when there is a height to leave room for.
    this.reveal = changed;
    this.sheetSizes = new ResizeObserver(() => {
      this.style.setProperty(
        '--ed-sheet-h',
        `${Math.ceil(sheet.getBoundingClientRect().height)}px`,
      );
      if (this.reveal) {
        this.reveal = false;
        this.bringIntoView();
      }
    });
    this.sheetSizes.observe(sheet);
  }

  private bringIntoView() {
    const { picked } = this;
    if (picked && picked.page === this.page) void this.stage()?.reveal(picked.index);
  }

  protected override willUpdate() {
    this.syncShared();
    const screen = this.screen;
    if (!screen) return;
    // The page or the tile may be gone after a change from elsewhere.
    if (this.page >= screen.pages.length) this.page = Math.max(0, screen.pages.length - 1);
    if (this.picked && !tilesOf(screen, this.picked.page)[this.picked.index])
      this.picked = undefined;
    const { moving } = this;
    if (moving && !tilesOf(screen, moving.page)[moving.index]) this.moving = undefined;
  }

  // The shared page is written through a copy of its own, kept while it is the one in front.
  private syncShared() {
    const { saver } = this;
    if (this.home && !saver?.current<Screen>(this.target)?.home) saver?.open(SHARED);
    else saver?.close(SHARED);
  }

  // The whole view is that of the order. Until it is in the page, the sentence of what is not
  // there yet shows in its place, with the way back.
  private renderOrder() {
    return html`<zellige-ed-order
      .hass=${this.hass}
      .localize=${this.localize}
      .state=${this.state}
      .saver=${this.saver}
      .revision=${this.revision}
      .screenId=${this.screenId}
      .draft=${this.draft}
      .suggesting=${this.suggesting}
      ><zellige-ed-soon .localize=${this.localize}></zellige-ed-soon
    ></zellige-ed-order>`;
  }

  protected override render() {
    const screen = this.screen;
    if (!screen) return html`<p>${this.text('editor_common_loading')}</p>`;
    // An adaptive screen is ordered, not placed: it has its own view (specs/004-screen-formats).
    const format = formatOf(screen);
    if (format === 'adaptive') return this.renderOrder();
    const names = this.names(screen);
    // The tabs are those of the screen, the views below them those of the page in front.
    const real = (this.home && this.saver?.current<Screen>(this.target)) || screen;
    const shown = this.home ? shownHome(this.saver!, real) : undefined;
    const tiles = tilesOf(screen, this.page);
    const here = this.picked?.page === this.page ? this.picked.index : undefined;
    const dark = this.look ? this.look === 'dark' : isDark(screen.mode, this.hass?.states);
    const selected = this.picked ? tilesOf(screen, this.picked.page) : [];
    const move = this.moving ? this.describeMove(screen, this.moving) : undefined;
    const { moving } = this;
    const suggesting = this.suggesting && !this.draft && !this.home;
    const aimed = suggesting ? this.aimed(screen) : undefined;
    // On a phone the bar chooses what is in front: the page, the devices or the suggestions.
    const { phone } = this.layout;
    const pane = suggesting ? 'suggestions' : this.section;
    const listed = phone && pane === 'devices';
    const look = html`<div class="look" role="group" aria-label=${this.text('editor_screen_mode')}>
      <button
        type="button"
        aria-pressed=${dark ? 'false' : 'true'}
        @click=${() => {
          this.look = 'light';
        }}
      >
        ${this.text('editor_screen_mode_light')}
      </button>
      <button
        type="button"
        aria-pressed=${dark ? 'true' : 'false'}
        @click=${() => {
          this.look = 'dark';
        }}
      >
        ${this.text('editor_screen_mode_dark')}
      </button>
    </div>`;
    return html`<header>
        <button class="btn back" type="button" @click=${this.back}>
          ${iconSvg('ui-back')}
          ${this.text(this.draft ? 'editor_screen_back_proposal' : 'editor_common_back')}
        </button>
        <h1>${screen.name}</h1>
        <zellige-ed-tabs
          .localize=${this.localize}
          .labels=${real.pages.map((_, at) => this.pageLabel(real, at))}
          .counts=${real.pages.map((one) => one.tiles.length)}
          .page=${this.page}
          .home=${!this.draft}
          .homeActive=${this.home}
          .hot=${moving?.via === 'pointer' && moving.to !== moving.page ? moving.to : undefined}
          @zellige-ed-page-home=${this.onHomeTab}
          @zellige-ed-page-add=${this.onPageAdd}
          @zellige-ed-page-remove=${this.onPageRemove}
          @zellige-ed-page-move=${this.onPageMove}
        ></zellige-ed-tabs>
        ${
          this.draft
            ? nothing
            : html`<button class="btn wall" type="button" @click=${() => openWall(screen.id)}>
                  ${this.text('editor_screen_view_wall')}
                </button>
                ${
                  // The settings are in the bar of a phone.
                  phone
                    ? nothing
                    : html`<button
                        class="btn"
                        type="button"
                        @click=${() => go(this, { view: 'screen-settings', id: screen.id })}
                      >
                        ${this.text('editor_settings_open')}
                      </button>`
                }`
        }
      </header>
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
      <div class="zones">
        ${
          shown
            ? html`<zellige-ed-home-list
                ?hidden=${phone && !listed}
                .hass=${this.hass}
                .localize=${this.localize}
                .home=${shown}
                .screen=${real}
                .screens=${names.screens}
                .catalog=${this.state?.catalog}
                .selected=${this.picked}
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
          .selected=${this.picked}
        ></zellige-ed-devices>
        <div class="middle" ?hidden=${listed}>
          ${phone ? nothing : look}
          <zellige-ed-stage
            .hass=${this.hass}
            .localize=${this.localize}
            .rooms=${this.state?.rooms}
            .layout=${this.state?.layout}
            .screen=${screen}
            .index=${this.page}
            .mode=${this.look}
            .home=${shown && { weather: shown.weather }}
            .selected=${here}
            .names=${tiles.map((tile) => labelOf(tile, names))}
            .moving=${moving?.via === 'keyboard'}
            .lifted=${moving ? { page: moving.page, index: moving.index } : undefined}
            .target=${move?.target ?? aimed?.target}
          ></zellige-ed-stage>
          ${phone ? look : nothing}
          ${
            phone
              ? nothing
              : html`<p class="caption">
                  ${this.text(
                    format === 'portrait'
                      ? 'editor_format_preview_portrait'
                      : format === 'landscape'
                        ? 'editor_format_preview_landscape'
                        : 'editor_screen_preview',
                  )}
                </p>`
          }
          <p class="hint">${this.text(phone ? 'editor_phone_hint' : 'editor_screen_hint')}</p>
          ${
            aimed
              ? html`<p class="hint">
                  ${this.text('editor_suggest_target', { name: aimed.name })}
                </p>`
              : nothing
          }
          ${
            shown
              ? html`<zellige-ed-home-page
                  .hass=${this.hass}
                  .localize=${this.localize}
                  .common=${!real.home}
                  .format=${formatOf(real)}
                  .follows=${!isWritten(this.saver?.current<SharedHome>(SHARED), formatOf(real))}
                  .shownOn=${sharedBy(
                    names.screens,
                    real,
                    this.saver?.current<SharedHome>(SHARED),
                  ).map((one) => one.name)}
                  .screenName=${real.name}
                  .others=${names.screens.length - 1}
                  .weather=${shown.weather}
                  .weathers=${this.state?.rooms?.weather ?? []}
                  .status=${this.saver?.status(SHARED)}
                  @zellige-ed-home-mode=${this.onHomeMode}
                  @zellige-ed-home-weather=${this.onHomeWeather}
                  @zellige-ed-home-reload=${() => this.saver?.reload(SHARED)}
                  @zellige-ed-retry=${this.onHomeRetry}
                ></zellige-ed-home-page>`
              : nothing
          }
        </div>
        ${
          phone
            ? suggesting
              ? this.renderSuggest(screen)
              : nothing
            : move && moving
              ? this.renderMove(screen, move, moving, false)
              : suggesting
                ? this.renderSuggest(screen)
                : this.renderTile(selected, names)
        }
      </div>
      ${phone && !listed && !suggesting ? this.renderSheet(screen, names, selected, move) : nothing}
      ${phone ? this.renderBar(screen) : nothing}
      <div class="sr" role="status" aria-live="polite">${this.announcement}</div>
      ${this.choosingIcon && this.picked ? this.renderIconPicker(screen) : nothing}
      ${this.choosing ? this.renderChoice(screen, this.choosing) : nothing}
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

  private renderMove(screen: Screen, move: MoveView, moving: Moving, compact: boolean) {
    return html`<zellige-ed-move
      .localize=${this.localize}
      .heading=${move.heading}
      .now=${move.now}
      .rule=${move.rule}
      .refused=${move.refused}
      .ready=${move.ready}
      .pages=${screen.pages.length}
      .keyboard=${moving.via === 'keyboard'}
      .compact=${compact}
    ></zellige-ed-move>`;
  }

  private renderSuggest(screen: Screen) {
    return html`<zellige-ed-suggest
      .hass=${this.hass}
      .localize=${this.localize}
      .state=${this.state}
      .screen=${screen}
      .screenId=${this.screenId}
      @zellige-ed-suggest-aim=${this.onAim}
      @zellige-ed-suggest-remove=${this.onSuggestRemove}
    ></zellige-ed-suggest>`;
  }

  private renderTile(selected: Tile[], names: Names, compact = false) {
    return html`<zellige-ed-tile
      .hass=${this.hass}
      .localize=${this.localize}
      .catalog=${this.state?.catalog}
      .screens=${names.screens}
      .tiles=${selected}
      .index=${this.picked?.index ?? -1}
      .again=${this.refused}
      .home=${this.home}
      .compact=${compact}
      .grid=${gridOf(this.screen)}
    ></zellige-ed-tile>`;
  }

  // What the right column is on a computer: the move that is on, or the tile in front.
  private renderSheet(screen: Screen, names: Names, selected: Tile[], move: MoveView | undefined) {
    const { moving, picked } = this;
    if (move && moving) {
      return html`<zellige-ed-sheet
        .localize=${this.localize}
        .heading=${move.heading}
        .closable=${false}
      >
        ${this.renderMove(screen, move, moving, moving.via === 'pointer')}
      </zellige-ed-sheet>`;
    }
    const tile = picked && selected[picked.index];
    if (!tile) return nothing;
    return html`<zellige-ed-sheet
      .localize=${this.localize}
      .heading=${labelOf(tile, names)}
      @zellige-ed-sheet-close=${this.onSheetClose}
    >
      ${this.renderTile(selected, names, true)}
    </zellige-ed-sheet>`;
  }

  private renderBar(screen: Screen) {
    const suggesting = this.suggesting && !this.draft && !this.home;
    const unplaced = this.home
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
      .devices=${unplaced}
      .suggestions=${this.draft ? 0 : waiting(this.state?.suggestions, this.screenId).length}
      .sections=${this.draft ? ['page', 'devices'] : undefined}
      @zellige-ed-bar=${this.onBar}
    ></zellige-ed-bar>`;
  }

  /** The place in dashes: where the device that a suggestion looks at would go, and its name. */
  private aimed(screen: Screen) {
    const { aim } = this;
    const place = aim && placeFor(screen, aim.size);
    if (!aim || !place?.spot) return undefined;
    const tile = tileFor(aim.entityId, 'small', { col: 0, row: 0 });
    return {
      name: labelOf(tile, this.names(screen)),
      target: { page: place.page, spot: place.spot, size: aim.size, ok: true, dashed: true },
    };
  }

  private renderChoice(screen: Screen, kind: 'scene' | 'device') {
    const props = {
      hass: this.hass,
      localize: this.localize,
      catalog: this.state?.catalog,
      pages: screen.pages.map((one) => one.tiles),
      labels: this.home
        ? [this.text('wall_home')]
        : screen.pages.map((_, at) => this.pageLabel(screen, at)),
    };
    return kind === 'scene'
      ? html`<zellige-ed-scene-action
          .hass=${props.hass}
          .localize=${props.localize}
          .catalog=${props.catalog}
          .pages=${props.pages}
          .labels=${props.labels}
          .lightsOff=${this.home || screen.area_id !== null}
        ></zellige-ed-scene-action>`
      : html`<zellige-ed-device-picker
          .hass=${props.hass}
          .localize=${props.localize}
          .catalog=${props.catalog}
          .pages=${props.pages}
          .labels=${props.labels}
        ></zellige-ed-device-picker>`;
  }

  private renderIconPicker(screen: Screen) {
    const tile = tilesOf(screen, this.picked!.page)[this.picked!.index]!;
    return html`<zellige-ed-icon-picker
      .localize=${this.localize}
      .start=${defaultIcon(this.hass, tile)}
      .current=${tile.icon}
    ></zellige-ed-icon-picker>`;
  }

  private tabs(): ZelligeEdTabs | null {
    return this.renderRoot.querySelector('zellige-ed-tabs');
  }

  private stage(): ZelligeEdStage | null {
    return this.renderRoot.querySelector('zellige-ed-stage');
  }

  /** What a move says now: the outcome, its sentence, the target, and what the panel lights. */
  private describeMove(screen: Screen, moving: Moving) {
    const tile = tilesOf(screen, moving.page)[moving.index]!;
    const names = this.names(screen);
    const own = tilesOf(screen, moving.page);
    const tileName = labelOf(tile, names);
    const outcome = outcomeOf(screen, moving);
    const words = wordsOf(
      outcome,
      {
        tile: tileName,
        other: (at) => labelOf(own[at]!, names),
        page: (at) => this.pageLabel(screen, at),
      },
      moving,
      sayAny(this.text),
    );
    return {
      outcome,
      tileName,
      words,
      heading: this.text('editor_drag_title', { name: tileName }),
      now: words.now,
      rule: ruleOf(outcome),
      refused: outcome.kind === 'refused',
      ready: outcome.kind === 'place' || outcome.kind === 'swap' || outcome.kind === 'page',
      target: targetOf(moving, tile, outcome),
    };
  }

  private readonly onDrag = (
    event: CustomEvent<{
      phase: 'start' | 'over' | 'drop' | 'cancel';
      page: number;
      index: number;
      anchor?: Spot;
      client?: { x: number; y: number };
    }>,
  ) => {
    const { phase, page, index, anchor, client } = event.detail;
    if (phase === 'cancel') {
      this.endMove('editor_drag_cancelled');
      return;
    }
    const screen = this.screen;
    const tile = screen ? tilesOf(screen, page)[index] : undefined;
    if (!tile) return;
    // The page « Maison » has no other page a tile could go to.
    const over = client && !this.home ? this.tabs()?.pageAt(client.x, client.y) : undefined;
    this.moving = {
      page,
      index,
      anchor: anchor ?? { col: tile.col, row: tile.row },
      to: over ?? page,
      via: 'pointer',
    };
    if (phase === 'drop') this.commitMove();
  };

  private readonly onMoveStart = (event: CustomEvent<{ page?: number; index?: number }>) => {
    const screen = this.screen;
    const page = event.detail?.page ?? this.picked?.page;
    const index = event.detail?.index ?? this.picked?.index;
    if (!screen || page === undefined || index === undefined) return;
    const tile = tilesOf(screen, page)[index];
    if (!tile) return;
    this.page = page;
    this.picked = { page, index };
    this.moving = {
      page,
      index,
      anchor: { col: tile.col, row: tile.row },
      to: page,
      via: 'keyboard',
    };
    this.announcement = this.text('editor_drag_started', {
      name: labelOf(tile, this.names(screen)),
    });
    // The keys of the move are those of the tile: the focus goes back to it.
    void this.stage()?.focusTile(index);
  };

  private readonly onMoveKey = (event: CustomEvent<{ action: KeyAction }>) => {
    const { action } = event.detail;
    switch (action.kind) {
      case 'arrow':
        this.stepMove(action.direction);
        break;
      case 'page':
        this.pageMove(action.delta);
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
  };

  private readonly onMoveStep = (event: CustomEvent<{ direction: Direction }>) => {
    this.stepMove(event.detail.direction);
  };

  private readonly onMovePage = (event: CustomEvent<{ delta: 1 | -1 }>) => {
    this.pageMove(event.detail.delta);
  };

  private readonly onMoveDrop = () => {
    this.commitMove();
  };

  private readonly onMoveCancel = () => {
    this.cancelMove();
  };

  // Escape ends a move that the keys started, wherever the focus is; a drag has its own.
  private readonly onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && this.moving?.via === 'keyboard') {
      event.preventDefault();
      this.cancelMove();
    }
  };

  private stepMove(direction: Direction) {
    const { moving, screen } = this;
    if (!moving || !screen) return;
    const tile = tilesOf(screen, moving.page)[moving.index];
    if (!tile) return;
    // The arrows choose a place of the page of the tile: they bring a move to another page back.
    this.page = moving.page;
    this.moving = {
      ...moving,
      to: moving.page,
      anchor: stepFrom(gridOf(screen), moving.anchor, tile.size, direction),
    };
  }

  private pageMove(delta: 1 | -1) {
    const { moving, screen } = this;
    if (!moving || !screen) return;
    const to = Math.min(Math.max(moving.to + delta, 0), screen.pages.length - 1);
    this.page = to;
    this.moving = { ...moving, to };
  }

  private cancelMove() {
    const { moving } = this;
    if (moving) this.page = moving.page;
    this.endMove('editor_drag_cancelled');
    if (moving) void this.stage()?.focusTile(moving.index);
  }

  /** The move ends: the tile goes where it aims, if that is allowed, and the saver writes it. */
  private commitMove() {
    const { moving, screen } = this;
    if (!moving || !screen) {
      this.endMove();
      return;
    }
    const { outcome, words } = this.describeMove(screen, moving);
    this.moving = undefined;
    const carried = outcome.kind === 'place' || outcome.kind === 'swap' || outcome.kind === 'page';
    const done = carried && this.change((copy) => applied(copy, moving));
    if (!done) {
      this.announcement = words.now;
      this.page = moving.page;
      return;
    }
    const at = landing(moving, outcome);
    this.announcement = words.done;
    this.page = at.page;
    // A finger that drops a tile on a phone wants to see the page, not the sheet of that tile.
    this.picked = this.layout.phone && moving.via === 'pointer' ? undefined : at;
    if (moving.via === 'keyboard') void this.stage()?.focusTile(at.index);
  }

  private endMove(announcement?: 'editor_drag_cancelled') {
    if (!this.moving) return;
    this.moving = undefined;
    if (announcement) this.announcement = this.text(announcement);
  }

  private readonly back = () => {
    if (this.draft) {
      this.dispatchEvent(
        new CustomEvent('zellige-ed-draft-back', { bubbles: true, composed: true }),
      );
      return;
    }
    go(this, { view: 'list' });
  };

  private pageLabel(screen: Screen, at: number) {
    return this.text('editor_screen_page_name', { name: screen.name, number: at + 1 });
  }

  private readonly onPick = (event: CustomEvent<Picked>) => {
    this.page = event.detail.page;
    this.picked = event.detail;
    // On a phone the settings of the tile are on the page, not in the list.
    this.section = 'page';
    // The settings of the tile take the place of the suggestions.
    if (this.suggesting) go(this, { view: 'screen', id: this.screenId ?? '' });
  };

  private readonly onPage = (event: CustomEvent<{ page: number }>) => {
    this.leave();
    this.page = event.detail.page;
  };

  /** Back to the pages of the screen: what was picked, removed or moved was on the other page. */
  private leave(): Screen | undefined {
    this.home = false;
    this.picked = undefined;
    this.removed = undefined;
    this.moving = undefined;
    return this.screen;
  }

  private readonly onHomeTab = () => {
    this.leave();
    this.home = true;
    this.page = 0;
  };

  private readonly onPageAdd = () => {
    const screen = this.leave();
    if (!screen || !canAddPage(screen) || !this.change(addPage)) return;
    this.page = screen.pages.length;
  };

  private readonly onPageRemove = (event: CustomEvent<{ page: number }>) => {
    const { page } = event.detail;
    const before = this.screen?.pages.length ?? 0;
    if (!this.change((screen) => removePage(screen, page))) return;
    this.leave();
    this.page = Math.min(page, before - 2);
  };

  private readonly onPageMove = (event: CustomEvent<{ from: number; to: number }>) => {
    const { from, to } = event.detail;
    const total = this.leave()?.pages.length ?? 0;
    if (!this.change((screen) => movePage(screen, from, to))) return;
    this.page = to;
    this.announcement = this.text('editor_pages_moved', { number: to + 1, total });
  };

  // Asked by the list of the tab « Maison », and by whatever else places a tile on that page.
  private readonly onHomeAdd = (event: CustomEvent<{ tile: Tile }>) => {
    if (this.home) this.placeOnHome(event.detail.tile);
  };

  private placeOnHome(tile: Tile) {
    const at = this.screen ? tilesOf(this.screen, 0).length : 0;
    const placed = (screen: Screen) =>
      isFree(gridOf(screen), tilesOf(screen, 0), tile as PlacedTile, tile.size)
        ? appendTile(screen, 0, tile)
        : screen;
    if (this.change(placed)) {
      this.picked = { page: 0, index: at };
      this.section = 'page';
    }
  }

  // The choice « Scene or action » on the page « Maison »: one page of twelve places, never full
  // of questions. When it is full the choice closes, and the list says so.
  private addToHome(screen: Screen, ref: string) {
    const tiles = tilesOf(screen, 0);
    const at = whereIs([tiles], ref);
    if (at) {
      this.picked = at;
      this.section = 'page';
      return;
    }
    const tile = homeTileFor(gridOf(screen), tiles, ref);
    if (tile) {
      this.placeOnHome(tile);
      return;
    }
    this.choosing = undefined;
    const name = labelOf(tileFor(ref, 'small', { col: 0, row: 0 }), this.names(screen));
    this.renderRoot.querySelector<ZelligeEdHomeList>('zellige-ed-home-list')?.refuse(name);
  }

  // To an own page: a copy of the shared one, from which the two part. Back: the own page goes.
  private readonly onHomeMode = (event: CustomEvent<{ own: boolean }>) => {
    const shared = this.saver?.current<SharedHome>(SHARED);
    const own = this.saver?.current<Screen>(this.target);
    if (!shared || !own) return;
    const { weather, tiles } = homeViewOf(shared, formatOf(own));
    const home: HomePage | null = event.detail.own
      ? { weather, tiles: structuredClone(tiles) }
      : null;
    if (this.saver?.edit<Screen>(this.target, (screen) => ({ ...screen, home }))) {
      this.picked = undefined;
      this.removed = undefined;
    }
  };

  private readonly onHomeWeather = (event: CustomEvent<{ weather: string }>) => {
    if (this.saver) {
      editHome(this.saver, this.target, (home) => ({ ...home, weather: event.detail.weather }));
    }
  };

  // The status inside the settings is the one of the shared page, not of the screen.
  private readonly onHomeRetry = (event: Event) => {
    event.stopPropagation();
    this.saver?.retry(SHARED);
  };

  private readonly onPatch = (event: CustomEvent<Partial<Tile>>) => {
    const at = this.picked;
    if (at) this.change((screen) => patchTile(screen, at.page, at.index, event.detail));
  };

  private readonly onResize = (event: CustomEvent<{ size: Tile['size'] }>) => {
    const at = this.picked;
    const screen = this.screen;
    if (!at || !screen) return;
    if (!resizeTile(gridOf(screen), tilesOf(screen, at.page), at.index, event.detail.size)) return;
    this.change((copy) => patchTile(copy, at.page, at.index, { size: event.detail.size }));
  };

  private readonly onIcon = () => {
    this.choosingIcon = true;
  };

  private readonly onChoose = (event: CustomEvent<{ kind: 'scene' | 'device' }>) => {
    this.choosing = event.detail.kind;
  };

  private readonly onChooseDone = () => {
    this.choosing = undefined;
  };

  private readonly onIconCancel = () => {
    this.choosingIcon = false;
  };

  private readonly onIconChosen = (event: CustomEvent<{ icon: string | undefined }>) => {
    const at = this.picked;
    this.choosingIcon = false;
    if (at)
      this.change((screen) => patchTile(screen, at.page, at.index, { icon: event.detail.icon }));
  };

  private readonly onRemove = () => {
    const at = this.picked;
    const screen = this.screen;
    if (!at || !screen) return;
    const tile = tilesOf(screen, at.page)[at.index];
    if (!tile) return;
    const name = labelOf(tile, this.names(screen));
    if (!this.change((copy) => removeAt(copy, at.page, at.index).screen)) return;
    this.removed = { tile, page: at.page, name };
    this.picked = undefined;
  };

  private readonly onAim = (event: CustomEvent<Aim | undefined>) => {
    this.aim = event.detail;
    const place = this.aim && this.screen && placeFor(this.screen, this.aim.size);
    if (place) this.page = place.page;
  };

  // « Retirer de la page »: the gesture of the administrator, written like any removal.
  private readonly onSuggestRemove = (event: CustomEvent<{ entityId: string }>) => {
    const screen = this.screen;
    this.picked =
      screen &&
      whereIs(
        screen.pages.map((one) => one.tiles),
        event.detail.entityId,
      );
    this.onRemove();
  };

  private readonly onUndo = () => {
    const back = this.removed;
    this.removed = undefined;
    if (!back) return;
    this.change((screen) => restore(screen, back.page, back.tile) ?? screen);
  };

  private readonly onUndoExpire = () => {
    this.removed = undefined;
  };

  // A suggestion says the size, and the page that has the place; the device list says neither.
  private readonly onAdd = (
    event: CustomEvent<{ entityId: string; size?: Size; page?: number }>,
  ) => {
    const screen = this.screen;
    if (!screen) return;
    const { entityId, size } = event.detail;
    if (this.home) {
      this.addToHome(screen, entityId);
      return;
    }
    this.page = event.detail.page ?? this.page;
    const plan = planFor(screen, this.page, entityId, size);
    if (plan.kind === 'placed') {
      this.page = plan.page;
      this.section = 'page';
      return;
    }
    if (plan.kind === 'direct') {
      this.place(entityId, plan);
      return;
    }
    const names = this.names(screen);
    const tile = tileFor(entityId, 'small', { col: 0, row: 0 });
    this.asking = {
      entityId,
      input: {
        plan,
        name: labelOf(tile, names),
        pages: screen.pages.map((_, at) => this.pageLabel(screen, at)),
        page: this.page,
        tileNames: tilesOf(screen, this.page).map((one) => labelOf(one, names)),
        places: gridOf(screen).columns * gridOf(screen).rows,
      },
    };
  };

  private readonly onPlaceChoose = (event: CustomEvent<{ option: AddOption }>) => {
    const asked = this.asking;
    this.asking = undefined;
    if (asked) this.place(asked.entityId, event.detail.option);
  };

  private readonly onPlaceCancel = () => {
    this.asking = undefined;
  };

  // The device goes where `choice` says; the tile it becomes is the one in front.
  private place(entityId: string, choice: Parameters<typeof applyAdd>[2]) {
    const screen = this.screen;
    if (!screen || !choice) return;
    const next = applyAdd(screen, entityId, choice);
    if (!this.change((copy) => applyAdd(copy, entityId, choice))) return;
    const at = whereIs(
      next.pages.map((one) => one.tiles),
      entityId,
    );
    if (!at) return;
    this.page = at.page;
    this.picked = at;
    this.section = 'page';
  }

  // The bar of a phone: what to look at, or the settings of the screen.
  private readonly onBar = (event: CustomEvent<{ section: Section }>) => {
    const { section } = event.detail;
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
  };

  private readonly onSheetClose = () => {
    this.picked = undefined;
  };
}

if (!customElements.get('zellige-ed-screen')) {
  customElements.define('zellige-ed-screen', ZelligeEdScreen);
}
