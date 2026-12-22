// The tiles of a page of an adaptive screen, in their order (specs/004-screen-formats, histoire 3):
// one line each, that is dragged by a finger or a mouse, moved one step by its arrows, or picked up
// with M and put down with Enter. It changes nothing: each gesture goes up as an event, and the
// view (order.ts) writes it and says it.
import { css, html, LitElement, nothing } from 'lit';
import { repeat } from 'lit/directives/repeat.js';

import { IconFollower } from '@zellige/shared/draw/icon-follower';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Tile } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';

import { DragGesture, type DragHandlers, type Point } from '../../drag';
import { iconStyles, iconSvg } from '../../icon';
import { keyAction, type KeyAction } from '../../keys';
import { editorStyles } from '../../styles';
import { defaultIcon } from '../devices';
import { domainWord, sizeWord } from '../words';

/** How near the edge of the window a drag scrolls the page, and by how much at each move. */
const EDGE = 72;
const STEP = 16;

export class ZelligeEdOrderList extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    tiles: { attribute: false },
    /** What each tile is called, in the same order. */
    names: { attribute: false },
    page: { attribute: false },
    /** How many pages the screen has. */
    pages: { attribute: false },
    selected: { attribute: false },
    /** The rank of the tile being moved, and how. */
    lifted: { attribute: false },
    via: { attribute: false },
  };

  static override styles = [
    editorStyles,
    iconStyles,
    css`
      :host {
        display: block;
        min-width: 0;
      }
      ol {
        display: flex;
        flex-direction: column;
        gap: 4px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li {
        display: flex;
        align-items: stretch;
        gap: 4px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-surface);
      }
      li.on {
        border-color: var(--ed-accent-edge);
        box-shadow: inset 0 0 0 1px var(--ed-accent-edge);
      }
      li.lifted {
        border-style: dashed;
        border-color: var(--ed-text);
      }
      button {
        border: 0;
        border-radius: 10px;
        background: none;
        cursor: pointer;
      }
      .row {
        display: flex;
        flex: 1;
        align-items: center;
        gap: 8px;
        min-width: 0;
        min-height: 52px;
        padding: 4px 8px;
        text-align: left;
        /* A finger scrolls the page until a press that stays arms the drag. */
        touch-action: pan-y;
        user-select: none;
        scroll-margin-bottom: calc(var(--ed-sheet-room, 0px) + var(--ed-bar-h, 0px) + 16px);
      }
      .grip {
        display: inline-flex;
        color: var(--ed-muted);
        cursor: grab;
      }
      .rank {
        min-width: 2ch;
        color: var(--ed-muted);
        font-size: 13px;
        font-weight: 600;
        text-align: right;
      }
      .text {
        flex: 1;
        min-width: 0;
      }
      .name {
        display: block;
        overflow-wrap: anywhere;
        font-size: 14px;
        font-weight: 600;
      }
      .sub {
        display: block;
        color: var(--ed-muted);
        font-size: 12px;
      }
      .badge {
        flex: none;
        padding: 2px 8px;
        border-radius: 8px;
        background: var(--ed-line);
        font-size: 12px;
      }
      .step {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        width: 44px;
      }
      .step:disabled {
        opacity: 0.3;
        cursor: default;
      }
      .moving {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 8px;
      }
      .sr {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare tiles?: Tile[];

  declare names?: string[];

  declare page?: number;

  declare pages?: number;

  declare selected?: number | undefined;

  declare lifted?: number | undefined;

  declare via?: 'keyboard' | 'pointer' | undefined;

  readonly icons = new IconFollower(this);

  private readonly text = sayer(() => this.localize);

  private gesture: DragGesture | undefined;

  private host: HTMLElement | undefined;

  /** The rank the dragged tile had when it was grabbed. */
  private grabbed = 0;

  /** A tile is the same line wherever it goes: its element keeps the focus and the drag. */
  private readonly ids = new WeakMap<Tile, number>();

  private nextId = 0;

  private readonly handlers: DragHandlers = {
    grab: (target) => {
      const row = (target as Element | null)?.closest?.<HTMLElement>('button.row');
      return row ? Number(row.dataset['index']) : undefined;
    },
    start: (index, at) => {
      this.grabbed = index;
      this.drag('start', index, at);
    },
    move: (at) => {
      this.drag('over', this.rankAt(at.y), at);
      if (at.y < EDGE) window.scrollBy(0, -STEP);
      else if (at.y > window.innerHeight - EDGE) window.scrollBy(0, STEP);
    },
    drop: (at) => this.drag('drop', this.rankAt(at.y), at),
    cancel: () => this.drag('cancel', this.grabbed),
  };

  override disconnectedCallback() {
    this.gesture?.disconnect();
    this.gesture = undefined;
    this.host = undefined;
    super.disconnectedCallback();
  }

  protected override updated() {
    const list = this.renderRoot.querySelector<HTMLElement>('ol') ?? undefined;
    if (list === this.host) return;
    this.gesture?.disconnect();
    this.host = list;
    this.gesture = list ? new DragGesture(list, this.handlers) : undefined;
  }

  /** Puts the focus on a line, once it is drawn; on one of its arrows when `delta` says which. */
  async focusRow(index: number, delta?: -1 | 1) {
    await this.updateComplete;
    const line = this.renderRoot.querySelectorAll<HTMLElement>('li')[index];
    const arrow = delta && line?.querySelector<HTMLButtonElement>(delta < 0 ? '.up' : '.down');
    const target = arrow && !arrow.disabled ? arrow : line?.querySelector<HTMLElement>('.row');
    target?.focus();
  }

  /** Brings a line into view, above what covers the foot of the window. */
  async reveal(index: number) {
    await this.updateComplete;
    this.renderRoot
      .querySelectorAll('li')
      [index]?.querySelector('.row')
      ?.scrollIntoView?.({ block: 'nearest' });
  }

  /** The rank under a height of the window: how many of the other lines are above it. */
  private rankAt(y: number): number {
    const lines = Array.from(this.renderRoot.querySelectorAll('li'));
    const lifted = this.lifted ?? this.grabbed;
    return lines
      .filter((_, at) => at !== lifted)
      .filter((line) => {
        const box = line.getBoundingClientRect();
        return box.top + box.height / 2 < y;
      }).length;
  }

  private drag(phase: 'start' | 'over' | 'drop' | 'cancel', to: number, client?: Point) {
    this.fire('zellige-ed-order-drag', { phase, index: this.grabbed, to, client });
  }

  protected override render() {
    const tiles = this.tiles ?? [];
    return html`<p class="sr" id="keys">${this.text('editor_order_keys')}</p>
      ${this.via === 'keyboard' ? this.renderMoving() : nothing}
      <ol aria-label=${this.text('editor_order_title')} @keydown=${this.onKey}>
        ${repeat(
          tiles,
          (tile) => this.idOf(tile),
          (tile, at) => this.renderLine(tile, at, tiles.length),
        )}
      </ol>`;
  }

  private idOf(tile: Tile): number {
    let id = this.ids.get(tile);
    if (id === undefined) {
      id = this.nextId += 1;
      this.ids.set(tile, id);
    }
    return id;
  }

  private renderLine(tile: Tile, at: number, total: number) {
    const name = this.names?.[at] ?? '';
    const on = this.selected === at;
    const word = domainWord(tile);
    return html`<li class="${on ? 'on' : ''} ${this.lifted === at ? 'lifted' : ''}">
      <button
        class="row"
        type="button"
        data-index=${at}
        aria-pressed=${on ? 'true' : 'false'}
        aria-describedby="keys"
        aria-keyshortcuts="M Shift+ArrowUp Shift+ArrowDown"
        @click=${() => this.fire('zellige-ed-pick', { page: this.page ?? 0, index: at })}
      >
        <span class="grip" aria-hidden="true">${iconSvg('ui-grip')}</span>
        <span class="rank">${at + 1}</span>
        ${iconSvg(tile.icon ?? defaultIcon(this.hass, tile))}
        <span class="text">
          <span class="name">${name}</span>
          <span class="sub">${word ? this.text(word) : ''}</span>
        </span>
        <span class="badge">${this.text(sizeWord(tile.size))}</span>
      </button>
      <button
        class="step up"
        type="button"
        aria-label=${this.text('editor_order_up', { name })}
        ?disabled=${at === 0}
        @click=${() => this.fire('zellige-ed-order-step', { index: at, delta: -1 })}
      >
        ${iconSvg('ui-up')}
      </button>
      <button
        class="step down"
        type="button"
        aria-label=${this.text('editor_order_down', { name })}
        ?disabled=${at === total - 1}
        @click=${() => this.fire('zellige-ed-order-step', { index: at, delta: 1 })}
      >
        ${iconSvg('ui-down')}
      </button>
    </li>`;
  }

  // The way of a move for who started it with « Move to… » and has no arrows on a keyboard.
  private renderMoving() {
    const key = (action: KeyAction) => () => this.fire('zellige-ed-move-key', { action });
    const button = (name: string, label: string, action: KeyAction) =>
      html`<button class="btn ${name}" type="button" @click=${key(action)}>${label}</button>`;
    return html`<div class="moving">
      ${button('earlier', this.text('editor_drag_up'), { kind: 'arrow', direction: 'up' })}
      ${button('later', this.text('editor_drag_down'), { kind: 'arrow', direction: 'down' })}
      ${
        (this.pages ?? 1) > 1
          ? [
              button('page-prev', this.text('editor_drag_page_prev'), { kind: 'page', delta: -1 }),
              button('page-next', this.text('editor_drag_page_next'), { kind: 'page', delta: 1 }),
            ]
          : nothing
      }
      ${button('primary drop', this.text('editor_drag_drop'), { kind: 'drop' })}
      ${button('cancel', this.text('editor_drag_cancel'), { kind: 'cancel' })}
    </div>`;
  }

  private readonly onKey = (event: KeyboardEvent) => {
    const row = (event.target as Element).closest<HTMLElement>('button.row');
    const action = keyAction(event);
    if (!row || !action) return;
    const index = Number(row.dataset['index']);
    if (this.via === 'keyboard') {
      if (action.kind === 'start') return;
      event.preventDefault();
      this.fire('zellige-ed-move-key', { action });
    } else if (action.kind === 'start') {
      event.preventDefault();
      this.fire('zellige-ed-move-start', { page: this.page ?? 0, index });
    } else if (action.kind === 'arrow') {
      event.preventDefault();
      const delta = action.direction === 'up' || action.direction === 'left' ? -1 : 1;
      const next = index + delta;
      if (next < 0 || next >= (this.tiles?.length ?? 0)) return;
      if (event.shiftKey) this.fire('zellige-ed-order-step', { index, delta });
      else void this.focusRow(next);
    }
  };

  private fire(type: string, detail: unknown) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

// The same file can be loaded twice on one page (B-11).
if (!customElements.get('zellige-ed-order-list')) {
  customElements.define('zellige-ed-order-list', ZelligeEdOrderList);
}
