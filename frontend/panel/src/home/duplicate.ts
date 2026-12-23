// « Duplicate into a screen » of « Maison » (specs/006-home-screens, FR-020): a name, a format,
// and an ordinary screen with the rooms shown, their recommended devices and the actions, which
// can then be arranged. What the five pages of a screen cannot hold is said before.
import { css, html, LitElement, nothing } from 'lit';

import { nameOf } from '@zellige/shared/draw/shown';
import type { Hass, Localize } from '@zellige/shared/hass';
import { pagesFor } from '@zellige/shared/home';
import type { Format, NewScreen, RowAction, Screen } from '@zellige/shared/layout';
import { sayer, type PlainKey } from '@zellige/shared/strings';
import type { HomeRoom } from '@zellige/shared/websocket/home-subscribe';
import { createScreen } from '@zellige/shared/websocket/screens-create';

import { freeName } from '../create/names';
import { windowStyles } from '../create/new-screen';
import { errorKey } from '../errors';
import { formatChoices, formatStyles } from '../format';
import { go } from '../route';
import { MAX_NAME } from '../settings/duplicate';
import { editorStyles } from '../styles';
import { withMotion } from '../motion';

export const CLOSE = 'zellige-ed-home-duplicate-close';

/** The rooms a screen holds at most (the server's rule). */
const MAX_ROOMS = 20;

/** The screen « Maison » would make, and the devices its five pages cannot hold. */
export function copyOfHome(
  rooms: HomeRoom[],
  actions: RowAction[] | null,
  name: string,
  format: Format,
): { screen: NewScreen; left: string[] } {
  const { pages, left } = pagesFor(rooms, format);
  const alone = rooms.length === 1 ? rooms[0]! : undefined;
  return {
    screen: {
      name,
      // Too many rooms for a screen: it is then one of the whole house.
      area_ids: rooms.length > MAX_ROOMS ? [] : rooms.map((room) => room.area_id),
      mode: 'auto',
      sleep_after: 60,
      remind_lights: true,
      header: { temperature: alone?.temperature ?? null, humidity: null, third: null },
      actions: actions === null ? null : structuredClone(actions),
      pages,
      // A square screen says none, as every screen made before the formats.
      ...(format === 'square' ? {} : { format }),
    },
    left,
  };
}

export class ZelligeEdHomeDuplicate extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    /** The rooms « Maison » shows. */
    rooms: { attribute: false },
    actions: { attribute: false },
    screens: { attribute: false },
    typed: { state: true },
    format: { state: true },
    busy: { state: true },
    failure: { state: true },
  };

  static override styles = [
    editorStyles,
    windowStyles,
    formatStyles,
    css`
      :host {
        display: contents;
      }
      .sheet {
        display: flex;
        flex-direction: column;
        gap: 18px;
      }
      p {
        margin: 0;
        color: var(--ed-muted);
        font-size: 14px;
        line-height: 1.5;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 8px;
        font-size: 15px;
        font-weight: 600;
      }
      .field input {
        box-sizing: border-box;
        min-height: 44px;
        padding: 0 12px;
        border: 1px solid var(--ed-line);
        border-radius: 12px;
        background: var(--ed-surface);
        color: inherit;
        font: inherit;
        font-weight: 400;
      }
      .left,
      .failure {
        color: var(--ed-notice-text);
      }
      .row {
        display: flex;
        gap: 8px;
        justify-content: flex-end;
      }
      .btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare rooms?: HomeRoom[];

  declare actions?: RowAction[] | null | undefined;

  declare screens?: Screen[];

  /** The name written by the person; the proposed one until then. */
  declare private typed: string | undefined;

  declare private format: Format;

  declare private busy: boolean;

  declare private failure: PlainKey | undefined;

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.format = 'square';
    this.busy = false;
  }

  protected override firstUpdated() {
    const dialog = this.renderRoot.querySelector('dialog');
    if (dialog && !dialog.open) dialog.showModal();
  }

  private get called(): string {
    const taken = (this.screens ?? []).map((screen) => screen.name);
    return this.typed ?? freeName(this.text('editor_home_copy_name'), taken);
  }

  protected override render() {
    const name = this.called.trim();
    const taken = (this.screens ?? []).some(
      (screen) => screen.name.trim().toLowerCase() === name.toLowerCase(),
    );
    const { left } = copyOfHome(this.rooms ?? [], this.actions ?? null, name, this.format);
    return html`<dialog data-motion="window" aria-labelledby="title" @cancel=${this.onCancel}>
      <div class="sheet">
        <h2 id="title">${this.text('editor_home_copy_title')}</h2>
        <p>${this.text('editor_home_copy_hint')}</p>
        <label class="field">
          <span>${this.text('editor_empty_name')}</span>
          <input
            type="text"
            name="name"
            maxlength=${MAX_NAME}
            .value=${this.called}
            @input=${(event: Event) => (this.typed = (event.target as HTMLInputElement).value)}
          />
        </label>
        ${formatChoices(this.text, 'copy-format', this.format, (format) => (this.format = format))}
        ${left.length > 0 ? this.renderLeft(left) : nothing}
        ${
          taken || this.failure
            ? html`<p class="failure" role="alert">
                ${this.text(this.failure ?? 'editor_error_name_taken')}
              </p>`
            : nothing
        }
        <div class="row">
          <button class="btn cancel" type="button" ?disabled=${this.busy} @click=${this.close}>
            ${this.text('editor_create_cancel')}
          </button>
          <button
            class="btn primary create"
            type="button"
            ?disabled=${this.busy || taken || name === '' || this.hass?.connected === false}
            @click=${() => this.create(name)}
          >
            ${this.text(this.busy ? 'editor_empty_creating' : 'editor_empty_create')}
          </button>
        </div>
      </div>
    </dialog>`;
  }

  private renderLeft(left: string[]) {
    const names = left.map((id) => {
      const state = this.hass?.states?.[id];
      return state ? nameOf(this.hass!, state) : id;
    });
    const values = { count: left.length, names: names.join(', ') };
    return html`<p class="left">
      ${
        left.length === 1
          ? this.text('editor_create_unplaced_one', values)
          : this.text('editor_create_unplaced_many', values)
      }
    </p>`;
  }

  private create(name: string) {
    const { hass } = this;
    if (!hass || this.busy) return;
    this.busy = true;
    this.failure = undefined;
    const { screen } = copyOfHome(this.rooms ?? [], this.actions ?? null, name, this.format);
    createScreen(hass, screen).then(
      ({ id }) => go(this, { view: 'screen', id }),
      (error: { code?: string }) => {
        this.busy = false;
        this.failure = errorKey(error?.code);
      },
    );
  }

  private readonly close = () => {
    withMotion('window-out', () => this.dispatchEvent(new CustomEvent(CLOSE)));
  };

  // The browser would close the window and leave the page as it was: the page decides.
  private readonly onCancel = (event: Event) => {
    event.preventDefault();
    if (!this.busy) this.close();
  };
}

if (!customElements.get('zellige-ed-home-duplicate')) {
  customElements.define('zellige-ed-home-duplicate', ZelligeEdHomeDuplicate);
}
