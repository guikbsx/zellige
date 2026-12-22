// Taking a tile off the page, and undoing it (FR-029): the device goes back among those not
// placed yet, and for ten seconds the offer to undo stays at the foot of the screen. The undo
// is a write like any other: what happened meanwhile is kept.
import { css, html, LitElement } from 'lit';

import type { Localize } from '@zellige/shared/hass';
import type { PlacedTile, Screen, Tile } from '@zellige/shared/layout';
import { sayer } from '@zellige/shared/strings';

import { gridOf } from '../format';
import { firstFree, isFree } from '../place';
import { editorStyles } from '../styles';
import { appendTile, placedEntities, removeTile as dropTile, tilesOf } from './edits';

export const UNDO_MS = 10_000;

export function removeAt(
  screen: Screen,
  page: number,
  index: number,
): { screen: Screen; removed: Tile } {
  return { screen: dropTile(screen, page, index), removed: tilesOf(screen, page)[index]! };
}

/**
 * Puts a removed tile back: where it was if that place is free, else on the first free place
 * of its size on its page, else on another page. Nothing when the screen has no room left; the
 * screen as it is when the device was placed again by hand since.
 */
export function restore(screen: Screen, page: number, removed: Tile): Screen | undefined {
  if (removed.entity_id && placedEntities(screen).has(removed.entity_id)) return screen;
  const at = (target: number, spot: { col: number; row: number }) =>
    appendTile(screen, target, { ...removed, ...spot });
  const own = tilesOf(screen, page);
  const placed = removed as PlacedTile;
  const grid = gridOf(screen);
  if (isFree(grid, own, placed, placed.size)) return at(page, placed);
  const order = [page, ...screen.pages.map((_, other) => other).filter((other) => other !== page)];
  for (const target of order) {
    const spot = firstFree(grid, tilesOf(screen, target), removed.size);
    if (spot) return at(target, spot);
  }
  return undefined;
}

export class ZelligeEdUndo extends LitElement {
  static override properties = {
    localize: { attribute: false },
    name: { attribute: false },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        position: fixed;
        left: 50%;
        bottom: calc(24px + var(--ed-bar-h, 0px));
        z-index: 5;
        display: flex;
        align-items: center;
        gap: 16px;
        max-width: calc(100% - 32px);
        padding: 10px 10px 10px 16px;
        border-radius: 12px;
        background: var(--ed-text);
        color: var(--ed-bg);
        box-shadow: 0 6px 24px rgba(0, 0, 0, 0.3);
        transform: translateX(-50%);
      }
      button {
        min-height: 44px;
        padding: 0 14px;
        border: 1px solid currentColor;
        border-radius: 8px;
        background: none;
        color: inherit;
        font-weight: 600;
        cursor: pointer;
      }
    `,
  ];

  declare localize?: Localize;

  declare name?: string;

  private timer: ReturnType<typeof setTimeout> | undefined;

  private readonly text = sayer(() => this.localize);

  override connectedCallback() {
    super.connectedCallback();
    this.setAttribute('role', 'status');
    this.timer = setTimeout(() => this.say('zellige-ed-undo-expire'), UNDO_MS);
  }

  override disconnectedCallback() {
    clearTimeout(this.timer);
    super.disconnectedCallback();
  }

  protected override render() {
    return html`<span>${this.text('editor_screen_removed', { name: this.name ?? '' })}</span>
      <button type="button" @click=${() => this.undo()}>
        ${this.text('editor_screen_undo')}
      </button>`;
  }

  private undo() {
    clearTimeout(this.timer);
    this.say('zellige-ed-undo');
  }

  private say(type: string) {
    this.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true }));
  }
}

if (!customElements.get('zellige-ed-undo')) {
  customElements.define('zellige-ed-undo', ZelligeEdUndo);
}
