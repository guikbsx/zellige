// What a player has to play: the folders Home Assistant lists, one level at a time
// (media_player/browse_media, open to every account). Asked only while it is shown.
import { html, LitElement, nothing } from 'lit';

import type { Hass } from '@zellige/shared/hass';

import { touch } from '../touch';
import { libraryStyles } from './styles';

interface Item {
  title: string;
  media_content_id: string;
  media_content_type: string;
  can_play?: boolean;
  can_expand?: boolean;
  children?: Item[];
}

export class ZelligeLibrary extends LitElement {
  static override properties = {
    hass: { attribute: false },
    entityId: { attribute: false },
    labels: { attribute: false },
    trail: { state: true },
    node: { state: true },
  };

  static override styles = libraryStyles;

  declare hass: Hass;

  declare entityId: string;

  declare labels: { back: string; empty: string; failed: string };

  /** The folders gone into, the last one in front. */
  declare private trail: Item[];

  /** The folder in front; nothing while it is asked, null when it did not answer. */
  declare private node: Item | null | undefined;

  private asking = 0;

  constructor() {
    super();
    this.trail = [];
  }

  override connectedCallback() {
    super.connectedCallback();
    void this.ask();
  }

  private async ask() {
    const mine = ++this.asking;
    const at = this.trail[this.trail.length - 1];
    this.node = undefined;
    try {
      const found = await this.hass.callWS?.<Item>({
        type: 'media_player/browse_media',
        entity_id: this.entityId,
        ...(at
          ? { media_content_id: at.media_content_id, media_content_type: at.media_content_type }
          : {}),
      });
      if (mine === this.asking) this.node = found ?? null;
    } catch {
      if (mine === this.asking) this.node = null;
    }
  }

  private go(trail: Item[]) {
    this.trail = trail;
    void this.ask();
  }

  private choose(item: Item) {
    if (item.can_expand) return this.go([...this.trail, item]);
    this.dispatchEvent(
      new CustomEvent('zellige-play', {
        detail: { id: item.media_content_id, type: item.media_content_type },
      }),
    );
  }

  protected override render() {
    const items = this.node?.children ?? [];
    return html`${
      this.trail.length
        ? html`<button
            type="button"
            class="item up"
            ${touch(() => ({ tap: () => this.go(this.trail.slice(0, -1)) }))}
          >
            ${this.labels.back}
          </button>`
        : nothing
    }
    ${items.map(
      (item) =>
        html`<button type="button" class="item" ${touch(() => ({ tap: () => this.choose(item) }))}>
          ${item.title}
        </button>`,
    )}
    ${
      this.node === null
        ? html`<p>${this.labels.failed}</p>`
        : this.node && !items.length
          ? html`<p>${this.labels.empty}</p>`
          : nothing
    }`;
  }
}

if (!customElements.get('zellige-library')) {
  customElements.define('zellige-library', ZelligeLibrary);
}
