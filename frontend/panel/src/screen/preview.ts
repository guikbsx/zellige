// The preview of an open screen with the layer that selects (FR-002, FR-024): the page the
// wall draws, read-only, and above each tile a button that picks it. Touching a gauge or the
// round icon of a tile only selects it: the page below never hears the touch, and nothing
// here sends a command (constitution III; SC-005). The tile picked has a handle on each side,
// which changes its shape (specs/006-home-screens, FR-040).
import { css, html, LitElement, nothing } from 'lit';

import { geometryOf, rowArea, withRow, type Geometry } from '@zellige/shared/draw/geometry';
import { capsulesOfPage } from '@zellige/shared/draw/page';
import { formatOf } from '@zellige/shared/formats';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Layout, PlacedTile, Rooms, Screen, Size, Tile } from '@zellige/shared/layout';
import { sayer, type PlainKey } from '@zellige/shared/strings';
import { isDark } from '@zellige/shared/theme';

import { DragGesture, type DragHandlers, type Point } from '../drag';
import { gridOf } from '../format';
import { keyAction, neighbour } from '../keys';
import { pullSide, spanOf, type Pull, type Side, type Spot } from '../place';
import '../preview';
import { editorStyles } from '../styles';
import { tilesOf } from './edits';
import {
  boxOf,
  CELL,
  cellAt,
  cornerOf,
  cornersOf,
  extentOf,
  percentOf,
  styleOfBox,
} from './grid';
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
    sizes: { attribute: false },
    ghost: { state: true },
    shape: { state: true },
    blocker: { state: true },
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
      .ghost,
      .reshape,
      .blocker {
        position: absolute;
        box-sizing: border-box;
        pointer-events: none;
      }
      /* The shape the tile would take, and the tile that keeps it from it. */
      .reshape {
        border: 3px solid var(--ed-accent-edge);
        background: rgba(128, 128, 128, 0.12);
      }
      .blocker {
        border: 3px solid var(--ed-danger);
      }
      /* A finger's worth of handle on the middle of each side, its grip drawn small. */
      .handle {
        position: absolute;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 44px;
        height: 44px;
        margin: -22px 0 0 -22px;
        padding: 0;
        border: 0;
        background: transparent;
        /* The finger on a handle pulls it, and does not scroll the page. */
        touch-action: none;
      }
      .handle.top,
      .handle.bottom {
        cursor: ns-resize;
      }
      .handle.left,
      .handle.right {
        cursor: ew-resize;
      }
      .handle span {
        display: block;
        width: 30px;
        height: 7px;
        border-radius: 4px;
        background: var(--ed-ring, var(--ed-text));
        box-shadow: 0 0 0 2px var(--ed-ring-edge, var(--ed-bg));
      }
      .handle.left span,
      .handle.right span {
        width: 7px;
        height: 30px;
      }
      .handle:focus-visible {
        outline: 3px solid var(--ed-accent-edge);
        border-radius: 12px;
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

  /** The shapes of the tile in front: with them, its handles are there. */
  declare sizes?: Size[] | undefined;

  /** The shape a handle that is dragged would give. */
  declare private shape: { spot: Spot; size: Size } | undefined;

  /** The tile that keeps another one from growing, ringed for a moment. */
  declare private blocker: number | undefined;

  private pressed:
    { id: number; side: Side; x: number; y: number; unit: Point; moved: boolean } | undefined;

  private ringed: ReturnType<typeof setTimeout> | undefined;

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
    clearTimeout(this.ringed);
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

  /** The page as the preview below draws it: a row of actions moves its grid down. */
  private page: Geometry = geometryOf('square');

  protected override willUpdate() {
    const { screen, hass, rooms, localize } = this;
    const box = geometryOf(formatOf(screen));
    const rowed =
      !!screen &&
      capsulesOfPage(hass, rooms, { key: '', kind: 'screen', screen, tiles: [] }, box, localize)
        .length > 0;
    this.page = rowed ? withRow(box) : box;
  }

  // On the row where the page draws one; else in the gap above the grid, so that an empty row
  // can still be set.
  private rowEntry(): string {
    const box = this.page;
    const row = rowArea(box);
    const height = Math.min(row.height, box.top - row.top);
    return styleOfBox(percentOf(box, { ...row, height }));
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

  /** The tile whose handles are shown: the one in front, when nothing is being moved. */
  private get front(): PlacedTile | undefined {
    if (this.selected === undefined || this.moving || this.ghost || !this.sizes) return undefined;
    return this.tiles[this.selected];
  }

  private pulled(side: Side, cells: number): Pull {
    const sizes = this.sizes ?? [];
    return pullSide(gridOf(this.screen), this.tiles, this.selected!, side, cells, sizes);
  }

  // A handle that is dragged gives the shape as the pointer goes, and writes it at the release;
  // touched without moving, it toggles its dimension.
  private readonly grab = (side: Side, event: PointerEvent) => {
    const { gapX, gapY, width } = this.page;
    const shown = this.renderRoot.querySelector('.stage')!.getBoundingClientRect().width;
    const scale = shown > 0 ? shown / width : 1;
    const handle = event.currentTarget as HTMLElement;
    try {
      handle.setPointerCapture(event.pointerId);
    } catch {
      // A pointer that is gone: the drag goes on without the capture.
    }
    this.pressed = {
      id: event.pointerId,
      side,
      x: event.clientX,
      y: event.clientY,
      unit: { x: (CELL + gapX) * scale, y: (CELL + gapY) * scale },
      moved: false,
    };
  };

  /** How many cells the pointer has gone, outwards from the side. */
  private cells(event: PointerEvent): number {
    const { side, x, y, unit } = this.pressed!;
    const across = (event.clientX - x) / unit.x;
    const down = (event.clientY - y) / unit.y;
    const gone = { left: -across, right: across, top: -down, bottom: down }[side];
    return Math.round(gone);
  }

  private readonly pull = (event: PointerEvent) => {
    const { pressed } = this;
    if (!pressed || event.pointerId !== pressed.id || !this.front) return;
    pressed.moved ||= distance(event, pressed) > TAP;
    if (!pressed.moved) return;
    const outcome = this.pulled(pressed.side, this.cells(event));
    this.shape = outcome.kind === 'resize' ? outcome : undefined;
    this.ring(outcome.kind === 'refused' && outcome.reason === 'occupied' ? outcome.by : undefined);
  };

  private readonly release = (event: PointerEvent) => {
    const { pressed } = this;
    if (!pressed || event.pointerId !== pressed.id) return;
    if (this.front) {
      if (pressed.moved) this.settle(pressed.side, this.cells(event));
      else this.toggle(pressed.side);
    }
    this.pressed = undefined;
    this.shape = undefined;
  };

  private readonly lose = () => {
    this.pressed = undefined;
    this.shape = undefined;
    this.ring(undefined);
  };

  // A click without a pointer is a key on the handle: a pointer has been handled already.
  private tap(side: Side, event: MouseEvent) {
    if (event.detail === 0) this.toggle(side);
  }

  private toggle(side: Side) {
    const tile = this.front;
    if (!tile) return;
    const { cols, rows } = spanOf(tile.size);
    this.settle(side, (side === 'left' || side === 'right' ? cols : rows) === 1 ? 1 : -1);
  }

  private onHandleKey(side: Side, event: KeyboardEvent) {
    const cells = OUTWARDS[side].indexOf(event.key) === 0 ? 1 : -1;
    if (!OUTWARDS[side].includes(event.key) || !this.front) return;
    event.preventDefault();
    this.settle(side, cells);
  }

  private settle(side: Side, cells: number) {
    const outcome = this.pulled(side, cells);
    const index = this.selected!;
    this.ring(outcome.kind === 'refused' && outcome.reason === 'occupied' ? outcome.by : undefined);
    if (outcome.kind === 'resize') {
      const { size, spot } = outcome;
      this.fire('zellige-ed-reshape', { page: this.index ?? 0, index, size, ...spot });
    } else if (outcome.kind === 'refused') {
      this.fire('zellige-ed-reshape-refused', outcome);
    }
  }

  private ring(blocker: number | undefined) {
    clearTimeout(this.ringed);
    this.blocker = blocker;
    if (blocker !== undefined) this.ringed = setTimeout(() => (this.blocker = undefined), RING_FOR);
  }

  private renderHandles(box: Geometry, tile: PlacedTile) {
    const { left, top, width, height } = boxOf(box, tile, tile.size);
    const places: Array<[Side, number, number]> = [
      ['top', left + width / 2, top],
      ['right', left + width, top + height / 2],
      ['bottom', left + width / 2, top + height],
      ['left', left, top + height / 2],
    ];
    return places.map(
      ([side, x, y]) =>
        html`<button
          class="handle ${side}"
          type="button"
          style="left:${x}%;top:${y}%"
          aria-label=${this.text(HANDLES[side])}
          @pointerdown=${(event: PointerEvent) => this.grab(side, event)}
          @pointermove=${this.pull}
          @pointerup=${this.release}
          @pointercancel=${this.lose}
          @click=${(event: MouseEvent) => this.tap(side, event)}
          @keydown=${(event: KeyboardEvent) => this.onHandleKey(side, event)}
        >
          <span></span>
        </button>`,
    );
  }

  protected override render() {
    const { screen } = this;
    if (!screen) return nothing;
    const page = this.index ?? 0;
    const tiles = tilesOf(screen, page);
    const { ghost, target, lifted, shape, blocker } = this;
    const box = this.page;
    const dark = isDark(screen.mode, this.hass?.states);
    const [ring, edge] = dark ? ['#f4f4ee', '#111210'] : ['#111210', '#f4f4ee'];
    const blocked = blocker !== undefined ? tiles[blocker] : undefined;
    const front = this.front;
    return html`<div class="stage" style="--ed-ring:${ring};--ed-ring-edge:${edge}">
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
        style=${this.rowEntry()}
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
      ${
        shape
          ? html`<div
              class="reshape"
              style="${styleOfBox(boxOf(box, shape.spot, shape.size))};${cornersOf(box, shape.size)}"
            ></div>`
          : nothing
      }
      ${
        blocked
          ? html`<div
              class="blocker"
              style="${styleOfBox(boxOf(box, blocked, blocked.size))};${cornersOf(box, blocked.size)}"
            ></div>`
          : nothing
      }
      ${front ? this.renderHandles(box, front) : nothing}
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

/** A handle that moves no further than this is only touched. */
const TAP = 6;

/** How long the tile in the way stays ringed. */
const RING_FOR = 1500;

const distance = (event: PointerEvent, from: { x: number; y: number }) =>
  Math.hypot(event.clientX - from.x, event.clientY - from.y);

const HANDLES: Record<Side, PlainKey> = {
  top: 'editor_handle_top',
  right: 'editor_handle_right',
  bottom: 'editor_handle_bottom',
  left: 'editor_handle_left',
};

/** The arrows that pull a side outwards, then inwards. */
const OUTWARDS: Record<Side, [string, string]> = {
  top: ['ArrowUp', 'ArrowDown'],
  right: ['ArrowRight', 'ArrowLeft'],
  bottom: ['ArrowDown', 'ArrowUp'],
  left: ['ArrowLeft', 'ArrowRight'],
};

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
