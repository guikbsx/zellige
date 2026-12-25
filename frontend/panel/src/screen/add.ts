// Adding a device to the screen (FR-028, FR-030; mockup ED-7): it takes the first free place of
// the page that is open, in the size its domain proposes. Without one, the window « page full »
// offers the three ways out of `planAdd`, and says what each of them costs.
import { css, html, LitElement, nothing } from 'lit';

import { DOMAINS, domainOf } from '@zellige/shared/domains';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Screen, Size } from '@zellige/shared/layout';
import { usefulSizes } from '@zellige/shared/shapes';
import { sayer } from '@zellige/shared/strings';

import { gridOf } from '../format';
import {
  fitSize,
  planAdd,
  type AddOption,
  type AddPlan,
  type AskPlan,
  type DirectPlan,
} from '../place';
import { ENERGY_REF, isRef, tileFor, whereIs } from '../pickers/refs';
import { editorStyles } from '../styles';
import { appendPage, appendTile, patchTile } from './edits';
import { lostWord, sizeWord } from './words';
import { windowMotion, withMotion } from '../motion';

export type Plan = AddPlan | { kind: 'placed'; page: number };

/** The sizes that serve a device, and the one its domain proposes. */
function shapeOf(entityId: string, hass?: Hass): { allowed: Size[]; proposed: Size } {
  if (entityId.startsWith(ENERGY_REF)) {
    const allowed = usefulSizes(hass, entityId);
    const proposed =
      (['large', 'tall'] as const).find((size) => allowed.indexOf(size) >= 0) ??
      (entityId === `${ENERGY_REF}gas` || entityId === `${ENERGY_REF}water` ? 'small' : 'medium');
    return { allowed, proposed };
  }
  const domain = DOMAINS[domainOf(entityId)];
  return domain
    ? { allowed: usefulSizes(hass, entityId), proposed: domain.proposed }
    : { allowed: ['small'], proposed: 'small' };
}

export function planFor(
  screen: Screen,
  current: number,
  entityId: string,
  size?: Size,
  hass?: Hass,
): Plan {
  const page = screen.pages.findIndex((one) => one.tiles.some((tile) => isRef(tile, entityId)));
  if (page >= 0) return { kind: 'placed', page };
  const { allowed, proposed } = shapeOf(entityId, hass);
  return planAdd(
    gridOf(screen),
    screen.pages.map((one) => one.tiles),
    current,
    allowed,
    fitSize(allowed, size ?? proposed),
  );
}

/** The screen once the device is where `choice` says; the screen itself is left as it was. */
export function applyAdd(
  screen: Screen,
  entityId: string,
  choice: DirectPlan | AddOption | undefined,
): Screen {
  if (
    !choice ||
    whereIs(
      screen.pages.map((one) => one.tiles),
      entityId,
    )
  )
    return screen;
  switch (choice.kind) {
    case 'direct':
    case 'page':
      return appendTile(screen, choice.page, tileFor(entityId, choice.size, choice.spot));
    case 'shrink':
      return appendTile(
        patchTile(screen, choice.page, choice.tile, { size: choice.to }),
        choice.page,
        tileFor(entityId, choice.size, choice.spot),
      );
    case 'new_page': {
      const grown = appendPage(screen);
      return appendTile(
        grown,
        grown.pages.length - 1,
        tileFor(entityId, choice.size, { col: 0, row: 0 }),
      );
    }
  }
}

/** What the window needs to say; the names are the words the screen already found. */
export interface PageFullInput {
  plan: AskPlan;
  /** The device to place. */
  name: string;
  /** What each page is called, and which one is open. */
  pages: string[];
  page: number;
  /** What each tile of the open page is called. */
  tileNames: string[];
  /** Those of energy, which lose no gauge and no state by getting smaller. */
  energy?: boolean[];
  /** How many places a page of the screen holds: the twelve of a square one when not said. */
  places?: number;
}

export class ZelligeEdPageFull extends LitElement {
  static override properties = {
    localize: { attribute: false },
    input: { attribute: false },
    chosen: { state: true },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        position: fixed;
        inset: 0;
        z-index: 10;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        background: rgba(0, 0, 0, 0.4);
      }
      .box {
        display: flex;
        flex-direction: column;
        gap: 12px;
        box-sizing: border-box;
        width: min(480px, 100%);
        max-height: 100%;
        overflow-y: auto;
        padding: 20px;
        border-radius: 16px;
        background: var(--ed-bg);
        color: var(--ed-text);
        box-shadow: 0 12px 40px rgba(0, 0, 0, 0.3);
      }
      h2 {
        margin: 0;
        font-size: 18px;
      }
      p {
        margin: 0;
        line-height: 1.4;
      }
      fieldset {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin: 0;
        padding: 0;
        border: 0;
      }
      label {
        display: flex;
        gap: 10px;
        padding: 10px 12px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-surface);
        cursor: pointer;
      }
      label.on {
        border-color: var(--ed-accent-edge);
        box-shadow: inset 0 0 0 1px var(--ed-accent-edge);
      }
      input {
        flex: none;
        margin: 3px 0 0;
        accent-color: var(--ed-accent-edge);
      }
      input:focus-visible {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      .text {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .title {
        font-weight: 600;
      }
      .detail {
        color: var(--ed-muted);
        font-size: 13px;
        line-height: 1.35;
      }
      .actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
      }
    `,
    windowMotion,
  ];

  declare localize?: Localize;

  declare input?: PageFullInput;

  declare private chosen: number;

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.chosen = 0;
  }

  override firstUpdated() {
    this.renderRoot.querySelector<HTMLElement>('input, .cancel')?.focus();
  }

  protected override render() {
    const { input } = this;
    if (!input) return nothing;
    const page = input.pages[input.page] ?? '';
    const { options } = input.plan;
    const body =
      input.plan.free === 0
        ? this.text('editor_place_full_all', { count: input.places ?? 12, page, name: input.name })
        : this.text('editor_place_full_size', { page, name: input.name });
    return html`<div
      class="box"
      data-motion="window"
      role="dialog"
      aria-modal="true"
      aria-labelledby="title"
      @keydown=${(event: KeyboardEvent) => event.key === 'Escape' && this.cancel()}
    >
      <h2 id="title">${this.text('editor_place_full_title', { page })}</h2>
      ${
        options.length > 0
          ? html`<p>${body}</p>
              <fieldset>
                ${options.map((option, at) => this.renderOption(input, option, at))}
              </fieldset>`
          : html`<p>${this.text('editor_place_none')}</p>`
      }
      <div class="actions">
        <button class="btn cancel" type="button" @click=${() => this.cancel()}>
          ${this.text('editor_place_cancel')}
        </button>
        ${
          options.length > 0
            ? html`<button class="btn primary confirm" type="button" @click=${() => this.confirm()}>
                ${this.text('editor_place_confirm', { name: input.name })}
              </button>`
            : nothing
        }
      </div>
    </div>`;
  }

  private renderOption(input: PageFullInput, option: AddOption, at: number) {
    const [title, detail] = this.wordsOf(input, option);
    return html`<label class=${at === this.chosen ? 'on' : ''}>
      <input
        type="radio"
        name="choice"
        .checked=${at === this.chosen}
        @change=${() => {
          this.chosen = at;
        }}
      />
      <span class="text">
        <span class="title">${title}</span>
        <span class="detail">${detail}</span>
      </span>
    </label>`;
  }

  private sized(size: Size) {
    return this.text(sizeWord(size)).toLowerCase();
  }

  private wordsOf(input: PageFullInput, option: AddOption): [string, string] {
    const { name } = input;
    switch (option.kind) {
      case 'page':
        return [
          this.text('editor_place_page', { page: input.pages[option.page] ?? '' }),
          this.text('editor_place_page_detail', {
            count: option.free,
            name,
            size: this.sized(option.size),
          }),
        ];
      case 'shrink': {
        const tile = input.tileNames[option.tile] ?? '';
        return [
          this.text('editor_place_shrink', { tile }),
          this.text('editor_place_shrink_detail', {
            tile,
            from: this.sized(option.from),
            to: this.sized(option.to),
            lost: this.text(
              input.energy?.[option.tile]
                ? 'editor_place_lost_detail'
                : lostWord(option.from, option.to),
            ),
            name,
          }),
        ];
      }
      case 'new_page':
        return [
          this.text('editor_place_new_page'),
          this.text('editor_place_new_page_detail', { name }),
        ];
    }
  }

  private confirm() {
    const option = this.input?.plan.options[this.chosen];
    if (!option) return;
    withMotion('window-out', () =>
      this.dispatchEvent(
        new CustomEvent('zellige-ed-place-choose', {
          detail: { option },
          bubbles: true,
          composed: true,
        }),
      ),
    );
  }

  private cancel() {
    withMotion('window-out', () =>
      this.dispatchEvent(
        new CustomEvent('zellige-ed-place-cancel', { bubbles: true, composed: true }),
      ),
    );
  }
}

if (!customElements.get('zellige-ed-page-full')) {
  customElements.define('zellige-ed-page-full', ZelligeEdPageFull);
}
