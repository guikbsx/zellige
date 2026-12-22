// The window « New screen » (US1, FR-013; specs/005-simplified-screens, FR-024): which room and
// which format, then one button that says how many devices the screen will have; or a name, for
// a screen that starts empty. It asks for a proposal and creates nothing. Neither the theme nor
// the mode is asked: Zellige has one theme, and a new screen follows the sun.
import { css, html, LitElement, nothing, unsafeCSS, type TemplateResult } from 'lit';

import type { Hass, Localize } from '@zellige/shared/hass';
import type { Format, Layout } from '@zellige/shared/layout';
import { sayer, type PlainKey } from '@zellige/shared/strings';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

import { formatChoices, formatStyles } from '../format';
import { textLanguage } from '../language';
import { iconButtonStyles } from '../look';
import { iconStyles, iconSvg } from '../icon';
import { editorStyles } from '../styles';
import { EMPTY, nameTaken, type Empty } from './empty';
import { roomChoices, type Room } from './rooms';
import { TOUCH_QUERY } from '../phone/layout';

/** What the window asks for when a screen is to be made from a room. */
export interface Generate {
  areaId: string;
  format: Format;
}

export const GENERATE = 'zellige-ed-new-generate';
export const CANCEL = 'zellige-ed-new-cancel';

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
    format: { state: true },
    called: { state: true },
    where: { state: true },
  };

  static override styles = [
    editorStyles,
    windowStyles,
    iconStyles,
    iconButtonStyles,
    formatStyles,
    css`
      :host {
        display: contents;
      }
      dialog {
        width: min(540px, calc(100vw - 32px));
        background: var(--ed-surface);
      }
      .sheet {
        display: flex;
        flex-direction: column;
        gap: 22px;
        padding: 28px;
      }
      header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      .close {
        margin-right: -10px;
      }
      fieldset {
        min-width: 0;
        margin: 0;
        padding: 0;
        border: 0;
      }
      legend {
        margin-bottom: 10px;
        padding: 0;
        font-size: 15px;
        font-weight: 600;
      }
      .options {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .rooms {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }
      /* Each choice is a native radio, laid over its face: the keys and the groups are the
         browser's own. */
      .room,
      .where {
        position: relative;
        display: block;
        min-width: 0;
      }
      .room input,
      .where input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        opacity: 0;
        cursor: pointer;
      }
      .room .face,
      .where .face {
        box-sizing: border-box;
        height: 100%;
        border: 1px solid var(--ed-line);
        border-radius: 14px;
      }
      .room .face {
        display: block;
        padding: 14px 16px;
        background: var(--ed-bg);
      }
      .room strong {
        display: block;
        overflow-wrap: anywhere;
        font-size: 16px;
        font-weight: 600;
      }
      .room .count {
        display: block;
        color: var(--ed-muted);
        font-size: 13px;
      }
      .where .face {
        display: flex;
        align-items: center;
        min-height: 36px;
        padding: 0 14px;
        border-radius: 999px;
      }
      @media ${unsafeCSS(TOUCH_QUERY)} {
        .where .face {
          min-height: 44px;
        }
      }
      .room input:checked + .face,
      .where input:checked + .face {
        border: 2px solid var(--ed-accent-edge);
      }
      .room input:focus-visible + .face,
      .where input:focus-visible + .face {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 10px;
        font-size: 15px;
        font-weight: 600;
      }
      .field input {
        box-sizing: border-box;
        height: 44px;
        padding: 0 12px;
        border: 1px solid var(--ed-line);
        border-radius: 12px;
        background: var(--ed-bg);
        color: inherit;
        font: inherit;
        font-weight: 400;
      }
      .note {
        margin: 8px 0 0;
        color: var(--ed-muted);
        font-size: 13px;
      }
      .problem {
        margin: -12px 0 0;
        color: var(--ed-danger);
        font-size: 14px;
      }
      /* On a narrow or short page the sheet scrolls: the button stays in reach. */
      footer {
        position: sticky;
        bottom: -28px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-bottom: -28px;
        padding: 8px 0 20px;
        background: var(--ed-surface);
      }
      .create {
        min-height: 52px;
        border-radius: 14px;
        font-size: 16px;
      }
      .other {
        min-height: 44px;
        border: 0;
        background: none;
        color: var(--ed-muted);
        font-size: 14px;
        cursor: pointer;
      }
      .btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .waiting {
        color: var(--ed-muted);
      }
      @media (max-width: 480px) {
        .sheet {
          gap: 18px;
          padding: 20px;
        }
        footer {
          bottom: -20px;
          margin-bottom: -20px;
          padding-bottom: 12px;
        }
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

  /** The square is offered: it is the panel made for Zellige. */
  declare private format: Format;

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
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
    // With no room that has a device, the first one is chosen all the same: it says why the
    // button is greyed.
    const room =
      free.find((one) => one.id === this.area) ?? free.find((one) => one.devices > 0) ?? free[0];
    // With no room to start from, the empty screen is all there is.
    const none = choices !== undefined && free.length === 0;
    const start = none ? 'empty' : (this.start ?? 'room');
    return html`<dialog aria-labelledby="title" @cancel=${this.onCancel} @click=${this.onBackdrop}>
      <div class="sheet">
        <header>
          <h2 id="title">${this.text('editor_create_title')}</h2>
          <button
            class="icon-btn close"
            type="button"
            aria-label=${this.text('wall_close')}
            @click=${this.close}
          >
            ${iconSvg('ui-close')}
          </button>
        </header>
        ${start === 'empty' ? this.renderEmpty(choices) : this.renderRooms(choices, room)}
        ${this.renderFormats()} ${this.renderFooter(room, start, none)}
      </div>
    </dialog>`;
  }

  private renderRooms(
    choices: { free: Room[]; taken: Room[] } | undefined,
    chosen: Room | undefined,
  ): TemplateResult {
    if (!choices) return html`<p class="waiting">${this.text('editor_common_loading')}</p>`;
    return html`<fieldset>
      <legend>${this.text('editor_create_room_question')}</legend>
      <div class="rooms">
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

  // The empty screen: a name, and a room if there is one to give it (FR-014). Why there is no
  // room to start from is said first, when that is how one got here.
  private renderEmpty(choices: { free: Room[]; taken: Room[] } | undefined) {
    const taken = this.layout !== undefined && nameTaken(this.layout.screens, this.called);
    const rooms = this.catalog && [
      { id: '', name: this.text('editor_empty_no_room') },
      ...this.catalog.areas,
    ];
    return html`${
        choices && choices.free.length === 0
          ? html`<p class="stuck note">
              ${this.text(
                choices.taken.length === 0
                  ? 'editor_create_rooms_none'
                  : 'editor_create_rooms_all_taken',
              )}
            </p>`
          : nothing
      }
      <label class="field">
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
                    html`<label class="where">
                      <input
                        type="radio"
                        name="area"
                        .value=${room.id}
                        .checked=${room.id === this.where}
                        @change=${() => (this.where = room.id)}
                      />
                      <span class="face">${room.name}</span>
                    </label>`,
                )}
              </div>
            </fieldset>`
          : html`<p class="waiting">${this.text('editor_common_loading')}</p>`
      }`;
  }

  private renderFormats() {
    return html`<fieldset class="format-group">
      <legend>${this.text('editor_create_format_question')}</legend>
      ${formatChoices(this.text, 'format', this.format, (format) => (this.format = format))}
    </fieldset>`;
  }

  private renderFooter(room: Room | undefined, start: 'room' | 'empty', none: boolean) {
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
      ${
        !empty && room && room.devices === 0
          ? html`<p class="placed note">${this.text('editor_create_room_empty')}</p>`
          : nothing
      }
      <button
        class="btn primary create"
        type="button"
        ?disabled=${!ready}
        @click=${() => (empty ? this.create(name) : this.generate(room))}
      >
        ${this.action(empty ? undefined : room)}
      </button>
      ${
        none
          ? nothing
          : html`<button
              class="other"
              type="button"
              @click=${() => (this.start = empty ? 'room' : 'empty')}
            >
              ${this.text(empty ? 'editor_create_or_room' : 'editor_create_or_empty')}
            </button>`
      }
    </footer>`;
  }

  // The button says what it does: with how many devices, when they come from a room.
  private action(room: Room | undefined): string {
    if (!room || room.devices === 0) {
      return this.text(this.busy ? 'editor_empty_creating' : 'editor_empty_create');
    }
    const count = room.devices;
    return count === 1
      ? this.text('editor_create_with_one', { count })
      : this.text('editor_create_with_many', { count });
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
    const { format } = this;
    this.dispatchEvent(
      new CustomEvent<Generate>(GENERATE, { detail: { areaId: room.id, format } }),
    );
  }

  private create(name: string) {
    if (!name || !this.connected || this.busy) return;
    this.dispatchEvent(
      new CustomEvent<Empty>(EMPTY, {
        detail: { name, areaId: this.where || null, format: this.format },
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
