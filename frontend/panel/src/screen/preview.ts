// The preview of an open screen with the layer that selects (FR-002, FR-024): the page the
// wall draws, read-only, and above each tile a button that picks it. Touching a gauge or the
// round icon of a tile only selects it: the page below never hears the touch, and nothing
// here sends a command (constitution III; SC-005).
import { css, html, LitElement, nothing } from 'lit';

import { geometryOf, type Geometry } from '@zellige/shared/draw/geometry';
import { formatOf } from '@zellige/shared/formats';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Layout, PlacedTile, Rooms, Screen, Tile } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';
import { isDark } from '@zellige/shared/theme';

import { DragGesture, type DragHandlers, type Point } from '../drag';
import { keyAction, neighbour } from '../keys';
import '../preview';
import { editorStyles } from '../styles';
import { tilesOf } from './edits';
import { boxOf, CELL, cellAt, cornerOf, cornersOf, extentOf, rowBoxOf, styleOfBox } from './grid';
import type { Target } from './moves';

export class ZelligeEdStage extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    rooms: { attribute: false },
    layout: { attribute: false },
    screen: { attribute: false },
    index: { attribute: false },
    selected: { attribute: false },
    names: { attribute: false },
    moving: { attribute: false },
    lifted: { attribute: false },
    target: { attribute: false },
    rowOpen: { attribute: false },
    ghost: { state: true },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        display: block;
        width: 100%;
        max-width: 480px;
      }
      .stage {
        position: relative;
      }
      .layer {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        /* A finger scrolls the page until a press that stays arms the drag (R17). */
        touch-action: pan-y;
        /* Its empty places let the touch reach what stands under it. */
        pointer-events: none;
      }
      .layer > * {
        pointer-events: auto;
      }
      .hit {
        position: absolute;
        box-sizing: border-box;
        margin: 0;
        padding: 0;
        border: 0;
        background: transparent;
        cursor: pointer;
        touch-action: manipulation;
        /* The sheet and the bar of a phone cover the foot of the window: a tile that is brought
           into view stays above them. */
        scroll-margin-bottom: calc(var(--ed-sheet-h, 0px) + var(--ed-bar-h, 0px) + 16px);
      }
      .hit:hover,
      .row-hit:hover {
        background: rgba(128, 128, 128, 0.14);
      }
      .row-hit {
        position: absolute;
        box-sizing: border-box;
        margin: 0;
        padding: 0;
        border: 0;
        border-radius: 999px;
        background: transparent;
        cursor: pointer;
      }
      .row-hit[aria-pressed='true'] {
        outline: 3px solid var(--ed-ring, var(--ed-text));
        outline-offset: 2px;
      }
      .row-hit:focus-visible {
        outline: 3px solid var(--ed-accent-edge);
        outline-offset: 2px;
      }
      /* The ink of the page drawn, not of the editor: a light page in a dark editor is light. */
      .hit[aria-pressed='true'] {
        outline: 3px solid var(--ed-ring, var(--ed-text));
        outline-offset: 2px;
      }
      .hit.lifted {
        background: rgba(128, 128, 128, 0.3);
      }
      .hit:focus-visible {
        outline: 3px solid var(--ed-accent-edge);
        outline-offset: 2px;
      }
      .target,
      .ghost {
        position: absolute;
        box-sizing: border-box;
        pointer-events: none;
      }
      .target {
        border: 3px solid var(--ed-accent-edge);
        background: rgba(128, 128, 128, 0.12);
      }
      .target.refused,
      .target.dashed {
        border-style: dashed;
      }
      .target.refused {
        border-color: var(--ed-danger);
      }
      .ghost {
        border: 2px solid var(--ed-text);
        background: rgba(255, 255, 255, 0.45);
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare rooms?: Rooms;

  declare layout?: Layout;

  declare screen?: Screen;

  /** The page drawn, from 0. */
  declare index?: number;

  /** The tile in front, by its place in the page. */
  declare selected?: number | undefined;

  /** What each tile of the page is called, in the same order. */
  declare names?: string[];

  /** A move is on: the keys then belong to it. */
  declare moving?: boolean;

  /** The tile that is being moved, by its page and its place in the page. */
  declare lifted?: { page: number; index: number } | undefined;

  /** Where the tile being moved would go, when that is on the page drawn. */
  declare target?: Target | undefined;

  /** The row of actions is what is being chosen. */
  declare rowOpen?: boolean;

  /** The tile that follows the pointer: its place in the page, and where its corner is. */
  declare private ghost?:
    { index: number; left: number; top: number; size: Tile['size'] } | undefined;

  private gesture: DragGesture | undefined;

  /** Where the pointer took the tile, from its corner, in pixels of the page. */
  private grabbed: Point = { x: 0, y: 0 };

  private readonly text = sayer(() => this.localize);

  private host: HTMLElement | undefined;

  private readonly handlers: DragHandlers = {
    grab: (target) => {
      const hit = (target as Element | null)?.closest?.<HTMLElement>('button.hit');
      return hit ? Number(hit.dataset['index']) : undefined;
    },
    start: (index, at) => this.dragStart(index, at),
    move: (at) => this.dragMove(at),
    drop: (at) => this.dragDrop(at),
    cancel: () => this.dragCancel(),
  };

  override disconnectedCallback() {
    this.gesture?.disconnect();
    this.gesture = undefined;
    this.host = undefined;
    super.disconnectedCallback();
  }

  protected override updated() {
    this.fit();
    const layer = this.renderRoot.querySelector<HTMLElement>('.layer');
    if (layer === this.host) return;
    this.gesture?.disconnect();
    this.host = layer ?? undefined;
    this.gesture = layer ? new DragGesture(layer, this.handlers) : undefined;
  }

  /** Puts the focus on a tile of the page, once it is drawn. */
  async focusTile(index: number) {
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLElement>(`button.hit[data-index="${index}"]`)?.focus();
  }

  /** Brings a tile of the page into view, above what covers the foot of the window. */
  async reveal(index: number) {
    await this.updateComplete;
    this.renderRoot
      .querySelector<HTMLElement>(`button.hit[data-index="${index}"]`)
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  private get tiles(): PlacedTile[] {
    return tilesOf(this.screen, this.index ?? 0);
  }

  /** The page of the format of the screen, as the preview below draws it. */
  private get page(): Geometry {
    return geometryOf(formatOf(this.screen));
  }

  // A wider page is shown wider, a taller one no taller than the window holds: the column of
  // the preview is otherwise the width of the square one.
  private fit() {
    const { format, width, height } = this.page;
    this.style.maxWidth =
      format === 'square'
        ? ''
        : width > height
          ? `${width}px`
          : `min(${width}px, max(280px, calc((100vh - 220px) * ${(width / height).toFixed(3)})))`;
  }

  /** A point of the window, in pixels of the page (the preview is shown at any scale). */
  private pageAt(at: Point): Point {
    const box = this.renderRoot.querySelector('.stage')!.getBoundingClientRect();
    const scale = box.width > 0 ? box.width / this.page.width : 1;
    return { x: (at.x - box.left) / scale, y: (at.y - box.top) / scale };
  }

  private dragStart(index: number, at: Point) {
    const tile = this.tiles[index];
    if (!tile) return;
    const corner = cornerOf(this.page, tile);
    const here = this.pageAt(at);
    this.grabbed = { x: here.x - corner.x, y: here.y - corner.y };
    this.ghost = { index, left: corner.x, top: corner.y, size: tile.size };
    this.tell('start', index, at);
  }

  private dragMove(at: Point) {
    const { ghost } = this;
    if (!ghost) return;
    const here = this.pageAt(at);
    this.ghost = { ...ghost, left: here.x - this.grabbed.x, top: here.y - this.grabbed.y };
    this.tell('over', ghost.index, at);
  }

  private dragDrop(at: Point) {
    const { ghost } = this;
    if (!ghost) return;
    this.dragMove(at);
    this.tell('drop', ghost.index, at);
    this.ghost = undefined;
  }

  private dragCancel() {
    const { ghost } = this;
    this.ghost = undefined;
    if (ghost) this.tell('cancel', ghost.index);
  }

  // The place aimed at is the one under the middle of the first cell of the tile that follows.
  private tell(phase: 'start' | 'over' | 'drop' | 'cancel', index: number, client?: Point) {
    const { ghost } = this;
    const anchor = ghost
      ? cellAt(this.page, ghost.left + CELL / 2, ghost.top + CELL / 2, ghost.size)
      : undefined;
    this.dispatchEvent(
      new CustomEvent('zellige-ed-drag', {
        detail: { phase, page: this.index ?? 0, index, anchor, client },
        bubbles: true,
        composed: true,
      }),
    );
  }

  protected override render() {
    const { screen } = this;
    if (!screen) return nothing;
    const page = this.index ?? 0;
    const tiles = tilesOf(screen, page);
    const { ghost, target, lifted } = this;
    const box = this.page;
    const ring = isDark(screen.mode, this.hass?.states) ? '#f4f4ee' : '#111210';
    return html`<div class="stage" style="--ed-ring:${ring}">
      <zellige-ed-preview
        .hass=${this.hass}
        .localize=${this.localize}
        .rooms=${this.rooms}
        .layout=${this.layout}
        .screen=${screen}
        .index=${page}
      ></zellige-ed-preview>
      <button
        class="row-hit"
        type="button"
        style=${styleOfBox(rowBoxOf(box))}
        aria-label=${this.text('editor_row_choose')}
        aria-pressed=${this.rowOpen ? 'true' : 'false'}
        @click=${() => this.fire('zellige-ed-row-open', {})}
      ></button>
      <div class="layer" @keydown=${this.onKey}>
        ${tiles.map(
          (tile, at) =>
            html`<button
              class="hit ${lifted?.page === page && lifted.index === at ? 'lifted' : ''}"
              type="button"
              data-index=${at}
              style="${styleOfBox(boxOf(box, tile, tile.size))};${cornersOf(box, tile.size)}"
              aria-label=${this.text('editor_screen_select', { name: this.names?.[at] ?? '' })}
              aria-pressed=${this.selected === at ? 'true' : 'false'}
              aria-keyshortcuts="M"
              @click=${() => this.pick(page, at)}
            ></button>`,
        )}
        ${
          target && target.page === page
            ? html`<div
                class="target ${target.ok ? '' : 'refused'} ${target.dashed ? 'dashed' : ''}"
                style="${styleOfBox(boxOf(box, target.spot, target.size))};${cornersOf(box, target.size)}"
              ></div>`
            : nothing
        }
        ${
          ghost
            ? html`<div
                class="ghost"
                style="${ghostStyle(box, ghost.left, ghost.top, extentOf(box, ghost.size))};${cornersOf(box, ghost.size)}"
              ></div>`
            : nothing
        }
      </div>
    </div>`;
  }

  private readonly onKey = (event: KeyboardEvent) => {
    const hit = (event.target as Element).closest<HTMLElement>('button.hit');
    const action = keyAction(event);
    if (!hit || !action) return;
    const index = Number(hit.dataset['index']);
    const page = this.index ?? 0;
    if (this.moving) {
      if (action.kind === 'start') return;
      event.preventDefault();
      this.fire('zellige-ed-move-key', { action });
      return;
    }
    if (action.kind === 'start') {
      event.preventDefault();
      this.fire('zellige-ed-move-start', { page, index });
    } else if (action.kind === 'arrow') {
      const next = neighbour(this.tiles, index, action.direction);
      if (next === undefined) return;
      event.preventDefault();
      void this.focusTile(next);
    }
  };

  private fire(type: string, detail: unknown) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  private pick(page: number, index: number) {
    this.fire('zellige-ed-pick', { page, index });
  }
}

const ghostStyle = (
  page: Geometry,
  left: number,
  top: number,
  { width, height }: { width: number; height: number },
) =>
  `left:${(left / page.width) * 100}%;top:${(top / page.height) * 100}%;` +
  `width:${(width / page.width) * 100}%;height:${(height / page.height) * 100}%`;

if (!customElements.get('zellige-ed-stage')) {
  customElements.define('zellige-ed-stage', ZelligeEdStage);
}
