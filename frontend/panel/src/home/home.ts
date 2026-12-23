// « Maison » (specs/006-home-screens, FR-020): the screen Zellige composes from the rooms of
// Home Assistant. It is not arranged by hand: a room is left out, actions are added to its row,
// the weather of its header is chosen, or the whole is duplicated into an ordinary screen. Like
// every page of the editor it writes by gestures, with the saver.
import { css, html, LitElement, nothing } from 'lit';
import { live } from 'lit/directives/live.js';

import { nameOf } from '@zellige/shared/draw/shown';
import type { Hass, Localize } from '@zellige/shared/hass';
import { HOME_SCREEN_ID, type RowAction, type SharedHome } from '@zellige/shared/layout';
import { openWall } from '@zellige/shared/parent';
import { sayer } from '@zellige/shared/strings';
import type { HomeRoom } from '@zellige/shared/websocket/home-subscribe';

import { dashboardGroup, dashboardGroupStyles } from '../dashboards/group';
import '../dashboards/window';
import { iconStyles, iconSvg } from '../icon';
import { iconButtonStyles, pageBarStyles, rowStyles, srStyles } from '../look';
import { panelRows, panelRowsStyles } from '../panels/rows';
import { go } from '../route';
import type { Saver, Target } from '../saving';
import '../screen/row';
import type { EditorState } from '../store/store';
import { editorStyles } from '../styles';
import './duplicate';

const HOME: Target = { kind: 'home' };

export class ZelligeEdHome extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    state: { attribute: false },
    saver: { attribute: false },
    revision: { attribute: false },
    duplicating: { state: true },
    making: { state: true },
  };

  static override styles = [
    editorStyles,
    iconStyles,
    iconButtonStyles,
    srStyles,
    pageBarStyles,
    rowStyles,
    panelRowsStyles,
    dashboardGroupStyles,
    css`
      :host {
        display: block;
      }
      .column {
        max-width: 600px;
        margin: 0 auto;
      }
      fieldset {
        min-width: 0;
        margin: 0;
        padding: 0;
        border: 0;
      }
      fieldset[disabled] {
        opacity: 0.6;
      }
      .intro {
        margin: 0 4px 24px;
        color: var(--ed-muted);
        line-height: 1.5;
      }
      /* The whole row of a room is its switch. */
      .room {
        cursor: pointer;
      }
      .room input {
        width: 22px;
        height: 22px;
        margin: 0;
        accent-color: var(--ed-accent-edge);
      }
      .room .text {
        flex: 1;
        min-width: 0;
      }
      .room .name {
        display: block;
        overflow-wrap: anywhere;
      }
      .room .sub {
        color: var(--ed-muted);
        font-size: 13px;
      }
      .none,
      .waiting {
        color: var(--ed-muted);
      }
      .actions {
        margin-bottom: 24px;
      }
      select {
        min-height: 44px;
        min-width: 0;
        border: 0;
        border-radius: 8px;
        background: transparent;
        color: var(--ed-muted);
        font: inherit;
      }
      .duplicate {
        display: flex;
        width: 100%;
        min-height: 48px;
        margin-bottom: 24px;
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare state?: EditorState;

  declare saver?: Saver;

  /** Moves with each change of what is being written. */
  declare revision?: number;

  declare private duplicating: boolean;

  /** The window that makes a dashboard is open. */
  declare private making: boolean;

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.duplicating = false;
    this.making = false;
  }

  override connectedCallback() {
    super.connectedCallback();
    this.addEventListener('zellige-ed-row-set', this.onRow as EventListener);
    this.addEventListener('zellige-ed-home-duplicate-close', this.onClose);
  }

  override disconnectedCallback() {
    this.removeEventListener('zellige-ed-row-set', this.onRow as EventListener);
    this.removeEventListener('zellige-ed-home-duplicate-close', this.onClose);
    super.disconnectedCallback();
  }

  private get home(): SharedHome | undefined {
    return this.saver?.current<SharedHome>(HOME);
  }

  protected override render() {
    const home = this.home;
    if (!home) return html`<p class="waiting">${this.text('editor_common_loading')}</p>`;
    const rooms = this.state?.home?.rooms;
    const hidden = home.hidden_areas ?? [];
    const shown = (rooms ?? []).filter((room) => !hidden.includes(room.area_id));
    const status = this.saver!.status(HOME).state;
    const open = this.state?.connected !== false && status !== 'conflict' && status !== 'offline';
    return html`<header class="top">
        <button
          class="icon-btn back"
          type="button"
          title=${this.text('editor_common_back')}
          @click=${() => go(this, { view: 'list' })}
        >
          ${iconSvg('ui-back')}<span class="sr">${this.text('editor_common_back')}</span>
        </button>
        <h1>${this.text('wall_home')}</h1>
        <slot name="status"></slot>
        <span class="spacer"></span>
        <button class="btn wall" type="button" @click=${() => openWall(HOME_SCREEN_ID)}>
          ${this.text('editor_screen_view_wall')}
        </button>
      </header>
      <fieldset class="column" ?disabled=${!open}>
        <p class="intro">${this.text('editor_home_intro')}</p>
        ${this.renderRooms(rooms, hidden)}
        <div class="actions">
          <zellige-ed-row
            .hass=${this.hass}
            .localize=${this.localize}
            .catalog=${this.state?.catalog}
            .rooms=${this.state?.rooms}
            .areas=${[]}
            .actions=${home.actions}
            .format=${'adaptive'}
            .compact=${true}
          ></zellige-ed-row>
        </div>
        ${this.renderWeather(home)}
        ${dashboardGroup({
          text: this.text,
          dashboards: this.state?.dashboards,
          screenId: HOME_SCREEN_ID,
          create: () => (this.making = true),
        })}
        <section class="group panels-group">
          <h2>${this.text('editor_settings_panel_title')}</h2>
          <div class="rows">
            ${panelRows({
              hass: this.hass,
              localize: this.localize,
              text: this.text,
              state: this.state?.panels,
              screenId: HOME_SCREEN_ID,
              screenName: this.text('wall_home'),
              connect: () => go(this, { view: 'panels' }),
            })}
          </div>
        </section>
        <button
          class="btn duplicate"
          type="button"
          ?disabled=${shown.length === 0}
          @click=${() => (this.duplicating = true)}
        >
          ${this.text('editor_home_copy')}
        </button>
      </fieldset>
      ${
        this.duplicating
          ? html`<zellige-ed-home-duplicate
              .hass=${this.hass}
              .localize=${this.localize}
              .rooms=${shown}
              .actions=${home.actions}
              .screens=${this.state?.layout?.screens}
            ></zellige-ed-home-duplicate>`
          : nothing
      }
      ${
        this.making
          ? html`<zellige-ed-dashboard-window
              .hass=${this.hass}
              .localize=${this.localize}
              .screenId=${HOME_SCREEN_ID}
              .name=${this.text('wall_home')}
              @zellige-ed-dashboard-close=${() => (this.making = false)}
            ></zellige-ed-dashboard-window>`
          : nothing
      }`;
  }

  private renderRooms(rooms: HomeRoom[] | undefined, hidden: string[]) {
    return html`<section class="group">
      <h2>${this.text('editor_home_rooms_title')}</h2>
      ${
        !rooms
          ? html`<p class="waiting">${this.text('editor_common_loading')}</p>`
          : rooms.length === 0
            ? html`<p class="none">${this.text('editor_home_no_room')}</p>`
            : html`<div class="rows rooms">
                ${rooms.map((room) => this.renderRoom(room, hidden.includes(room.area_id)))}
              </div>`
      }
    </section>`;
  }

  private renderRoom(room: HomeRoom, hidden: boolean) {
    const count = room.devices.length;
    const devices =
      count === 1
        ? this.text('editor_create_devices_one', { count })
        : this.text('editor_create_devices_many', { count });
    return html`<label class="line room">
      <span class="text">
        <span class="name">${room.name}</span>
        <span class="sub">${devices}</span>
        ${hidden ? html`<span class="sub">· ${this.text('editor_home_hidden')}</span>` : nothing}
      </span>
      <input
        type="checkbox"
        aria-label=${this.text('editor_home_show', { name: room.name })}
        .checked=${live(!hidden)}
        @change=${(event: Event) =>
          this.show(room.area_id, (event.target as HTMLInputElement).checked)}
      />
    </label>`;
  }

  // The weather of the header: none chosen, it is the first the house has.
  private renderWeather(home: SharedHome) {
    const weathers = this.state?.rooms?.weather ?? [];
    if (weathers.length === 0 && !home.weather) return nothing;
    const chosen = home.weather ?? '';
    const options = chosen && !weathers.includes(chosen) ? [...weathers, chosen] : weathers;
    return html`<section class="group">
      <h2>${this.text('editor_settings_header_title')}</h2>
      <div class="rows">
        <label class="line">
          <span>${this.text('editor_home_weather')}</span>
          <select
            .value=${live(chosen)}
            @change=${(event: Event) =>
              this.write({ weather: (event.target as HTMLSelectElement).value || null })}
          >
            <option value="" ?selected=${chosen === ''}>
              ${this.text('editor_home_weather_first')}
            </option>
            ${options.map((id) => {
              const state = this.hass?.states?.[id];
              return html`<option value=${id} ?selected=${id === chosen}>
                ${state ? nameOf(this.hass!, state) : id}
              </option>`;
            })}
          </select>
        </label>
      </div>
    </section>`;
  }

  private show(area: string, show: boolean) {
    const hidden = (this.home?.hidden_areas ?? []).filter((one) => one !== area);
    this.write({ hidden_areas: show ? hidden : [...hidden, area] });
  }

  private write(change: Partial<SharedHome>) {
    this.saver?.edit<SharedHome>(HOME, (home) => ({ ...home, ...change }));
  }

  private readonly onRow = (event: CustomEvent<{ actions: RowAction[] }>) => {
    this.write({ actions: event.detail.actions });
  };

  private readonly onClose = () => {
    this.duplicating = false;
  };
}

if (!customElements.get('zellige-ed-home')) {
  customElements.define('zellige-ed-home', ZelligeEdHome);
}
