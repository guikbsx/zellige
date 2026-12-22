// The creation of a screen from a room (US1, FR-013, FR-016, FR-017, SC-004): the window, the
// wait for the proposal, the proposal, and the creation. This page holds the draft, because the
// shell does not: nothing leaves the page before « Validate », and leaving a draft that was
// touched asks first.
import { css, html, LitElement, nothing } from 'lit';

import type { Hass, Localize } from '@zellige/shared/hass';
import { type PlainKey, sayer } from '@zellige/shared/strings';
import type { NewScreen } from '@zellige/shared/layout';
import { createScreen } from '@zellige/shared/websocket/screens-create';
import { getProposal, type Proposal } from '@zellige/shared/websocket/proposal-get';

import { errorKey } from '../errors';
import '../list/list';
import { go } from '../route';
import { draftOf, type Draft, needsConfirmation } from '../store/draft';
import type { EditorState } from '../store/store';
import { editorStyles } from '../styles';
import { emptyScreen, type Empty } from './empty';
import { type Generate, windowStyles } from './new-screen';
import './new-screen';
import './proposal';
import '../screen/screen-view';

type Stage = 'choose' | 'loading' | 'failed' | 'proposal' | 'touch-up';

/** The answers that mean asking again will not change anything. */
export const FINAL = new Set(['not_found', 'empty_area']);

/** The sentence for a proposal that could not be made. */
export function failureKey(code: string | undefined): PlainKey {
  if (code === 'not_found') return 'editor_create_room_gone';
  if (code === 'empty_area') return 'editor_create_room_empty';
  const known = errorKey(code);
  return known === 'editor_error_unknown' ? 'editor_create_failed' : known;
}

export class ZelligeEdCreate extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    state: { attribute: false },
    draft: { attribute: false },
    stage: { state: true },
    proposal: { state: true },
    areaName: { state: true },
    failed: { state: true },
    final: { state: true },
    failure: { state: true },
    busy: { state: true },
    leaving: { state: true },
  };

  static override styles = [
    editorStyles,
    windowStyles,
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
      dialog.leave {
        width: min(440px, calc(100vw - 32px));
      }
      dialog.leave p {
        margin: 8px 0 20px;
        color: var(--ed-muted);
        line-height: 1.5;
      }
      dialog.leave .row {
        display: flex;
        gap: 8px;
        justify-content: flex-end;
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare state?: EditorState;

  /**
   * The screen being made: the proposal as the person chose it, then as they retouched it. The
   * editor of the grid (lot 7) changes it with `edited`, and « Validate » sends what it holds.
   */
  declare draft?: Draft;

  declare private stage: Stage;

  declare private proposal?: Proposal;

  declare private areaName?: string;

  /** The sentence for a proposal that could not be made. */
  declare private failed?: PlainKey | undefined;

  /** The failure is not worth asking again. */
  declare private final: boolean;

  /** The sentence for a creation that was refused. */
  declare private failure?: PlainKey | undefined;

  declare private busy: boolean;

  declare private leaving: boolean;

  /** What was asked last, for « Try again ». */
  private asked: Generate | undefined;

  /** Moves each time the person asks or leaves, so that an answer that is late is dropped. */
  private requests = 0;

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.stage = 'choose';
    this.final = false;
    this.busy = false;
    this.leaving = false;
  }

  override disconnectedCallback() {
    // Nothing is waited for once the page is gone.
    this.requests += 1;
    super.disconnectedCallback();
  }

  protected override updated() {
    const sure = this.renderRoot.querySelector<HTMLDialogElement>('dialog.leave');
    if (sure && !sure.open) sure.showModal();
  }

  protected override render() {
    switch (this.stage) {
      case 'choose':
        return html`<zellige-ed-list
            .hass=${this.hass}
            .localize=${this.localize}
            .state=${this.state}
          ></zellige-ed-list>
          <zellige-ed-new-screen
            .hass=${this.hass}
            .localize=${this.localize}
            .catalog=${this.state?.catalog}
            .layout=${this.state?.layout}
            .busy=${this.busy}
            .failure=${this.failure}
            @zellige-ed-new-empty=${this.onEmpty}
            @zellige-ed-new-generate=${this.onGenerate}
            @zellige-ed-new-cancel=${this.leave}
          ></zellige-ed-new-screen>`;
      case 'loading':
        return html`<div class="status">
          <p role="status">${this.text('editor_create_generating')}</p>
          <button class="btn" type="button" @click=${this.leave}>
            ${this.text('editor_create_cancel')}
          </button>
        </div>`;
      case 'failed':
        return html`<div class="status">
          <p class="failed" role="alert">${this.failed ? this.text(this.failed) : nothing}</p>
          <div class="row">
            <button class="btn" type="button" @click=${this.leave}>
              ${this.text('editor_create_cancel')}
            </button>
            ${
              this.final
                ? nothing
                : html`<button class="btn primary" type="button" @click=${this.retry}>
                    ${this.text('editor_common_retry')}
                  </button>`
            }
          </div>
        </div>`;
      case 'proposal':
        return this.renderProposal();
      case 'touch-up':
        return this.renderTouchUp();
    }
  }

  private renderProposal() {
    const { proposal, draft } = this;
    if (!proposal || !draft) return nothing;
    return html`<zellige-ed-proposal
        .hass=${this.hass}
        .localize=${this.localize}
        .rooms=${this.state?.rooms}
        .layout=${this.state?.layout}
        .catalog=${this.state?.catalog}
        .proposal=${proposal}
        .screen=${draft.screen}
        .areaName=${this.areaName}
        .busy=${this.busy}
        .failure=${this.failure}
        @zellige-ed-proposal-validate=${this.validate}
        @zellige-ed-proposal-cancel=${this.cancelProposal}
        @zellige-ed-proposal-touch-up=${this.touchUp}
      ></zellige-ed-proposal>
      ${this.leaving ? this.renderLeaving() : nothing}`;
  }

  // The editor of the screen works on the draft held here and gives it back after each gesture.
  private renderTouchUp() {
    if (!this.draft) return nothing;
    return html`<zellige-ed-screen
      .hass=${this.hass}
      .localize=${this.localize}
      .state=${this.state}
      .draft=${this.draft}
      @zellige-ed-draft=${this.onDraft}
      @zellige-ed-draft-back=${this.backToProposal}
    ></zellige-ed-screen>`;
  }

  private readonly touchUp = () => {
    if (this.draft && !this.busy) this.stage = 'touch-up';
  };

  private readonly onDraft = (event: Event) => {
    this.draft = (event as CustomEvent<Draft>).detail;
  };

  private readonly backToProposal = () => {
    this.stage = 'proposal';
  };

  private renderLeaving() {
    return html`<dialog
      class="leave"
      role="alertdialog"
      aria-labelledby="leave-title"
      aria-describedby="leave-hint"
      @cancel=${this.stay}
    >
      <div class="sheet">
        <h2 id="leave-title">${this.text('editor_create_leave_title')}</h2>
        <p id="leave-hint">${this.text('editor_create_leave_hint')}</p>
        <div class="row">
          <button class="btn" type="button" @click=${this.stay}>
            ${this.text('editor_create_leave_stay')}
          </button>
          <button class="btn primary" type="button" @click=${this.leaveForGood}>
            ${this.text('editor_create_leave_confirm')}
          </button>
        </div>
      </div>
    </dialog>`;
  }

  private readonly onGenerate = (event: Event) => {
    this.generate((event as CustomEvent<Generate>).detail);
  };

  private generate(asked: Generate) {
    const { hass } = this;
    if (!hass) return;
    this.asked = asked;
    this.stage = 'loading';
    this.failed = undefined;
    const request = (this.requests += 1);
    getProposal(hass, asked.areaId, asked.format).then(
      (proposal) => {
        if (request !== this.requests) return;
        this.draft = draftOf({ ...proposal.screen, mode: asked.mode });
        this.proposal = proposal;
        this.areaName =
          this.state?.catalog?.areas.find((area) => area.id === asked.areaId)?.name ??
          proposal.screen.name;
        this.failure = undefined;
        this.busy = false;
        this.leaving = false;
        this.stage = 'proposal';
      },
      (error: { code?: string }) => {
        if (request !== this.requests) return;
        this.failed = failureKey(error?.code);
        this.final = FINAL.has(error?.code ?? '');
        this.stage = 'failed';
      },
    );
  }

  private readonly retry = () => {
    if (this.asked) this.generate(this.asked);
  };

  private readonly validate = () => {
    if (this.draft) this.write(this.draft.screen, () => this.toList());
  };

  // The empty screen is written at once, and the editor opens on it.
  private readonly onEmpty = (event: Event) => {
    this.write(emptyScreen((event as CustomEvent<Empty>).detail), (id) =>
      go(this, { view: 'screen', id }),
    );
  };

  private write(screen: NewScreen, then: (id: string) => void) {
    const { hass } = this;
    if (!hass || this.busy) return;
    this.busy = true;
    this.failure = undefined;
    const request = this.requests;
    createScreen(hass, screen).then(
      ({ id }) => {
        if (request === this.requests) then(id);
      },
      (error: { code?: string }) => {
        if (request !== this.requests) return;
        this.busy = false;
        this.failure = errorKey(error?.code);
      },
    );
  }

  private readonly cancelProposal = () => {
    if (this.busy) return;
    if (this.draft && needsConfirmation(this.draft)) {
      this.leaving = true;
      return;
    }
    this.leave();
  };

  private readonly stay = (event?: Event) => {
    // Escape would close the window and leave the page as it was: the page decides.
    event?.preventDefault();
    this.leaving = false;
  };

  private readonly leaveForGood = () => {
    this.leaving = false;
    this.leave();
  };

  /** Back to the list; an answer that comes after is dropped. */
  private readonly leave = () => {
    this.requests += 1;
    this.toList();
  };

  private toList() {
    go(this, { view: 'list' });
  }
}

// The same file can be loaded twice on one page (B-11).
if (!customElements.get('zellige-ed-create')) {
  customElements.define('zellige-ed-create', ZelligeEdCreate);
}
