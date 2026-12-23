// The window « New screen » (US1, FR-013; specs/006-home-screens, FR-010, FR-012 and FR-042):
// which rooms, one, several or none; the name they propose, which can be changed; the format;
// then one button that says what the screen will have. It asks for a proposal, or creates an
// empty screen, and writes nothing else. Neither the theme nor the mode is asked: Zellige has
// one theme, and a new screen follows the sun.
import { css, html, LitElement, nothing, unsafeCSS, type TemplateResult } from 'lit';
import { live } from 'lit/directives/live.js';

import type { Hass, Localize } from '@zellige/shared/hass';
import type { Format, Layout } from '@zellige/shared/layout';
import { sayer, type PlainKey } from '@zellige/shared/strings';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';

import { formatChoices, formatStyles } from '../format';
import { iconButtonStyles } from '../look';
import { iconStyles, iconSvg } from '../icon';
import { textLanguage } from '../language';
import { riseMotion, windowMotion } from '../motion';
import { editorStyles } from '../styles';
import { EMPTY, nameTaken, type Empty } from './empty';
import { freeName, nameOfRooms } from './names';
import { roomChoices, type Room } from './rooms';
import { TOUCH_QUERY } from '../phone/layout';

/** What the window asks for when a screen is to be made from rooms. */
export interface Generate {
  areaIds: string[];
  name: string;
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
  ${windowMotion}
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
    ticked: { state: true },
    format: { state: true },
    typed: { state: true },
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
        width: min(560px, calc(100vw - 32px));
        background: var(--ed-surface);
      }
      .sheet {
        display: flex;
        flex-direction: column;
        gap: 20px;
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
      .rooms {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
        gap: 10px;
      }
      /* Each choice is a native checkbox, laid over its face: the keys are the browser's own. */
      .room {
        position: relative;
        display: block;
        min-width: 0;
      }
      .room input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        opacity: 0;
        cursor: pointer;
      }
      .room .face {
        display: flex;
        align-items: center;
        gap: 10px;
        box-sizing: border-box;
        height: 100%;
        padding: 10px 12px;
        border: 2px solid var(--ed-line);
        border-radius: 14px;
        background: var(--ed-bg);
      }
      .mark {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        width: 22px;
        height: 22px;
        border: 2px solid var(--ed-line);
        border-radius: 7px;
      }
      .mark svg {
        width: 14px;
        height: 14px;
        visibility: hidden;
      }
      .room .words {
        min-width: 0;
      }
      .room strong {
        display: block;
        overflow-wrap: anywhere;
        font-size: 15px;
        font-weight: 600;
      }
      .room .count {
        display: block;
        color: var(--ed-muted);
        font-size: 13px;
      }
      .room input:checked + .face {
        border-color: var(--ed-accent-edge);
      }
      .room input:checked + .face .mark {
        border-color: var(--ed-accent);
        background: var(--ed-accent);
        color: var(--ed-on-accent);
      }
      .room input:checked + .face .mark svg {
        visibility: visible;
      }
      .room input:focus-visible + .face {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      @media ${unsafeCSS(TOUCH_QUERY)} {
        .room .face {
          min-height: 56px;
        }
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
        height: 48px;
        padding: 0 14px;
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
    riseMotion,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare catalog?: Catalog | undefined;

  declare layout?: Layout | undefined;

  declare busy?: boolean;

  declare failure?: PlainKey | undefined;

  /** The rooms ticked, in the order they were; until touched, the first that has no screen. */
  declare private ticked: string[] | undefined;

  /** The name written by the person; the one of the rooms until then. */
  declare private typed: string | undefined;

  /** The square is offered: it is the panel made for Zellige. */
  declare private format: Format;

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.format = 'square';
  }

  protected override firstUpdated() {
    const dialog = this.renderRoot.querySelector('dialog');
    if (dialog && !dialog.open) dialog.showModal();
  }

  /** The rooms with something to place: a room with nothing has nothing to propose. */
  private get rooms(): Room[] | undefined {
    if (!this.catalog || !this.layout) return undefined;
    return roomChoices(this.catalog, this.layout).filter((room) => room.devices > 0);
  }

  private selected(rooms: Room[]): Room[] {
    const first = rooms.find((room) => !room.taken);
    const ticked = this.ticked ?? (first ? [first.id] : []);
    return ticked.flatMap((id) => rooms.filter((room) => room.id === id));
  }

  /** The name of the screen as it will be written: the one typed, or the one of the rooms. */
  private nameFor(chosen: Room[]): string {
    if (this.typed !== undefined) return this.typed;
    if (chosen.length === 0) return '';
    const names = chosen.map((room) => room.name);
    const taken = (this.layout?.screens ?? []).map((screen) => screen.name);
    return freeName(nameOfRooms(names, textLanguage(this.hass?.language)), taken);
  }

  protected override render() {
    const rooms = this.rooms;
    const chosen = rooms ? this.selected(rooms) : [];
    const name = this.nameFor(chosen).trim();
    const taken = !!this.layout && name !== '' && nameTaken(this.layout.screens, name);
    return html`<dialog
      data-motion="sheet"
      aria-labelledby="title"
      @cancel=${this.onCancel}
      @click=${this.onBackdrop}
    >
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
        ${this.renderRooms(rooms, chosen)}
        <label class="field">
          <span>${this.text('editor_create_name')}</span>
          <input
            type="text"
            name="name"
            maxlength="100"
            .value=${live(this.nameFor(chosen))}
            @input=${(event: Event) => (this.typed = (event.target as HTMLInputElement).value)}
          />
        </label>
        ${
          taken || this.failure
            ? html`<p class="problem" role="alert">
                ${this.text(this.failure ?? 'editor_error_name_taken')}
              </p>`
            : nothing
        }
        ${this.renderFormats()} ${this.renderFooter(chosen, name, taken)}
      </div>
    </dialog>`;
  }

  private renderRooms(rooms: Room[] | undefined, chosen: Room[]): TemplateResult {
    if (!rooms) return html`<p class="waiting">${this.text('editor_common_loading')}</p>`;
    if (rooms.length === 0) {
      const why = this.catalog?.areas.length
        ? 'editor_create_rooms_empty'
        : 'editor_create_rooms_none';
      return html`<p class="stuck note">${this.text(why)}</p>`;
    }
    return html`<fieldset>
      <legend>${this.text('editor_create_room_question')}</legend>
      <div class="rooms">
        ${rooms.map(
          (room) =>
            html`<label class="room">
              <input
                type="checkbox"
                name="room"
                .value=${room.id}
                .checked=${live(chosen.some((one) => one.id === room.id))}
                @change=${(event: Event) =>
                  this.tick(chosen, room.id, (event.target as HTMLInputElement).checked)}
              />
              <span class="face">
                <span class="mark" aria-hidden="true">${iconSvg('ui-check')}</span>
                <span class="words">
                  <strong>${room.name}</strong>
                  <span class="count">${this.devices(room.devices)}</span>
                </span>
              </span>
            </label>`,
        )}
      </div>
      <p class="note">${this.text('editor_create_no_room_hint')}</p>
    </fieldset>`;
  }

  private tick(chosen: Room[], id: string, on: boolean) {
    const others = chosen.map((room) => room.id).filter((one) => one !== id);
    this.ticked = on ? [...others, id] : others;
  }

  private renderFormats() {
    return html`<fieldset class="format-group">
      <legend>${this.text('editor_create_format_question')}</legend>
      ${formatChoices(this.text, 'format', this.format, (format) => (this.format = format))}
    </fieldset>`;
  }

  // With rooms, the main button asks for a proposal and a link starts empty; without, the button
  // creates the screen.
  private renderFooter(chosen: Room[], name: string, taken: boolean) {
    const empty = chosen.length === 0;
    const ready =
      this.connected && this.catalog !== undefined && name !== '' && !taken && !this.busy;
    return html`<footer>
      <button
        class="btn primary create"
        type="button"
        ?disabled=${!ready}
        @click=${() => (empty ? this.create(name, chosen) : this.generate(name, chosen))}
      >
        ${this.action(chosen)}
      </button>
      ${
        empty
          ? nothing
          : html`<button
              class="other"
              type="button"
              ?disabled=${!ready}
              @click=${() => this.create(name, chosen)}
            >
              ${this.text('editor_create_or_empty')}
            </button>`
      }
    </footer>`;
  }

  // The button says what it does: with how many devices, of how many rooms.
  private action(chosen: Room[]): string {
    if (this.busy) return this.text('editor_empty_creating');
    if (chosen.length === 0) return this.text('editor_empty_create');
    const count = chosen.reduce((sum, room) => sum + room.devices, 0);
    if (chosen.length > 1) {
      return this.text('editor_create_with_rooms', { rooms: chosen.length, count });
    }
    return count === 1
      ? this.text('editor_create_with_one', { count })
      : this.text('editor_create_with_many', { count });
  }

  private get connected() {
    return this.hass?.connected !== false;
  }

  private devices(count: number) {
    return count === 1
      ? this.text('editor_create_devices_one', { count })
      : this.text('editor_create_devices_many', { count });
  }

  private generate(name: string, chosen: Room[]) {
    if (!this.connected) return;
    const detail = { areaIds: chosen.map((room) => room.id), name, format: this.format };
    this.dispatchEvent(new CustomEvent<Generate>(GENERATE, { detail }));
  }

  private create(name: string, chosen: Room[]) {
    if (!name || !this.connected || this.busy) return;
    const detail = { name, areaIds: chosen.map((room) => room.id), format: this.format };
    this.dispatchEvent(new CustomEvent<Empty>(EMPTY, { detail }));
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
