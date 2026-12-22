// « Regenerate from the room » (FR-020; mockup ED-12): the proposal of the room is made again
// and shown first, with what the person would lose, and nothing is written until « Validate ».
// Validated, it replaces the pages and only the pages: the name, the room, the mode, the sleep,
// the header and the « Home » page stay as they are. The write is the saver's, as any gesture.
import { css, html, LitElement, nothing } from 'lit';

import { formatOf } from '@zellige/shared/formats';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Page, Screen, Tile } from '@zellige/shared/layout';
import { sayer, type PlainKey } from '@zellige/shared/strings';
import { getProposal, type Proposal } from '@zellige/shared/websocket/proposal-get';

import { FINAL, failureKey } from '../create/create';
import '../create/proposal';
import { tileName } from '../screen/devices';
import type { Saver, Target } from '../saving';
import type { EditorState } from '../store/store';
import { editorStyles } from '../styles';
import { asNew } from './duplicate';

export const END = 'zellige-ed-regenerate-end';

/** The names of the tiles that go, before « and 3 more ». */
const NAMED = 5;

const keyOf = (tile: Tile) =>
  tile.kind === 'lights_off' ? 'lights_off' : `${tile.kind}:${tile.entity_id ?? tile.screen_id}`;

/**
 * What the pages of the proposal take from the ones the person has: the tiles that are not in
 * it any more, and the names and icons chosen by hand (a proposal has none).
 */
export function lossOf(current: Page[], proposed: Page[]): { gone: Tile[]; custom: number } {
  const kept = new Set(proposed.flatMap((page) => page.tiles.map(keyOf)));
  const tiles = current.flatMap((page) => page.tiles);
  return {
    gone: tiles.filter((tile) => !kept.has(keyOf(tile))),
    custom: tiles.filter((tile) => tile.name || tile.icon).length,
  };
}

export class ZelligeEdRegenerate extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    state: { attribute: false },
    saver: { attribute: false },
    revision: { attribute: false },
    target: { attribute: false },
    stage: { state: true },
    proposal: { state: true },
    failed: { state: true },
    final: { state: true },
    failure: { state: true },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        display: block;
      }
      .status {
        max-width: 560px;
        margin: 64px auto 0;
        text-align: center;
      }
      .status p {
        margin: 0 0 16px;
        line-height: 1.5;
      }
      .status .failed {
        color: var(--ed-danger);
      }
      .status .row {
        display: flex;
        gap: 8px;
        justify-content: center;
      }
      .notice {
        margin: 0 24px;
        padding: 12px 16px;
        border-radius: 12px;
        background: var(--ed-notice-bg);
        color: var(--ed-notice-text);
        line-height: 1.5;
      }
      .notice p {
        margin: 0;
      }
      .notice p + p {
        margin-top: 4px;
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare state?: EditorState;

  declare saver?: Saver;

  /** Moves with what the saver writes: the screen is read again from it. */
  declare revision?: number;

  /** The screen that is regenerated. */
  declare target?: Target;

  declare private stage: 'loading' | 'failed' | 'proposal';

  declare private proposal?: Proposal;

  declare private failed?: PlainKey;

  declare private final: boolean;

  declare private failure?: PlainKey | undefined;

  /** Moves each time the person asks or leaves, so that an answer that is late is dropped. */
  private requests = 0;

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.stage = 'loading';
    this.final = false;
  }

  override disconnectedCallback() {
    this.requests += 1;
    super.disconnectedCallback();
  }

  protected override firstUpdated() {
    this.ask();
  }

  private get screen(): Screen | undefined {
    return this.target && this.saver?.current<Screen>(this.target);
  }

  protected override render() {
    const { screen, proposal } = this;
    if (!screen) return nothing;
    if (this.stage === 'loading') {
      return html`<div class="status">
        <p role="status">${this.text('editor_create_generating')}</p>
        <button class="btn" type="button" @click=${this.cancel}>
          ${this.text('editor_create_cancel')}
        </button>
      </div>`;
    }
    if (this.stage === 'failed' || !proposal) {
      return html`<div class="status">
        <p class="failed" role="alert">${this.failed ? this.text(this.failed) : nothing}</p>
        <div class="row">
          <button class="btn" type="button" @click=${this.cancel}>
            ${this.text('editor_create_cancel')}
          </button>
          ${
            this.final
              ? nothing
              : html`<button class="btn primary" type="button" @click=${this.ask}>
                  ${this.text('editor_common_retry')}
                </button>`
          }
        </div>
      </div>`;
    }
    const area = this.state?.catalog?.areas.find((one) => one.id === screen.area_id);
    return html`${this.renderNotice(screen, proposal)}
      <zellige-ed-proposal
        .hass=${this.hass}
        .localize=${this.localize}
        .rooms=${this.state?.rooms}
        .layout=${this.state?.layout}
        .catalog=${this.state?.catalog}
        .proposal=${proposal}
        .screen=${{ ...asNew(screen), pages: proposal.screen.pages }}
        .areaName=${area?.name ?? screen.name}
        .failure=${this.failure}
        .plain=${true}
        @zellige-ed-proposal-validate=${this.validate}
        @zellige-ed-proposal-cancel=${this.cancel}
      ></zellige-ed-proposal>`;
  }

  // What is lost is said before the person validates, never after (FR-020).
  private renderNotice(screen: Screen, proposal: Proposal) {
    const { gone, custom } = lossOf(screen.pages, proposal.screen.pages);
    const names = gone.slice(0, NAMED).map((tile) => this.nameOf(tile));
    const more = gone.length - names.length;
    const list =
      more > 0
        ? `${names.join(', ')} ${this.text('wall_alert_more', { count: more })}`
        : names.join(', ');
    return html`<div class="notice" role="status">
      <p>${this.text('editor_regenerate_notice', { name: screen.name })}</p>
      ${
        gone.length === 0
          ? nothing
          : html`<p>
              ${
                gone.length === 1
                  ? this.text('editor_regenerate_lost_one', { names: list })
                  : this.text('editor_regenerate_lost_many', { count: gone.length, names: list })
              }
            </p>`
      }
      ${
        custom === 0
          ? nothing
          : html`<p>
              ${
                custom === 1
                  ? this.text('editor_regenerate_custom_one')
                  : this.text('editor_regenerate_custom_many', { count: custom })
              }
            </p>`
      }
    </div>`;
  }

  private nameOf(tile: Tile): string {
    if (tile.name) return tile.name;
    if (tile.kind === 'lights_off') return this.text('wall_lights_off');
    if (tile.kind === 'screen') {
      return this.state?.layout?.screens.find((one) => one.id === tile.screen_id)?.name ?? '';
    }
    return tileName(this.hass, tile, this.state?.catalog);
  }

  private readonly ask = () => {
    const { hass, screen } = this;
    if (!hass || !screen?.area_id) return;
    this.stage = 'loading';
    const request = (this.requests += 1);
    getProposal(hass, screen.area_id, formatOf(screen)).then(
      (proposal) => {
        if (request !== this.requests) return;
        this.proposal = proposal;
        this.failure = undefined;
        this.stage = 'proposal';
      },
      (error: { code?: string }) => {
        if (request !== this.requests) return;
        this.failed = failureKey(error?.code);
        this.final = FINAL.has(error?.code ?? '');
        this.stage = 'failed';
      },
    );
  };

  private readonly validate = () => {
    const { saver, target, proposal } = this;
    if (!saver || !target || !proposal) return;
    const pages = proposal.screen.pages;
    const done = saver.edit<Screen>(target, (copy) => ({ ...copy, pages: structuredClone(pages) }));
    if (done) this.end(true);
    else this.failure = 'editor_error_unknown';
  };

  private readonly cancel = () => this.end(false);

  private end(applied: boolean) {
    this.requests += 1;
    this.dispatchEvent(new CustomEvent(END, { detail: { applied } }));
  }
}

if (!customElements.get('zellige-ed-regenerate')) {
  customElements.define('zellige-ed-regenerate', ZelligeEdRegenerate);
}
