// The window « New screen » (US1, FR-013; mockup ED-2): where to start from, which room, which
// format, which mode, and what will be placed. It asks for a proposal and creates nothing. The
// theme is not asked: Zellige has one.
import { css, html, LitElement, nothing, unsafeCSS, type TemplateResult } from 'lit';

import type { Hass, Localize } from '@zellige/shared/hass';
import type { Format, Layout, Mode } from '@zellige/shared/layout';
import { sayer, type PlainKey } from '@zellige/shared/strings';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

import { formatChoices, formatStyles } from '../format';
import { textLanguage } from '../language';
import { editorStyles } from '../styles';
import { EMPTY, nameTaken, type Empty } from './empty';
import { placedIn, placedWords, roomChoices, type Room } from './rooms';
import { TOUCH_QUERY } from '../phone/layout';

/** What the window asks for when « Generate the screen » is touched. */
export interface Generate {
  areaId: string;
  mode: Mode;
  format: Format;
}

export const GENERATE = 'zellige-ed-new-generate';
export const CANCEL = 'zellige-ed-new-cancel';

const MODES: Array<[Mode, PlainKey]> = [
  ['light', 'editor_create_mode_light'],
  ['dark', 'editor_create_mode_dark'],
  ['auto', 'editor_create_mode_auto'],
];

/** The look of a modal window: shared with the confirmation of `create.ts`. */
export const windowStyles = css`
  dialog {
    box-sizing: border-box;
    width: min(640px, calc(100vw - 32px));
    max-height: calc(100vh - 32px);
    padding: 0;
    border: 0;
    border-radius: 20px;
    background: var(--ed-bg);
    color: var(--ed-text);
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.3);
  }
  dialog::backdrop {
    background: rgba(0, 0, 0, 0.45);
  }
  .sheet {
    box-sizing: border-box;
    max-height: calc(100vh - 32px);
    padding: 24px;
    overflow: auto;
  }
  h2 {
    margin: 0;
    font-size: 24px;
    font-weight: 700;
  }
`;

export class ZelligeEdNewScreen extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    catalog: { attribute: false },
    layout: { attribute: false },
    /** The screen is being written, or was refused for this reason (the empty screen). */
    busy: { attribute: false },
    failure: { attribute: false },
    start: { state: true },
    area: { state: true },
    mode: { state: true },
    format: { state: true },
    called: { state: true },
    where: { state: true },
  };

  static override styles = [
    editorStyles,
    windowStyles,
    formatStyles,
    css`
      :host {
        display: contents;
      }
      header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 16px;
      }
      .close {
        display: grid;
        width: 44px;
        height: 44px;
        place-items: center;
        border: 0;
        border-radius: 50%;
        background: none;
        cursor: pointer;
      }
      fieldset {
        min-width: 0;
        margin: 0 0 16px;
        padding: 0;
        border: 0;
      }
      legend {
        margin-bottom: 8px;
        padding: 0;
        color: var(--ed-muted);
        font-size: 14px;
        font-weight: 600;
      }
      .options {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      /* Each choice is a native radio, laid over its face: the keys and the groups are the
         browser's own. */
      label {
        position: relative;
        display: block;
      }
      input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        opacity: 0;
        cursor: pointer;
      }
      input:disabled {
        cursor: not-allowed;
      }
      .face {
        display: block;
        box-sizing: border-box;
        border: 2px solid var(--ed-line);
        background: var(--ed-surface);
      }
      input:checked + .face {
        border-color: var(--ed-accent-edge);
        background: var(--ed-accent);
        color: var(--ed-on-accent);
      }
      input:focus-visible + .face {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      input:disabled + .face {
        opacity: 0.6;
      }
      .starts {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 8px;
      }
      .start .face {
        height: 100%;
        padding: 12px 16px;
        border-radius: 14px;
      }
      .start strong {
        display: block;
        margin-bottom: 4px;
      }
      .start span.hint {
        font-size: 14px;
        line-height: 1.4;
      }
      .room .face {
        display: flex;
        gap: 8px;
        align-items: baseline;
        padding: 6px 14px;
        border-radius: 999px;
      }
      .room .count {
        font-size: 13px;
        opacity: 0.8;
      }
      @media ${unsafeCSS(TOUCH_QUERY)} {
        .room .face,
        .mode .face {
          display: flex;
          align-items: center;
          min-height: 44px;
        }
      }
      .field {
        display: block;
        margin: 0 0 16px;
      }
      .field span {
        display: block;
        margin-bottom: 8px;
        color: var(--ed-muted);
        font-size: 14px;
        font-weight: 600;
      }
      .field input {
        position: static;
        box-sizing: border-box;
        height: 44px;
        padding: 0 12px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-surface);
        color: inherit;
        font: inherit;
        cursor: text;
        opacity: 1;
      }
      .problem {
        margin: -8px 0 16px;
        color: var(--ed-danger);
        font-size: 14px;
      }
      .note {
        margin: 8px 0 0;
        color: var(--ed-muted);
        font-size: 14px;
      }
      .modes .options {
        display: inline-flex;
        gap: 0;
      }
      .mode .face {
        padding: 6px 16px;
        font-weight: 600;
      }
      .mode:first-child .face {
        border-radius: 999px 0 0 999px;
      }
      .mode:last-child .face {
        border-radius: 0 999px 999px 0;
      }
      .modes {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 12px;
      }
      .modes legend {
        float: left;
        margin: 0 12px 0 0;
      }
      .mode-hint {
        margin: 0;
        color: var(--ed-muted);
        font-size: 14px;
      }
      /* On a narrow or short page the sheet scrolls: the buttons stay in reach. */
      footer {
        position: sticky;
        bottom: -24px;
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        gap: 12px 16px;
        margin: 8px 0 -24px;
        padding: 16px 0 24px;
        border-top: 1px solid var(--ed-line);
        background: var(--ed-bg);
      }
      .says {
        flex: 1 1 260px;
      }
      .says p {
        margin: 0;
        color: var(--ed-muted);
        font-size: 14px;
        line-height: 1.5;
      }
      .buttons {
        display: flex;
        gap: 8px;
        margin-left: auto;
      }
      .btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .waiting {
        color: var(--ed-muted);
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare catalog?: Catalog | undefined;

  declare layout?: Layout | undefined;

  declare busy?: boolean;

  declare failure?: PlainKey | undefined;

  /** Where the screen starts from; « from a room » unless it cannot, until a start is touched. */
  declare private start: 'room' | 'empty' | undefined;

  /** The name of the empty screen, and the room it is given (none: ''). */
  declare private called: string;

  declare private where: string;

  /** The room touched by the person; the first one with a device stands in until then. */
  declare private area: string | undefined;

  declare private mode: Mode;

  /** The square is offered: it is the panel made for Zellige. */
  declare private format: Format;

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.mode = 'auto';
    this.format = 'square';
    this.called = '';
    this.where = '';
  }

  protected override firstUpdated() {
    const dialog = this.renderRoot.querySelector('dialog');
    if (dialog && !dialog.open) dialog.showModal();
  }

  protected override render() {
    const choices = this.catalog && this.layout && roomChoices(this.catalog, this.layout);
    const free = choices?.free ?? [];
    const room = free.find((one) => one.id === this.area) ?? free.find((one) => one.devices > 0);
    const start = this.start ?? (choices && free.length === 0 ? 'empty' : 'room');
    return html`<dialog aria-labelledby="title" @cancel=${this.onCancel} @click=${this.onBackdrop}>
      <div class="sheet">
        <header>
          <h2 id="title">${this.text('editor_create_title')}</h2>
          <button
            class="close"
            type="button"
            aria-label=${this.text('wall_close')}
            @click=${this.close}
          >
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
            >
              <path stroke-width="2" stroke-linecap="round" d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>
        ${this.renderStarts(choices, start)}
        ${start === 'empty' ? this.renderEmpty() : this.renderRooms(choices, room)}
        ${this.renderFormats()} ${this.renderModes()} ${this.renderFooter(room, start)}
      </div>
    </dialog>`;
  }

  private renderStarts(
    choices: { free: Room[]; taken: Room[] } | undefined,
    start: 'room' | 'empty',
  ) {
    const stuck = choices !== undefined && choices.free.length === 0;
    const roomHint = stuck
      ? this.text(
          choices.taken.length === 0 ? 'editor_create_rooms_none' : 'editor_create_rooms_all_taken',
        )
      : this.text('editor_create_from_room_hint');
    return html`<fieldset class="start-group">
      <legend>${this.text('editor_create_start_label')}</legend>
      <div class="starts">
        ${this.renderStart('room', 'editor_create_from_room_title', roomHint, stuck, start)}
        ${this.renderStart(
          'empty',
          'editor_create_empty_title',
          this.text('editor_empty_hint'),
          false,
          start,
        )}
      </div>
    </fieldset>`;
  }

  private renderStart(
    value: 'room' | 'empty',
    title: PlainKey,
    hint: string,
    disabled: boolean,
    start: string,
  ) {
    return html`<label class="start">
      <input
        type="radio"
        name="start"
        .value=${value}
        ?disabled=${disabled}
        .checked=${value === start}
        @change=${() => (this.start = value)}
      />
      <span class="face">
        <strong>${this.text(title)}</strong>
        <span class="hint">${hint}</span>
      </span>
    </label>`;
  }

  private renderRooms(
    choices: { free: Room[]; taken: Room[] } | undefined,
    chosen: Room | undefined,
  ): TemplateResult | typeof nothing {
    if (!choices) return html`<p class="waiting">${this.text('editor_common_loading')}</p>`;
    if (choices.free.length === 0) return nothing;
    return html`<fieldset>
      <legend>${this.text('editor_create_room_label')}</legend>
      <div class="options">
        ${choices.free.map(
          (room) =>
            html`<label class="room">
              <input
                type="radio"
                name="room"
                .value=${room.id}
                .checked=${room.id === chosen?.id}
                @change=${() => (this.area = room.id)}
              />
              <span class="face">
                <strong>${room.name}</strong>
                <span class="count">${this.devices(room.devices)}</span>
              </span>
            </label>`,
        )}
      </div>
      ${choices.taken.length ? html`<p class="taken note">${this.taken(choices.taken)}</p>` : nothing}
    </fieldset>`;
  }

  // The empty screen: a name, and a room if there is one to give it (FR-014).
  private renderEmpty() {
    const taken = this.layout !== undefined && nameTaken(this.layout.screens, this.called);
    const rooms = this.catalog && [
      { id: '', name: this.text('editor_empty_no_room') },
      ...this.catalog.areas,
    ];
    return html`<label class="field">
        <span>${this.text('editor_empty_name')}</span>
        <input
          type="text"
          name="name"
          maxlength="100"
          .value=${this.called}
          @input=${(event: Event) => (this.called = (event.target as HTMLInputElement).value)}
        />
      </label>
      ${
        taken || this.failure
          ? html`<p class="problem" role="alert">
              ${this.text(this.failure ?? 'editor_error_name_taken')}
            </p>`
          : nothing
      }
      ${
        rooms
          ? html`<fieldset>
              <legend>${this.text('editor_empty_area')}</legend>
              <div class="options">
                ${rooms.map(
                  (room) =>
                    html`<label class="room">
                      <input
                        type="radio"
                        name="area"
                        .value=${room.id}
                        .checked=${room.id === this.where}
                        @change=${() => (this.where = room.id)}
                      />
                      <span class="face"><strong>${room.name}</strong></span>
                    </label>`,
                )}
              </div>
            </fieldset>`
          : html`<p class="waiting">${this.text('editor_common_loading')}</p>`
      }`;
  }

  private renderFormats() {
    return html`<fieldset class="format-group">
      <legend>${this.text('editor_format_label')}</legend>
      ${formatChoices(this.text, 'format', this.format, (format) => (this.format = format))}
    </fieldset>`;
  }

  private renderModes() {
    return html`<fieldset class="modes">
      <legend>${this.text('editor_create_mode_label')}</legend>
      <div class="options">
        ${MODES.map(
          ([mode, label]) =>
            html`<label class="mode">
              <input
                type="radio"
                name="mode"
                .value=${mode}
                .checked=${mode === this.mode}
                @change=${() => (this.mode = mode)}
              />
              <span class="face">${this.text(label)}</span>
            </label>`,
        )}
      </div>
      ${
        this.mode === 'auto'
          ? html`<p class="mode-hint">${this.text('editor_create_mode_auto_hint')}</p>`
          : nothing
      }
    </fieldset>`;
  }

  private renderFooter(room: Room | undefined, start: 'room' | 'empty') {
    const empty = start === 'empty';
    const name = this.called.trim();
    const ready = empty
      ? name !== '' &&
        this.connected &&
        this.catalog !== undefined &&
        !this.busy &&
        !(this.layout && nameTaken(this.layout.screens, name))
      : room !== undefined && room.devices > 0 && this.connected;
    return html`<footer>
      <div class="says">
        ${
          empty
            ? html`<p>
                ${this.text(this.where ? 'editor_empty_room_hint' : 'editor_empty_no_room_hint')}
              </p>`
            : room && this.catalog
              ? this.renderPlaced(room, this.catalog)
              : nothing
        }
      </div>
      <div class="buttons">
        <button class="btn" type="button" @click=${this.close}>
          ${this.text('editor_create_cancel')}
        </button>
        <button
          class="btn primary"
          type="button"
          ?disabled=${!ready}
          @click=${() => (empty ? this.create(name) : this.generate(room))}
        >
          ${this.text(
            empty
              ? this.busy
                ? 'editor_empty_creating'
                : 'editor_empty_create'
              : 'editor_create_generate',
          )}
        </button>
      </div>
    </footer>`;
  }

  private renderPlaced(room: Room, catalog: Catalog) {
    if (room.devices === 0)
      return html`<p class="placed">${this.text('editor_create_room_empty')}</p>`;
    const what = placedWords(this.text, placedIn(catalog, room.id)).join(', ');
    return html`<p class="placed">${this.text('editor_create_placed', { what })}</p>
      <p class="then">${this.text('editor_create_then')}</p>`;
  }

  private get connected() {
    return this.hass?.connected !== false;
  }

  private devices(count: number) {
    if (count === 0) return this.text('editor_create_devices_none');
    return count === 1
      ? this.text('editor_create_devices_one', { count })
      : this.text('editor_create_devices_many', { count });
  }

  private taken(rooms: Room[]) {
    const names = rooms.map((room) => room.name);
    const language = textLanguage(this.hass?.language);
    const written = new Intl.ListFormat(language, { type: 'conjunction' }).format(names);
    return rooms.length === 1
      ? this.text('editor_create_taken_one', { names: written })
      : this.text('editor_create_taken_many', { names: written });
  }

  private generate(room: Room | undefined) {
    if (!room || room.devices === 0 || !this.connected) return;
    const { mode, format } = this;
    this.dispatchEvent(
      new CustomEvent<Generate>(GENERATE, { detail: { areaId: room.id, mode, format } }),
    );
  }

  private create(name: string) {
    if (!name || !this.connected || this.busy) return;
    this.dispatchEvent(
      new CustomEvent<Empty>(EMPTY, {
        detail: { name, areaId: this.where || null, mode: this.mode, format: this.format },
      }),
    );
  }

  private readonly close = () => {
    this.dispatchEvent(new CustomEvent(CANCEL));
  };

  // The browser would close the window and leave the page as it was: the page decides.
  private readonly onCancel = (event: Event) => {
    event.preventDefault();
    this.close();
  };

  // A touch on the backdrop: the window itself is the target, never what is inside it.
  private readonly onBackdrop = (event: MouseEvent) => {
    if (event.target === event.currentTarget) this.close();
  };
}

if (!customElements.get('zellige-ed-new-screen')) {
  customElements.define('zellige-ed-new-screen', ZelligeEdNewScreen);
}
