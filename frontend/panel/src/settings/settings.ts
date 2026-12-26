// The settings of a screen (story 5, FR-040 to FR-042, FR-047; mockup ED-5;
// specs/005-simplified-screens, FR-023), as rows in groups: its name and rooms (specs/006); its format, colour
// (specs/004-screen-formats) and mode; and folded until asked for, the measures of its header,
// its sleep, the panels that show it and its device in Home Assistant (FR-053), with what touches
// the whole screen: regenerate from the room, duplicate, and delete at the foot. Like every page
// of the editor it writes by gestures, with the saver, and has no button that saves. The theme is
// not asked: Zellige has one.
import { css, html, LitElement, nothing, unsafeCSS } from 'lit';
import { live } from 'lit/directives/live.js';

import { formatOf } from '@zellige/shared/formats';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Format, Mode, Screen, Tile } from '@zellige/shared/layout';
import { roomsOf } from '@zellige/shared/layout';
import { fold } from '@zellige/shared/search';
import { sayer, type PlainKey } from '@zellige/shared/strings';
import { DEFAULT_COLOR } from '@zellige/shared/theme';
import type { Catalog } from '@zellige/shared/websocket/catalog-subscribe';
import { removeDashboards } from '@zellige/shared/dashboards';
import { createScreen } from '@zellige/shared/websocket/screens-create';
import { deleteScreen } from '@zellige/shared/websocket/screens-delete';

import { dashboardQuestion } from '../dashboards/delete';
import { dashboardGroup, dashboardGroupStyles } from '../dashboards/group';
import { dashboardsChanged } from '../dashboards/window';
import { formatChoices, formatStyles } from '../format';
import { iconStyles, iconSvg } from '../icon';
import { textLanguage } from '../language';
import {
  backButton,
  backStyles,
  iconButtonStyles,
  pageBarStyles,
  rowStyles,
  srStyles,
} from '../look';
import { panelRows, panelRowsStyles } from '../panels/rows';
import { go, goBack } from '../route';
import type { Saver, Target } from '../saving';
import { errorKey } from '../errors';
import type { EditorState } from '../store/store';
import { editorStyles } from '../styles';
import './ask';
import { ColorChoice, colorStyles } from './color-choice';
import { convertScreen } from './convert';
import { deletionLines } from './delete';
import { devicePath, INTEGRATION_PATH } from './device';
import { asNew, copyName, MAX_NAME } from './duplicate';
import { TOUCH_QUERY } from '../phone/layout';
import { labelOf } from '../screen/devices';
import './regenerate';

const MODES: Array<[Mode, PlainKey]> = [
  ['light', 'editor_create_mode_light'],
  ['dark', 'editor_create_mode_dark'],
  ['auto', 'editor_create_mode_auto'],
];

/** The delays of the mockup; any other delay is « Custom » and stays as it is. */
const SLEEPS: Array<[string, PlainKey]> = [
  ['30', 'editor_settings_sleep_30'],
  ['60', 'editor_settings_sleep_60'],
  ['300', 'editor_settings_sleep_300'],
  ['never', 'editor_settings_sleep_never'],
];

type Slot = keyof Screen['header'];

const MEASURES: Array<[Slot, PlainKey]> = [
  ['temperature', 'editor_settings_header_temperature'],
  ['humidity', 'editor_settings_header_humidity'],
  ['third', 'editor_settings_header_third'],
];

// What a sensor of the header measures, by its device class (those the server offers).
const KINDS: Record<string, PlainKey> = {
  temperature: 'editor_measure_temperature',
  humidity: 'editor_measure_humidity',
  power: 'editor_measure_power',
  carbon_dioxide: 'editor_measure_carbon_dioxide',
  illuminance: 'editor_measure_illuminance',
};

/** The rooms a screen holds at most (the server's rule). */
const MAX_ROOMS = 20;

/** What the window that is open asks. */
type Asking = 'delete' | 'regenerate' | 'format' | 'dashboard' | undefined;

export class ZelligeEdScreenSettings extends LitElement {
  static override properties = {
    backName: { attribute: false },
    hass: { attribute: false },
    localize: { attribute: false },
    state: { attribute: false },
    saver: { attribute: false },
    revision: { attribute: false },
    screenId: { attribute: false },
    typed: { state: true },
    problem: { state: true },
    asking: { state: true },
    running: { state: true },
    busy: { state: true },
    failure: { state: true },
  };

  static override styles = [
    editorStyles,
    iconStyles,
    iconButtonStyles,
    srStyles,
    pageBarStyles,
    backStyles,
    rowStyles,
    formatStyles,
    colorStyles,
    panelRowsStyles,
    dashboardGroupStyles,
    css`
      :host {
        display: block;
      }
      .subtitle {
        color: var(--ed-muted);
        font-size: 13px;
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
      .line > label {
        flex: none;
      }
      /* The value of a row, written where it is read: the field has no frame of its own. */
      .line input[type='text'],
      .line select {
        flex: 1 1 10ch;
        min-width: 0;
        min-height: 44px;
        border: 0;
        border-radius: 8px;
        background: transparent;
        color: var(--ed-muted);
        font: inherit;
        text-align: right;
      }
      /* The arrow of the list is the one of the rows: it does not take the touch. */
      .choose {
        position: relative;
        display: flex;
        flex: 1 1 10ch;
        min-width: 0;
      }
      .line .choose select {
        appearance: none;
        padding: 0 26px 0 8px;
        cursor: pointer;
        text-align-last: right;
      }
      .choose .chevron {
        position: absolute;
        top: 13px;
        right: 0;
        pointer-events: none;
      }
      .line input[type='text']:focus,
      .line select:focus {
        color: var(--ed-text);
      }
      input[type='text']:focus-visible,
      select:focus-visible {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      .invalid {
        margin: 0;
        padding: 0 16px 12px;
        color: var(--ed-danger);
        font-size: 14px;
      }
      /* What the field of another colour adds goes under the dots. */
      .color-card > .free,
      .color-card > .warning {
        flex-basis: 100%;
        margin-top: 0;
      }
      /* Each choice is a native radio, laid over its face: the keys and the groups are the
         browser's own. */
      .pills {
        display: inline-flex;
        flex-wrap: wrap;
        gap: 4px;
        padding: 4px;
        border-radius: 14px;
        background: var(--ed-bg);
      }
      .pill {
        position: relative;
        display: block;
      }
      .pill input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        opacity: 0;
        cursor: pointer;
      }
      .pill .face {
        display: flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        min-height: 36px;
        padding: 0 16px;
        border-radius: 10px;
        color: var(--ed-muted);
        font-size: 14px;
        font-weight: 600;
      }
      .pill input:checked + .face {
        background: var(--ed-line);
        color: var(--ed-text);
      }
      .pill input:focus-visible + .face {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      .check {
        display: flex;
        gap: 12px;
        align-items: center;
        min-height: 36px;
        margin-top: 8px;
        overflow-wrap: anywhere;
        cursor: pointer;
      }
      .check input {
        flex: none;
        width: 20px;
        height: 20px;
        margin: 0;
        accent-color: var(--ed-accent-edge);
      }
      @media ${unsafeCSS(TOUCH_QUERY)} {
        .pill .face {
          min-height: 44px;
        }
        .check {
          min-height: 44px;
        }
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-bottom: 12px;
        font-size: 13px;
        color: var(--ed-muted);
      }
      .field select {
        box-sizing: border-box;
        width: 100%;
        min-height: 44px;
        padding: 0 12px;
        border: 1px solid var(--ed-line);
        border-radius: 10px;
        background: var(--ed-bg);
        color: var(--ed-text);
        font: inherit;
        font-size: 15px;
      }
      .more {
        margin-top: 12px;
      }
      .entities {
        display: grid;
        gap: 10px;
        margin: 0 0 12px;
        padding: 0;
        list-style: none;
      }
      .entities strong {
        display: block;
      }
      .entities span {
        color: var(--ed-muted);
        font-size: 13px;
        line-height: 1.4;
      }
      a.btn {
        color: var(--ed-text);
        text-decoration: none;
      }
      a.btn:focus-visible {
        outline: 2px solid var(--ed-text);
        outline-offset: 2px;
      }
      button.line {
        width: 100%;
        border: 0;
        background: none;
        font-size: 15px;
        text-align: left;
        cursor: pointer;
      }
      button.line:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .delete {
        display: block;
        min-height: 44px;
        margin: 8px auto 0;
        padding: 0 16px;
        border: 0;
        background: none;
        color: var(--ed-danger);
        font-size: 15px;
        font-weight: 600;
        cursor: pointer;
      }
      .delete:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .failure {
        margin: 12px 0 0;
        color: var(--ed-danger);
        text-align: center;
      }
      .waiting {
        color: var(--ed-muted);
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  /** Where the way back leads, by name. */
  declare backName?: string;

  declare state?: EditorState;

  declare saver?: Saver;

  /** Moves with each change of what is being written: the page draws what the saver holds. */
  declare revision?: number;

  declare screenId?: string;

  /** What is in the name field while it is not a name that can be written. */
  declare private typed: string | undefined;

  declare private problem: PlainKey | undefined;

  declare private asking: Asking;

  /** The regeneration took the page over: its proposal is shown instead of the settings. */
  declare private running: boolean;

  /** A duplication or a deletion is on its way. */
  declare private busy: boolean;

  declare private failure: PlainKey | undefined;

  /** The format waiting for the yes of the person: cells would leave. */
  private wanted: Format | undefined;

  private readonly text = sayer(() => this.localize);

  private readonly choice = new ColorChoice(this, this.text, (color) => {
    this.write((copy) => ({ ...copy, color }));
  });

  constructor() {
    super();
    this.running = false;
    this.busy = false;
  }

  protected override willUpdate(changed: Map<PropertyKey, unknown>) {
    if (changed.has('screenId')) this.choice.reset();
  }

  private get target(): Target {
    return { kind: 'screen', id: this.screenId ?? '' };
  }

  // A select is told its value once its options are in it: they come after it in the page.
  protected override updated() {
    const screen = this.saver?.current<Screen>(this.target);
    if (!screen) return;
    for (const [slot] of MEASURES) {
      const select = this.renderRoot.querySelector<HTMLSelectElement>(`select[name="${slot}"]`);
      if (select) select.value = screen.header[slot] ?? '';
    }
  }

  protected override render() {
    const screen = this.saver?.current<Screen>(this.target);
    if (!screen) return html`<p class="waiting">${this.text('editor_common_loading')}</p>`;
    if (this.running) {
      return html`<zellige-ed-regenerate
        .hass=${this.hass}
        .localize=${this.localize}
        .state=${this.state}
        .saver=${this.saver}
        .revision=${this.revision}
        .target=${this.target}
        @zellige-ed-regenerate-end=${this.onRegenerated}
      ></zellige-ed-regenerate>`;
    }
    const status = this.saver!.status(this.target).state;
    const open = this.state?.connected !== false && status !== 'conflict' && status !== 'offline';
    return html`
      <header class="top">
        ${backButton(this.text, this.backName, () => goBack(this))}
        <h1>${screen.name}</h1>
        <span class="subtitle">${this.text('editor_settings_title')}</span>
        <slot name="status"></slot>
      </header>
      <fieldset class="column" ?disabled=${!open}>
        ${this.renderScreen(screen)}${this.renderLook(screen)}${this.renderRest(screen, status === 'saved')}
      </fieldset>
      ${this.renderAsk(screen)}
    `;
  }

  private renderGroup(title: PlainKey, rows: unknown, name = '') {
    return html`<section class="group ${name}">
      <h2>${this.text(title)}</h2>
      <div class="rows">${rows}</div>
    </section>`;
  }

  // The name and the rooms.
  private renderScreen(screen: Screen) {
    return this.renderGroup(
      'editor_settings_screen_title',
      html`<div>
          <div class="line">
            <label for="name">${this.text('editor_settings_name')}</label>
            <input
              id="name"
              name="name"
              type="text"
              maxlength=${MAX_NAME}
              autocomplete="off"
              .value=${live(this.typed ?? screen.name)}
              @input=${this.onType}
              @change=${this.onName}
            />
          </div>
          ${
            this.problem
              ? html`<p class="invalid" role="alert">${this.text(this.problem)}</p>`
              : nothing
          }
        </div>
        ${this.renderRooms(screen)}`,
    );
  }

  // Several rooms, or none: the screen is then one of the whole house (FR-010).
  private renderRooms(screen: Screen) {
    const chosen = roomsOf(screen);
    const areas = this.state?.catalog?.areas ?? [];
    // A room Home Assistant has no more stays until it is taken off.
    const gone = chosen.filter((id) => !areas.some((area) => area.id === id));
    const rooms = [...areas, ...gone.map((id) => ({ id, name: id }))];
    const names = chosen.map((id) => rooms.find((room) => room.id === id)!.name);
    return this.renderFolded(
      'editor_settings_room',
      names.length > 0 ? this.listed(names) : this.text('editor_settings_room_none'),
      rooms.map(
        (room) =>
          html`<label class="check">
            <input
              type="checkbox"
              name="rooms"
              value=${room.id}
              .checked=${live(chosen.includes(room.id))}
              ?disabled=${chosen.length >= MAX_ROOMS && !chosen.includes(room.id)}
              @change=${(event: Event) =>
                this.onRoom(room.id, (event.target as HTMLInputElement).checked)}
            />
            <span>${room.name}</span>
          </label>`,
      ),
      'rooms-row',
    );
  }

  // The format, the colour and the mode: what the screen looks like.
  private renderLook(screen: Screen) {
    const inherited = this.state?.layout?.settings.color || DEFAULT_COLOR;
    return this.renderGroup(
      'editor_settings_look_title',
      html`<div class="line format-card">
          <span>${this.text('editor_format_label')}</span>
          ${formatChoices(
            this.text,
            'format',
            formatOf(screen),
            (to) => this.pickFormat(screen, to),
            'icons',
          )}
        </div>
        <div class="line color-card">
          <span>${this.text('editor_color_title')}</span>
          ${this.choice.render(screen.color ?? null, inherited)}
        </div>
        <div class="line">
          <span>${this.text('editor_create_mode_label')}</span>
          ${this.pills(
            'mode',
            this.text('editor_create_mode_label'),
            MODES.map(([mode, label]) => [mode, this.text(label)]),
            screen.mode,
            (mode) => this.write((copy) => ({ ...copy, mode: mode as Mode })),
          )}
        </div>`,
    );
  }

  // Unfolded when it is asked for: its value says what it holds meanwhile.
  private renderFolded(title: PlainKey, value: unknown, detail: unknown, name = '') {
    return html`<details class=${name}>
      <summary class="line">
        <span>${this.text(title)}</span>
        <span class="value">${value}</span>
        <span class="chevron" aria-hidden="true">${iconSvg('ui-chevron')}</span>
      </summary>
      <div class="unfolded">${detail}</div>
    </details>`;
  }

  private renderRest(screen: Screen, settled: boolean) {
    const sleep = this.sleep(screen);
    return html`${dashboardGroup({
        text: this.text,
        dashboards: this.state?.dashboards,
        screenId: screen.id,
        create: () => (this.asking = 'dashboard'),
      })}
      ${this.renderPanels(screen)}
      ${this.renderGroup(
        'editor_settings_rest',
        html`${this.renderFolded(
            'editor_settings_header_title',
            this.headerValue(screen),
            this.renderHeader(screen),
          )}
          ${this.renderFolded(
            'editor_settings_sleep_title',
            sleep.choices.find(([value]) => value === sleep.current)?.[1],
            this.renderSleep(screen),
          )}
          ${this.renderFolded(
            'editor_device_title',
            this.text('editor_device_name', { name: screen.name }),
            this.renderDevice(screen),
          )}
          ${
            roomsOf(screen).length > 0
              ? html`<button
                  class="line"
                  type="button"
                  ?disabled=${!settled || this.busy}
                  @click=${() => (this.asking = 'regenerate')}
                >
                  ${this.text(
                    roomsOf(screen).length > 1
                      ? 'editor_settings_regenerate_rooms'
                      : 'editor_settings_regenerate',
                  )}
                </button>`
              : nothing
          }
          <button
            class="line"
            type="button"
            ?disabled=${this.busy}
            @click=${() => this.duplicate(screen)}
          >
            ${this.text('editor_settings_duplicate')}
          </button>`,
      )}
      <button
        class="delete"
        type="button"
        ?disabled=${!settled || this.busy}
        @click=${this.askDelete}
      >
        ${this.text('editor_settings_delete')}
      </button>
      ${this.failure ? html`<p class="failure" role="alert">${this.text(this.failure)}</p>` : nothing}`;
  }

  // What would leave is told before, and nothing is written without a yes (FR-008).
  private pickFormat(screen: Screen, to: Format) {
    if (to === formatOf(screen)) return;
    if (convertScreen(screen, to).left.length === 0) {
      this.changeFormat(to);
      return;
    }
    this.wanted = to;
    this.asking = 'format';
  }

  private changeFormat(to: Format) {
    if (!this.write((copy) => convertScreen(copy, to).screen)) this.requestUpdate();
  }

  private readonly confirmFormat = () => {
    const to = this.wanted;
    this.leave();
    if (to) this.changeFormat(to);
  };

  private leftNames({ left }: { left: Tile[] }): string {
    const names = {
      hass: this.hass,
      catalog: this.state?.catalog,
      screens: this.state?.layout?.screens ?? [],
      say: (key: PlainKey) => this.text(key),
    };
    return this.listed(left.map((tile) => labelOf(tile, names)));
  }

  private sleep(screen: Screen) {
    const after = screen.sleep_after;
    const known = after === null || SLEEPS.some(([value]) => value === String(after));
    const choices: Array<[string, string]> = SLEEPS.map(([value, label]) => [
      value,
      this.text(label),
    ]);
    // A delay written by hand is shown as it is, and stays until another one is chosen.
    if (!known) {
      choices.push(['custom', this.text('editor_settings_sleep_custom', { seconds: after })]);
    }
    return { choices, current: after === null ? 'never' : known ? String(after) : 'custom' };
  }

  private renderSleep(screen: Screen) {
    const { choices, current } = this.sleep(screen);
    return html`${this.pills(
        'sleep',
        this.text('editor_settings_sleep_after'),
        choices,
        current,
        (value) => {
          if (value === 'custom') return;
          this.write((copy) => ({
            ...copy,
            sleep_after: value === 'never' ? null : Number(value),
          }));
        },
      )}
      <label class="check">
        <input
          type="checkbox"
          name="remind"
          .checked=${screen.remind_lights !== false}
          @change=${this.onRemind}
        />
        ${this.text('editor_settings_remind')}
      </label>`;
  }

  /** What the header of the screen shows: the measure of each place that is filled. */
  private headerValue(screen: Screen) {
    const chosen = MEASURES.flatMap(([slot]) => screen.header[slot] ?? []).map((id) => {
      const state = this.hass?.states?.[id];
      const kind = KINDS[String(state?.attributes.device_class)];
      if (kind) return this.text(kind);
      // A sensor that says nothing of its kind any more is named.
      const name = state?.attributes.friendly_name;
      return typeof name === 'string' ? name : id;
    });
    return chosen.length ? this.listed(chosen) : this.text('editor_settings_header_none');
  }

  private renderHeader(screen: Screen) {
    return MEASURES.map(
      ([slot, label]) =>
        html`<div class="field">
          <label for=${slot}>${this.text(label)}</label>
          <select id=${slot} name=${slot} @change=${(event: Event) => this.onMeasure(slot, event)}>
            ${this.options(this.sensors(screen, screen.header[slot]))}
          </select>
        </div>`,
    );
  }

  // The panels that show the screen, and their ways out (specs/006-home-screens, FR-050, FR-051).
  private renderPanels(screen: Screen) {
    return this.renderGroup(
      'editor_settings_panel_title',
      panelRows({
        hass: this.hass,
        localize: this.localize,
        text: this.text,
        state: this.state?.panels,
        screenId: screen.id,
        screenName: screen.name,
        connect: () => go(this, { view: 'panels' }),
      }),
      'panels-group',
    );
  }

  // The screen is a device of Home Assistant, with three entities for its automations (FR-053).
  // The device is made by the integration, not here: this says what it is, and leads to it.
  private renderDevice(screen: Screen) {
    const entities: Array<[PlainKey, PlainKey]> = [
      ['editor_device_brightness', 'editor_device_brightness_hint'],
      ['editor_device_asleep', 'editor_device_asleep_hint'],
      ['editor_device_page', 'editor_device_page_hint'],
    ];
    return html`<ul class="entities">
        ${entities.map(
          ([label, hint]) =>
            html`<li><strong>${this.text(label)}</strong> <span>${this.text(hint)}</span></li>`,
        )}
      </ul>
      <a
        class="btn"
        href=${INTEGRATION_PATH}
        target="_top"
        @click=${(event: Event) => this.openDevice(event, screen.id)}
        >${this.text('editor_device_open')}</a
      >`;
  }

  // Home Assistant knows the device by an identifier of its own: it is looked for now, and the
  // page of the integration, which is the link, stays the way there if it is not found.
  private async openDevice(event: Event, screenId: string) {
    event.preventDefault();
    window.open(await devicePath(this.hass, screenId), '_top');
  }

  // The questions are windows over the page, which stays as it is behind them.
  private renderAsk(screen: Screen) {
    if (this.asking === 'format' && this.wanted) {
      return html`<zellige-ed-ask
        .localize=${this.localize}
        .heading=${this.text('editor_format_left_title')}
        .lines=${[
          this.text('editor_format_left'),
          this.leftNames(convertScreen(screen, this.wanted)),
          this.text('editor_format_left_back'),
        ]}
        .yes=${this.text('editor_format_left_yes')}
        @zellige-ed-ask-yes=${this.confirmFormat}
        @zellige-ed-ask-no=${this.leave}
      ></zellige-ed-ask>`;
    }
    if (this.asking === 'delete' && this.state) {
      const dashboards = dashboardQuestion(this.text, this.state.dashboards, screen.id, (names) =>
        this.listed(names),
      );
      return html`<zellige-ed-ask
        .localize=${this.localize}
        .heading=${this.text('editor_delete_title', { name: screen.name })}
        .lines=${[
          ...deletionLines(this.text, this.state, screen, (names) => this.listed(names)),
          ...dashboards.lines,
        ]}
        .option=${dashboards.option}
        .yes=${this.text('editor_settings_delete')}
        .danger=${true}
        .busy=${this.busy}
        .failure=${this.failure ? this.text(this.failure) : undefined}
        @zellige-ed-ask-yes=${(event: CustomEvent<{ option: boolean }>) =>
          this.removeScreen(screen, event.detail.option ? dashboards.ids : [])}
        @zellige-ed-ask-no=${this.leave}
      ></zellige-ed-ask>`;
    }
    if (this.asking === 'dashboard') {
      return html`<zellige-ed-dashboard-window
        .hass=${this.hass}
        .localize=${this.localize}
        .screenId=${screen.id}
        .name=${screen.name}
        @zellige-ed-dashboard-close=${this.leave}
      ></zellige-ed-dashboard-window>`;
    }
    if (this.asking === 'regenerate') {
      const pages = screen.pages.map((_, at) =>
        this.text('editor_screen_page_name', { name: screen.name, number: at + 1 }),
      );
      return html`<zellige-ed-ask
        .localize=${this.localize}
        .heading=${this.text(
          roomsOf(screen).length > 1 ? 'editor_regenerate_title_rooms' : 'editor_regenerate_title',
        )}
        .lines=${[
          this.text('editor_regenerate_explain'),
          this.text('editor_regenerate_replaces', { pages: this.listed(pages) }),
        ]}
        .yes=${this.text('editor_regenerate_confirm')}
        @zellige-ed-ask-yes=${this.regenerate}
        @zellige-ed-ask-no=${this.leave}
      ></zellige-ed-ask>`;
    }
    return nothing;
  }

  /** « A », « A and B », « A, B and C », in the language of the person. */
  private listed(names: string[]) {
    const language = textLanguage(this.hass?.language);
    return new Intl.ListFormat(language, { type: 'conjunction' }).format(names);
  }

  private pills(
    name: string,
    label: string,
    choices: Array<[string, string]>,
    current: string,
    pick: (value: string) => void,
  ) {
    return html`<div class="pills" role="radiogroup" aria-label=${label}>
      ${choices.map(
        ([value, text]) =>
          html`<label class="pill">
            <input
              type="radio"
              name=${name}
              value=${value}
              .checked=${value === current}
              @change=${() => pick(value)}
            />
            <span class="face">${text}</span>
          </label>`,
      )}
    </div>`;
  }

  private options(options: Array<[string, string]>) {
    return options.map(([value, label]) => html`<option value=${value}>${label}</option>`);
  }

  /** The sensors that can fill a place of the header: those of the room first, then the others. */
  private sensors(screen: Screen, chosen: string | null): Array<[string, string]> {
    const catalog: Catalog | undefined = this.state?.catalog;
    const fit = (catalog?.sensors ?? [])
      // Any of the measures of the header goes in any of its three places.
      .filter((sensor) => sensor.slot)
      .sort((a, b) => a.name.localeCompare(b.name));
    const own = (area: string | null) => area !== null && roomsOf(screen).includes(area);
    const area = (id: string | null) => catalog?.areas.find((one) => one.id === id)?.name;
    const options: Array<[string, string]> = [
      ['', this.text('editor_settings_header_none')],
      ...fit
        .filter((sensor) => own(sensor.area_id))
        .map((sensor): [string, string] => [sensor.entity_id, sensor.name]),
      ...fit
        .filter((sensor) => !own(sensor.area_id))
        .map((sensor): [string, string] => [
          sensor.entity_id,
          area(sensor.area_id) ? `${sensor.name} (${area(sensor.area_id)})` : sensor.name,
        ]),
    ];
    // A sensor the catalog does not know any more stays as it was chosen until another is.
    if (chosen && !options.some(([value]) => value === chosen)) {
      const friendly = this.hass?.states?.[chosen]?.attributes?.friendly_name;
      options.push([chosen, typeof friendly === 'string' ? friendly : chosen]);
    }
    return options;
  }

  private write(change: (copy: Screen) => Screen) {
    return this.saver?.edit<Screen>(this.target, change) ?? false;
  }

  private nameProblem(typed: string, screen: Screen): PlainKey | undefined {
    const name = typed.trim();
    if (name.length < 1 || name.length > MAX_NAME) return 'editor_settings_name_invalid';
    const taken = this.state?.layout?.screens.some(
      (other) => other.id !== screen.id && fold(other.name.trim()) === fold(name),
    );
    return taken ? 'editor_error_name_taken' : undefined;
  }

  // The reason is said as the name is typed; nothing is written until it is whole and left.
  private readonly onType = (event: Event) => {
    const screen = this.saver?.current<Screen>(this.target);
    if (!screen) return;
    this.typed = (event.target as HTMLInputElement).value;
    this.problem = this.nameProblem(this.typed, screen);
  };

  private readonly onName = (event: Event) => {
    const screen = this.saver?.current<Screen>(this.target);
    if (!screen) return;
    const typed = (event.target as HTMLInputElement).value;
    this.problem = this.nameProblem(typed, screen);
    this.typed = typed;
    if (this.problem) return;
    const name = typed.trim();
    if (name === screen.name || this.write((copy) => ({ ...copy, name }))) this.typed = undefined;
  };

  private onRoom(id: string, on: boolean) {
    this.write((copy) => {
      const others = roomsOf(copy).filter((one) => one !== id);
      return { ...copy, area_ids: on ? [...others, id] : [...others] };
    });
  }

  private readonly onRemind = (event: Event) => {
    const remind_lights = (event.target as HTMLInputElement).checked;
    this.write((copy) => ({ ...copy, remind_lights }));
  };

  private onMeasure(slot: Slot, event: Event) {
    const sensor = (event.target as HTMLSelectElement).value || null;
    this.write((copy) => ({ ...copy, header: { ...copy.header, [slot]: sensor } }));
  }

  private readonly back = () => go(this, { view: 'screen', id: this.screenId ?? '' });

  private readonly leave = () => {
    if (this.busy) return;
    this.asking = undefined;
    this.wanted = undefined;
    this.failure = undefined;
  };

  // What the question says of the dashboards is read again: one may have been added.
  private readonly askDelete = () => {
    this.asking = 'delete';
    dashboardsChanged(this);
  };

  private readonly regenerate = () => {
    this.asking = undefined;
    this.running = true;
  };

  private readonly onRegenerated = (event: Event) => {
    this.running = false;
    if ((event as CustomEvent<{ applied: boolean }>).detail.applied) this.back();
  };

  private duplicate(screen: Screen) {
    const { hass } = this;
    if (!hass || this.busy) return;
    this.busy = true;
    this.failure = undefined;
    const names = this.state?.layout?.screens.map((other) => other.name) ?? [];
    const copy = { ...asNew(screen), name: copyName(this.text, screen.name, names) };
    createScreen(hass, copy).then(
      ({ id }) => {
        this.busy = false;
        go(this, { view: 'screen', id });
      },
      (error: { code?: string }) => {
        this.busy = false;
        this.failure = errorKey(error?.code);
      },
    );
  }

  // The copy the saver holds is let go first, so that the screen that goes is not taken for one
  // that was changed elsewhere; it is taken again if the deletion does not happen.
  private removeScreen(screen: Screen, dashboards: string[]) {
    const { hass, saver } = this;
    const rev = this.state?.layout?.screens.find((other) => other.id === screen.id)?.rev ?? 1;
    if (!hass || !saver || this.busy) return;
    this.busy = true;
    this.failure = undefined;
    saver.close(this.target);
    // The dashboards chosen go once the screen is gone, never before.
    const gone = async () => {
      if (dashboards.length > 0) await removeDashboards(hass, screen.id, dashboards);
      go(this, { view: 'list' });
    };
    deleteScreen(hass, screen.id, rev).then(gone, (error: { code?: string }) => {
      this.busy = false;
      if (error?.code === 'not_found') {
        void gone();
        return;
      }
      saver.open(this.target);
      this.failure = error?.code === 'conflict' ? 'editor_common_conflict' : errorKey(error?.code);
    });
  }
}

if (!customElements.get('zellige-ed-screen-settings')) {
  customElements.define('zellige-ed-screen-settings', ZelligeEdScreenSettings);
}
