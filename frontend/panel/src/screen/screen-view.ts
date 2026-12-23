// An open screen (FR-023 to FR-030; specs/005-simplified-screens, FR-021 and FR-022): one bar,
// the pages above the preview in the middle, and on the right one thing at a time: the devices to
// add, the settings of the tile in front, the row of actions, the move that is on or the
// suggestions. Each gesture
// changes the copy of the screen that the saver holds (saving.ts) and is written on the spot; the
// wall follows what is saved. Nothing here ever commands a device (FR-002).
import { css, html, LitElement, nothing, unsafeCSS } from 'lit';

import { formatOf } from '@zellige/shared/formats';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { NewScreen, RowAction, Screen, Size, Tile } from '@zellige/shared/layout';
import { roomsOf } from '@zellige/shared/layout';
import { openWall } from '@zellige/shared/parent';
import { sayer } from '@zellige/shared/strings';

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
import { isFree, resizeTile, shapesOf, type AddOption, type Pull, type Spot } from '../place';
import { go } from '../route';
import type { Saver, Target } from '../saving';
import { edited, type Draft } from '../store/draft';
import type { EditorState } from '../store/store';
import { editorStyles } from '../styles';
import { iconStyles, iconSvg } from '../icon';
import { iconButtonStyles, pageBarStyles, srStyles } from '../look';
import { placeFor, waiting, type Aim } from '../suggestions/suggest';
import '../suggestions/suggest';
import { applyAdd, planFor, type PageFullInput } from './add';
import './add';
import { defaultIcon, labelOf, listing, type Names } from './devices';
import './devices';
import { patchTile, tilesOf } from './edits';
import { addPage, canAddPage, movePage, removePage } from './pages/pages';
import './preview';
import { removeAt, restore } from './remove';
import './remove';
import './move-panel';
import { rowLinkText, rowLinkStyles } from './row-link';
import './row';
import { sizeWord } from './words';
import { orderView } from './order/order';
import './page-menu';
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
    picked: { state: true },
    choosingIcon: { state: true },
    choosing: { state: true },
    asking: { state: true },
    removed: { state: true },
    refused: { state: true },
    moving: { state: true },
    announcement: { state: true },
    section: { state: true },
    rowOpen: { state: true },
    note: { state: true },
  };

  static override styles = [
    editorStyles,
    iconStyles,
    iconButtonStyles,
    srStyles,
    pageBarStyles,
    rowLinkStyles,
    css`
      :host {
        display: block;
      }
      .wall {
        background: transparent;
      }
      zellige-ed-devices[hidden],
      .middle[hidden],
      .side[hidden] {
        display: none;
      }
      .zones {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(280px, 360px);
        align-items: stretch;
      }
      .middle {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 18px;
        min-width: 0;
        padding-right: 24px;
      }
      .middle > * {
        width: 100%;
        max-width: 480px;
      }
      .side {
        display: flex;
        flex-direction: column;
        gap: 18px;
        min-width: 0;
        min-height: calc(100vh - 160px);
        padding-left: 24px;
        border-left: 1px solid var(--ed-hairline);
      }
      zellige-ed-tile {
        flex: 1;
      }
      /* The page is framed as a panel is. */
      zellige-ed-stage {
        --ed-frame-radius: 24px;
        border-radius: 24px;
        box-shadow: 0 0 0 1px var(--ed-line);
      }
      .hint,
      .note {
        margin: 0;
        color: var(--ed-muted);
        font-size: 13px;
        text-align: center;
      }
      .note {
        color: var(--ed-notice-text);
        font-weight: 600;
      }
      /* The phone's layout (FR-054): one column, the settings of the tile in the sheet and the
         choice of what to look at in the bar. */
      @media (max-width: ${unsafeCSS(PHONE_WIDTH)}px) {
        :host {
          --ed-bar-h: ${BAR_HEIGHT}px;
        }
        .zones {
          grid-template-columns: minmax(0, 1fr);
          gap: 12px;
          padding-bottom: var(--ed-sheet-h, 0px);
        }
        .middle {
          padding-right: 0;
        }
        .side {
          min-height: 0;
          padding-left: 0;
          border-left: 0;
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

  declare private picked: Picked | undefined;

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

  /** The row of actions is being chosen, in the place of the devices to add. */
  declare private rowOpen: boolean;

  /** Why a handle moved nothing, said under the preview. */
  declare private note: string;

  private readonly layout = new PhoneLayout(this);

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.section = 'page';
    this.page = 0;
    this.choosingIcon = false;
    this.refused = 0;
    this.announcement = '';
    this.rowOpen = false;
    this.note = '';
  }

  private get target(): Target {
    return { kind: 'screen', id: this.screenId ?? '' };
  }

  private get screen(): Screen | undefined {
    const { draft } = this;
    if (!draft) return this.saver?.current<Screen>(this.target);
    if (this.drawn?.from !== draft.screen) {
      // The previews draw a screen that has an identifier: the draft has none until it is created.
      this.drawn = { from: draft.screen, screen: { ...draft.screen, id: DRAFT_ID, rev: 0 } };
    }
    return this.drawn.screen;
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
    const done = this.saver?.edit<Screen>(this.target, next) ?? false;
    if (!done) this.refused += 1;
    return done;
  }

  override connectedCallback() {
    super.connectedCallback();
    this.addEventListener('zellige-ed-pick', this.onPick as EventListener);
    this.addEventListener('zellige-ed-page', this.onPage as EventListener);
    this.addEventListener('zellige-ed-add', this.onAdd as EventListener);
    this.addEventListener('zellige-ed-patch', this.onPatch as EventListener);
    this.addEventListener('zellige-ed-resize', this.onResize as EventListener);
    this.addEventListener('zellige-ed-remove', this.onRemove);
    this.addEventListener('zellige-ed-tile-close', this.onSheetClose);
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
    this.addEventListener('zellige-ed-row-open', this.onRowOpen);
    this.addEventListener('zellige-ed-row-close', this.onRowClose);
    this.addEventListener('zellige-ed-row-set', this.onRowSet as EventListener);
    this.addEventListener('zellige-ed-reshape', this.onReshape as EventListener);
    this.addEventListener('zellige-ed-reshape-refused', this.onRefused as EventListener);
    this.addEventListener('keydown', this.onKeyDown);
  }

  override disconnectedCallback() {
    this.sheetSizes?.disconnect();
    this.sheetSizes = undefined;
    this.sheetSeen = undefined;
    this.removeEventListener('zellige-ed-pick', this.onPick as EventListener);
    this.removeEventListener('zellige-ed-page', this.onPage as EventListener);
    this.removeEventListener('zellige-ed-add', this.onAdd as EventListener);
    this.removeEventListener('zellige-ed-patch', this.onPatch as EventListener);
    this.removeEventListener('zellige-ed-resize', this.onResize as EventListener);
    this.removeEventListener('zellige-ed-remove', this.onRemove);
    this.removeEventListener('zellige-ed-tile-close', this.onSheetClose);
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
    this.removeEventListener('zellige-ed-row-open', this.onRowOpen);
    this.removeEventListener('zellige-ed-row-close', this.onRowClose);
    this.removeEventListener('zellige-ed-row-set', this.onRowSet as EventListener);
    this.removeEventListener('zellige-ed-reshape', this.onReshape as EventListener);
    this.removeEventListener('zellige-ed-reshape-refused', this.onRefused as EventListener);
    this.removeEventListener('keydown', this.onKeyDown);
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
    const screen = this.screen;
    if (!screen) return;
    // The page or the tile may be gone after a change from elsewhere.
    if (this.page >= screen.pages.length) this.page = Math.max(0, screen.pages.length - 1);
    if (this.picked && !tilesOf(screen, this.picked.page)[this.picked.index])
      this.picked = undefined;
    const { moving } = this;
    if (moving && !tilesOf(screen, moving.page)[moving.index]) this.moving = undefined;
  }

  protected override render() {
    const screen = this.screen;
    if (!screen) return html`<p>${this.text('editor_common_loading')}</p>`;
    // An adaptive screen is ordered, not placed: it has its own view (specs/004-screen-formats).
    const format = formatOf(screen);
    if (format === 'adaptive') return orderView(this);
    const names = this.names(screen);
    const tiles = tilesOf(screen, this.page);
    const here = this.picked?.page === this.page ? this.picked.index : undefined;
    const selected = this.picked ? tilesOf(screen, this.picked.page) : [];
    const picked = this.picked && selected[this.picked.index];
    const move = this.moving ? this.describeMove(screen, this.moving) : undefined;
    const { moving } = this;
    const suggesting = this.suggesting && !this.draft;
    const aimed = suggesting ? this.aimed(screen) : undefined;
    // On a phone the bar chooses what is in front: the page, the devices or the suggestions.
    const { phone } = this.layout;
    const pane = suggesting ? 'suggestions' : this.section;
    const listed = phone && pane === 'devices';
    const row = this.rowOpen && !suggesting && !moving;
    // The right column shows one thing: what is in front of the devices to add takes their place.
    const front = !phone && (!!move || !!suggesting || !!picked || row);
    const devicesHidden = front || (phone && !listed);
    return html`${this.renderHeader(screen)}
      <div class="zones">
        <div class="middle" ?hidden=${listed}>
          <zellige-ed-tabs
            .localize=${this.localize}
            .labels=${screen.pages.map((_, at) => this.pageLabel(screen, at))}
            .page=${this.page}
            .hot=${moving?.via === 'pointer' && moving.to !== moving.page ? moving.to : undefined}
            @zellige-ed-page-add=${this.onPageAdd}
            @zellige-ed-page-move=${this.onPageMove}
          ></zellige-ed-tabs>
          <zellige-ed-stage
            .hass=${this.hass}
            .localize=${this.localize}
            .rooms=${this.state?.rooms}
            .layout=${this.state?.layout}
            .screen=${screen}
            .index=${this.page}
            .selected=${here}
            .names=${tiles.map((tile) => labelOf(tile, names))}
            .moving=${moving?.via === 'keyboard'}
            .lifted=${moving ? { page: moving.page, index: moving.index } : undefined}
            .target=${move?.target ?? aimed?.target}
            .rowOpen=${row}
            .sizes=${here !== undefined && !moving ? shapesOf(tiles[here]!, this.hass) : undefined}
          ></zellige-ed-stage>
          ${this.note ? html`<p class="note">${this.note}</p>` : nothing}
          <button class="row-link" type="button" @click=${this.onRowOpen}>
            ${this.text(rowLinkText(screen, this.state?.rooms, this.hass))}
          </button>
          <p class="hint">
            ${this.text(
              here !== undefined && !moving
                ? 'editor_handle_hint'
                : phone
                  ? 'editor_phone_hint'
                  : 'editor_screen_hint',
            )}
          </p>
          ${
            aimed
              ? html`<p class="hint">
                  ${this.text('editor_suggest_target', { name: aimed.name })}
                </p>`
              : nothing
          }
        </div>
        <div class="side" ?hidden=${phone && !listed && !suggesting}>
          ${
            this.draft || front || suggesting || phone
              ? nothing
              : html`<zellige-ed-suggest
                  .hass=${this.hass}
                  .localize=${this.localize}
                  .state=${this.state}
                  .screenId=${this.screenId}
                  .banner=${true}
                ></zellige-ed-suggest>`
          }
          <zellige-ed-devices
            ?hidden=${devicesHidden}
            .hass=${this.hass}
            .localize=${this.localize}
            .screen=${screen}
            .screens=${names.screens}
            .catalog=${this.state?.catalog}
            .page=${this.page}
            .selected=${this.picked}
          ></zellige-ed-devices>
          ${
            phone
              ? suggesting
                ? this.renderSuggest(screen)
                : nothing
              : move && moving
                ? this.renderMove(screen, move, moving, false)
                : suggesting
                  ? this.renderSuggest(screen)
                  : row
                    ? this.renderRow(screen)
                    : picked
                      ? this.renderTile(selected, names)
                      : nothing
          }
        </div>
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

  // The bar: the way back, the name and what is saved, then the wall, the settings and the page.
  private renderHeader(screen: Screen) {
    const { phone } = this.layout;
    return html`<header class="top">
      ${
        this.draft
          ? html`<button class="btn back" type="button" @click=${this.back}>
              ${iconSvg('ui-back')}${this.text('editor_screen_back_proposal')}
            </button>`
          : html`<button
              class="icon-btn back"
              type="button"
              title=${this.text('editor_common_back')}
              @click=${this.back}
            >
              ${iconSvg('ui-back')}<span class="sr">${this.text('editor_common_back')}</span>
            </button>`
      }
      <h1>${screen.name}</h1>
      <slot name="status"></slot>
      <span class="spacer"></span>
      ${
        this.draft
          ? nothing
          : html`<button
                class="btn wall"
                type="button"
                @click=${() => openWall(screen.id, formatOf(screen))}
              >
                ${this.text('editor_screen_view_wall')}
              </button>
              ${
                // The settings are in the bar of a phone.
                phone
                  ? nothing
                  : html`<button
                      class="icon-btn settings"
                      type="button"
                      title=${this.text('editor_settings_open')}
                      @click=${() => go(this, { view: 'screen-settings', id: screen.id })}
                    >
                      ${iconSvg('ui-settings')}<span class="sr"
                        >${this.text('editor_settings_open')}</span
                      >
                    </button>`
              }`
      }
      <zellige-ed-page-menu
        .localize=${this.localize}
        .labels=${screen.pages.map((_, at) => this.pageLabel(screen, at))}
        .counts=${screen.pages.map((one) => one.tiles.length)}
        .page=${this.page}
        @zellige-ed-page-remove=${this.onPageRemove}
        @zellige-ed-page-move=${this.onPageMove}
      ></zellige-ed-page-menu>
    </header>`;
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

  private renderRow(screen: Screen, compact = false) {
    return html`<zellige-ed-row
      .hass=${this.hass}
      .localize=${this.localize}
      .catalog=${this.state?.catalog}
      .rooms=${this.state?.rooms}
      .areas=${roomsOf(screen)}
      .actions=${screen.actions}
      .format=${formatOf(screen)}
      .compact=${compact}
    ></zellige-ed-row>`;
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
    if (this.rowOpen) {
      return html`<zellige-ed-sheet
        .localize=${this.localize}
        .heading=${this.text('editor_row_title')}
        @zellige-ed-sheet-close=${this.onRowClose}
      >
        ${this.renderRow(screen, true)}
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
    const suggesting = this.suggesting && !this.draft;
    const unplaced = listing({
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
      labels: screen.pages.map((_, at) => this.pageLabel(screen, at)),
    };
    return kind === 'scene'
      ? html`<zellige-ed-scene-action
          .hass=${props.hass}
          .localize=${props.localize}
          .catalog=${props.catalog}
          .pages=${props.pages}
          .labels=${props.labels}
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
    const over = client ? this.tabs()?.pageAt(client.x, client.y) : undefined;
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
    if (event.key !== 'Escape') return;
    if (this.moving?.via === 'keyboard') {
      event.preventDefault();
      this.cancelMove();
    } else if (this.rowOpen) {
      event.preventDefault();
      this.rowOpen = false;
    }
  };

  private readonly onRowOpen = () => {
    this.rowOpen = true;
    this.note = '';
    this.picked = undefined;
    this.moving = undefined;
    // On a phone the row is on the page, not in the list.
    this.section = 'page';
    if (this.suggesting) go(this, { view: 'screen', id: this.screenId ?? '' });
  };

  private readonly onRowClose = () => {
    this.rowOpen = false;
  };

  private readonly onRowSet = (event: CustomEvent<{ actions: RowAction[] }>) => {
    this.change((screen) => ({ ...screen, actions: event.detail.actions }));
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

  // A handle of the tile in front: the shape it gives, checked again on the copy that is written.
  private readonly onReshape = (
    event: CustomEvent<{ page: number; index: number; size: Size; col: number; row: number }>,
  ) => {
    const { page, index, size, col, row } = event.detail;
    this.note = '';
    const written = this.change((screen) =>
      isFree(gridOf(screen), tilesOf(screen, page), { col, row }, size, index)
        ? patchTile(screen, page, index, { size, col, row })
        : screen,
    );
    const screen = this.screen;
    const tile = screen && tilesOf(screen, page)[index];
    if (!written || !tile) return;
    this.announcement = this.text('editor_handle_done', {
      name: labelOf(tile, this.names(screen)),
      shape: this.text(sizeWord(size)).toLocaleLowerCase(),
    });
  };

  private readonly onRefused = (event: CustomEvent<Extract<Pull, { kind: 'refused' }>>) => {
    const refused = event.detail;
    const screen = this.screen;
    if (!screen) return;
    if (refused.reason === 'occupied') {
      const other = tilesOf(screen, this.page)[refused.by]!;
      this.note = this.text('editor_handle_taken', { name: labelOf(other, this.names(screen)) });
    } else {
      this.note = this.text(
        refused.reason === 'edge' ? 'editor_tile_blocked_edge' : 'editor_handle_shape',
      );
    }
    this.announcement = this.note;
  };

  private readonly onPick = (event: CustomEvent<Picked>) => {
    this.page = event.detail.page;
    this.picked = event.detail;
    this.rowOpen = false;
    this.note = '';
    // On a phone the settings of the tile are on the page, not in the list.
    this.section = 'page';
    // The settings of the tile take the place of the suggestions.
    if (this.suggesting) go(this, { view: 'screen', id: this.screenId ?? '' });
  };

  private readonly onPage = (event: CustomEvent<{ page: number }>) => {
    this.leave();
    this.page = event.detail.page;
  };

  /** To another page: what was picked, removed or moved was on the page that is left. */
  private leave(): Screen | undefined {
    this.note = '';
    this.picked = undefined;
    this.removed = undefined;
    this.moving = undefined;
    return this.screen;
  }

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
    this.page = event.detail.page ?? this.page;
    const plan = planFor(screen, this.page, entityId, size, this.hass);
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
