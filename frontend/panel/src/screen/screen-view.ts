// An open screen (FR-023 to FR-030; mockup ED-3): the devices of the room on the left, the
// preview in the middle, the settings of the tile in front on the right. Each gesture changes
// the copy of the screen that the saver holds (saving.ts) and is written on the spot; the
// wall follows what is saved. Nothing here ever commands a device (FR-002).
import { css, html, LitElement, nothing } from 'lit';

import type { Hass, Localize } from '@zellige/shared/hass';
import type { Mode, Screen, Tile } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';
import { isDark } from '@zellige/shared/theme';

import '../pickers/icon';
import { resizeTile, type AddOption } from '../place';
import { go } from '../route';
import type { Saver, Target } from '../saving';
import type { EditorState } from '../store/store';
import { editorStyles } from '../styles';
import { iconSvg } from '../icon';
import { applyAdd, planFor, type PageFullInput } from './add';
import './add';
import { defaultIcon, labelOf, type Names } from './devices';
import './devices';
import { patchTile, tilesOf } from './edits';
import './preview';
import { removeAt, restore } from './remove';
import './remove';
import './tabs';
import './tile-settings';

interface Picked {
  page: number;
  index: number;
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
    page: { state: true },
    picked: { state: true },
    look: { state: true },
    choosingIcon: { state: true },
    asking: { state: true },
    removed: { state: true },
    refused: { state: true },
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
      .back svg {
        width: 18px;
        height: 18px;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.6;
        stroke-linecap: round;
        stroke-linejoin: round;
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
        padding: 3px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-surface);
      }
      .look button {
        min-height: 34px;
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
      @media (max-width: 1000px) {
        .zones {
          grid-template-columns: minmax(0, 1fr);
        }
        .middle {
          order: -1;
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

  /** The page in front, from 0. */
  declare private page: number;

  declare private picked: Picked | undefined;

  /** Light or dark, as the toggle says; nothing: as the screen is. */
  declare private look: Mode | undefined;

  declare private choosingIcon: boolean;

  declare private asking: Asking | undefined;

  declare private removed: Removed | undefined;

  /** Counts the gestures that the saver refused, so the fields go back to what is saved. */
  declare private refused: number;

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.page = 0;
    this.choosingIcon = false;
    this.refused = 0;
  }

  private get target(): Target {
    return { kind: 'screen', id: this.screenId ?? '' };
  }

  private get screen(): Screen | undefined {
    return this.saver?.current<Screen>(this.target);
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
    this.addEventListener('zellige-ed-icon', this.onIcon);
    this.addEventListener('zellige-ed-icon-chosen', this.onIconChosen as EventListener);
    this.addEventListener('zellige-ed-icon-cancel', this.onIconCancel);
    this.addEventListener('zellige-ed-place-choose', this.onPlaceChoose as EventListener);
    this.addEventListener('zellige-ed-place-cancel', this.onPlaceCancel);
    this.addEventListener('zellige-ed-undo', this.onUndo);
    this.addEventListener('zellige-ed-undo-expire', this.onUndoExpire);
  }

  override disconnectedCallback() {
    this.removeEventListener('zellige-ed-pick', this.onPick as EventListener);
    this.removeEventListener('zellige-ed-page', this.onPage as EventListener);
    this.removeEventListener('zellige-ed-add', this.onAdd as EventListener);
    this.removeEventListener('zellige-ed-patch', this.onPatch as EventListener);
    this.removeEventListener('zellige-ed-resize', this.onResize as EventListener);
    this.removeEventListener('zellige-ed-remove', this.onRemove);
    this.removeEventListener('zellige-ed-icon', this.onIcon);
    this.removeEventListener('zellige-ed-icon-chosen', this.onIconChosen as EventListener);
    this.removeEventListener('zellige-ed-icon-cancel', this.onIconCancel);
    this.removeEventListener('zellige-ed-place-choose', this.onPlaceChoose as EventListener);
    this.removeEventListener('zellige-ed-place-cancel', this.onPlaceCancel);
    this.removeEventListener('zellige-ed-undo', this.onUndo);
    this.removeEventListener('zellige-ed-undo-expire', this.onUndoExpire);
    super.disconnectedCallback();
  }

  protected override willUpdate() {
    const screen = this.screen;
    if (!screen) return;
    // The page or the tile may be gone after a change from elsewhere.
    if (this.page >= screen.pages.length) this.page = Math.max(0, screen.pages.length - 1);
    if (this.picked && !tilesOf(screen, this.picked.page)[this.picked.index])
      this.picked = undefined;
  }

  protected override render() {
    const screen = this.screen;
    if (!screen) return html`<p>${this.text('editor_common_loading')}</p>`;
    const names = this.names(screen);
    const tiles = tilesOf(screen, this.page);
    const here = this.picked?.page === this.page ? this.picked.index : undefined;
    const dark = this.look ? this.look === 'dark' : isDark(screen.mode, this.hass?.states);
    const selected = this.picked ? tilesOf(screen, this.picked.page) : [];
    return html`<header>
        <button class="btn back" type="button" @click=${() => go(this, { view: 'list' })}>
          ${iconSvg('ui-back')} ${this.text('editor_common_back')}
        </button>
        <h1>${screen.name}</h1>
        <zellige-ed-tabs
          .localize=${this.localize}
          .labels=${screen.pages.map((_, at) => this.pageLabel(screen, at))}
          .page=${this.page}
        ></zellige-ed-tabs>
      </header>
      <div class="zones">
        <zellige-ed-devices
          .hass=${this.hass}
          .localize=${this.localize}
          .screen=${screen}
          .screens=${names.screens}
          .catalog=${this.state?.catalog}
          .page=${this.page}
          .selected=${this.picked}
        ></zellige-ed-devices>
        <div class="middle">
          <div class="look" role="group" aria-label=${this.text('editor_screen_mode')}>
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
          </div>
          <zellige-ed-stage
            .hass=${this.hass}
            .localize=${this.localize}
            .rooms=${this.state?.rooms}
            .layout=${this.state?.layout}
            .screen=${screen}
            .index=${this.page}
            .mode=${this.look}
            .selected=${here}
            .names=${tiles.map((tile) => labelOf(tile, names))}
          ></zellige-ed-stage>
          <p class="caption">${this.text('editor_screen_preview')}</p>
          <p class="hint">${this.text('editor_screen_hint')}</p>
        </div>
        <zellige-ed-tile
          .hass=${this.hass}
          .localize=${this.localize}
          .catalog=${this.state?.catalog}
          .screens=${names.screens}
          .tiles=${selected}
          .index=${this.picked?.index ?? -1}
          .again=${this.refused}
        ></zellige-ed-tile>
      </div>
      ${this.choosingIcon && this.picked ? this.renderIconPicker(screen) : nothing}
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

  private renderIconPicker(screen: Screen) {
    const tile = tilesOf(screen, this.picked!.page)[this.picked!.index]!;
    return html`<zellige-ed-icon-picker
      .localize=${this.localize}
      .start=${defaultIcon(this.hass, tile)}
      .current=${tile.icon}
    ></zellige-ed-icon-picker>`;
  }

  private pageLabel(screen: Screen, at: number) {
    return this.text('editor_screen_page_name', { name: screen.name, number: at + 1 });
  }

  private readonly onPick = (event: CustomEvent<Picked>) => {
    this.page = event.detail.page;
    this.picked = event.detail;
  };

  private readonly onPage = (event: CustomEvent<{ page: number }>) => {
    this.page = event.detail.page;
    this.picked = undefined;
  };

  private readonly onPatch = (event: CustomEvent<Partial<Tile>>) => {
    const at = this.picked;
    if (at) this.change((screen) => patchTile(screen, at.page, at.index, event.detail));
  };

  private readonly onResize = (event: CustomEvent<{ size: Tile['size'] }>) => {
    const at = this.picked;
    const screen = this.screen;
    if (!at || !screen) return;
    if (!resizeTile(tilesOf(screen, at.page), at.index, event.detail.size)) return;
    this.change((copy) => patchTile(copy, at.page, at.index, { size: event.detail.size }));
  };

  private readonly onIcon = () => {
    this.choosingIcon = true;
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

  private readonly onUndo = () => {
    const back = this.removed;
    this.removed = undefined;
    if (!back) return;
    this.change((screen) => restore(screen, back.page, back.tile) ?? screen);
  };

  private readonly onUndoExpire = () => {
    this.removed = undefined;
  };

  private readonly onAdd = (event: CustomEvent<{ entityId: string }>) => {
    const screen = this.screen;
    if (!screen) return;
    const { entityId } = event.detail;
    const plan = planFor(screen, this.page, entityId);
    if (plan.kind === 'placed') {
      this.page = plan.page;
      return;
    }
    if (plan.kind === 'direct') {
      this.place(entityId, plan);
      return;
    }
    const names = this.names(screen);
    const tile: Tile = { col: 0, row: 0, size: 'small', kind: 'entity', entity_id: entityId };
    this.asking = {
      entityId,
      input: {
        plan,
        name: labelOf(tile, names),
        pages: screen.pages.map((_, at) => this.pageLabel(screen, at)),
        page: this.page,
        tileNames: tilesOf(screen, this.page).map((one) => labelOf(one, names)),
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
    const page = next.pages.findIndex((one) =>
      one.tiles.some((tile) => tile.entity_id === entityId),
    );
    if (page < 0) return;
    this.page = page;
    this.picked = {
      page,
      index: next.pages[page]!.tiles.findIndex((tile) => tile.entity_id === entityId),
    };
  }
}

if (!customElements.get('zellige-ed-screen')) {
  customElements.define('zellige-ed-screen', ZelligeEdScreen);
}
