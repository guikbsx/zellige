// The list of the screens (US3, FR-009 to FR-012; mockups ED-1, ED-11, ED-14): one card by
// screen with the drawing of its first page, and the way to every other part of the editor.
// Each card says whether a panel shows its screen (FR-047) and how many suggestions wait for it
// (FR-009, FR-010, FR-052). Until the server has said what it suggests, nothing about suggestions
// is drawn: a line that would say nothing true is not drawn.
import { css, html, LitElement, nothing } from 'lit';

import { geometryOf } from '@zellige/shared/draw/geometry';
import { pagesOf } from '@zellige/shared/draw/pages';
import { formatOf } from '@zellige/shared/formats';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Layout, Mode, Screen } from '@zellige/shared/layout';
import { sayer, type PlainKey } from '@zellige/shared/strings';

import { FORMAT_NAME } from '../format';
import '../panels/line';
import '../preview';
import { go, type Route } from '../route';
import type { EditorState } from '../store/store';
import { editorStyles } from '../styles';
import { waiting } from '../suggestions/suggest';

const MODE: Record<Mode, PlainKey> = {
  auto: 'editor_list_mode_auto',
  light: 'editor_list_mode_light',
  dark: 'editor_list_mode_dark',
};

/** Whether a panel of this screen turns to a « Home » page: its own, or the shared one. */
export const hasHomePage = (layout: Layout, screen: Screen): boolean =>
  pagesOf(layout, screen, screen).some((page) => page.kind === 'home');

export class ZelligeEdList extends LitElement {
  static override properties = {
    hass: { attribute: false },
    localize: { attribute: false },
    state: { attribute: false },
    filter: { state: true },
  };

  static override styles = [
    editorStyles,
    css`
      :host {
        display: block;
      }
      header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px 16px;
        margin-bottom: 20px;
      }
      h1 {
        margin: 0;
        font-size: 28px;
        font-weight: 700;
      }
      .count {
        flex: 1 1 100%;
        order: 3;
        margin: 0;
        color: var(--ed-muted);
        font-size: 14px;
      }
      .actions {
        display: flex;
        gap: 8px;
        margin-left: auto;
      }
      .filter {
        display: flex;
        flex: 1 1 100%;
        gap: 8px;
        order: 4;
      }
      .filter button[aria-pressed='true'] {
        border-color: var(--ed-accent-edge);
        background: var(--ed-accent);
        color: var(--ed-on-accent);
      }
      .suggestions {
        align-self: flex-start;
        max-width: 100%;
        margin: 0 0 12px;
      }
      p.suggestions {
        color: var(--ed-muted);
        font-size: 14px;
      }
      .cards {
        display: grid;
        /* The column beside the drawing has to hold « 9 suggestions en attente » on one line
           (201 px): the drawing, its padding, the gap and the card's own padding make 256 px. */
        grid-template-columns: repeat(auto-fill, minmax(460px, 1fr));
        gap: 16px;
      }
      .card {
        display: flex;
        gap: 16px;
        padding: 12px;
        border: 1px solid var(--ed-line);
        border-radius: 16px;
        background: var(--ed-surface);
      }
      /* Every screen in a well of the same width, whatever the shape of its page. */
      .thumb {
        display: flex;
        flex: 0 0 202px;
        align-items: center;
        justify-content: center;
        width: 202px;
        padding: 6px;
        border-radius: 14px;
        background: var(--ed-well);
      }
      .info {
        display: flex;
        flex: 1 1 auto;
        flex-direction: column;
        min-width: 0;
      }
      h2 {
        margin: 4px 0 4px;
        overflow-wrap: anywhere;
        font-size: 20px;
        font-weight: 700;
      }
      .meta {
        margin: 0 0 4px;
        color: var(--ed-muted);
        font-size: 14px;
      }
      .edit {
        align-self: flex-start;
        margin-top: auto;
      }
      zellige-ed-presence {
        margin: 4px 0 12px;
      }
      .panels {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px 24px;
        margin-top: 24px;
        padding: 16px;
        border: 1px dashed var(--ed-line);
        border-radius: 16px;
      }
      .panels div {
        flex: 1 1 320px;
      }
      .panels h2 {
        margin: 0 0 4px;
        font-size: 16px;
      }
      .panels p {
        margin: 0;
        color: var(--ed-muted);
        font-size: 14px;
        line-height: 1.5;
      }
      .empty {
        max-width: 560px;
        margin: 48px auto 0;
        text-align: center;
      }
      .empty h2 {
        margin: 0 0 8px;
        font-size: 24px;
      }
      .empty > p {
        margin: 0 0 24px;
        color: var(--ed-muted);
        line-height: 1.5;
      }
      .steps {
        display: grid;
        gap: 12px;
        margin: 32px 0 0;
        padding: 0;
        list-style: none;
        text-align: left;
      }
      .steps li {
        display: flex;
        gap: 12px;
        align-items: center;
        padding: 12px 16px;
        border: 1px solid var(--ed-line);
        border-radius: 14px;
        background: var(--ed-surface);
      }
      .number {
        display: grid;
        flex: 0 0 32px;
        height: 32px;
        place-items: center;
        border-radius: 50%;
        background: var(--ed-accent);
        color: var(--ed-on-accent);
        font-weight: 700;
      }
      .steps strong {
        display: block;
      }
      .steps span:not(.number) {
        color: var(--ed-muted);
        font-size: 14px;
      }
      .waiting {
        color: var(--ed-muted);
      }
      @media (max-width: 480px) {
        .cards {
          grid-template-columns: 1fr;
        }
        .thumb {
          flex-basis: 120px;
          width: 120px;
          padding: 4px;
        }
      }
    `,
  ];

  declare hass?: Hass;

  declare localize?: Localize;

  declare state?: EditorState;

  /** Every screen, or only those that have suggestions waiting. */
  declare private filter: 'all' | 'with';

  private readonly text = sayer(() => this.localize);

  constructor() {
    super();
    this.filter = 'all';
  }

  protected override render() {
    const layout = this.state?.layout;
    if (!layout) return html`<p class="waiting">${this.text('editor_common_loading')}</p>`;
    const { screens } = layout;
    const said = this.state?.suggestions;
    const shown =
      said && this.filter === 'with'
        ? screens.filter((screen) => waiting(said, screen.id).length)
        : screens;
    return html`
      <header>
        <h1>${this.text('editor_list_title')}</h1>
        <div class="actions">
          <button class="btn" type="button" @click=${() => this.go({ view: 'settings' })}>
            ${this.text('editor_list_settings')}
          </button>
          <button class="btn primary" type="button" @click=${() => this.go({ view: 'create' })}>
            ${this.text('editor_list_new')}
          </button>
        </div>
        ${
          screens.length
            ? html`<p class="count">${this.count(screens.length, waiting(said).length)}</p>`
            : nothing
        }
        ${said && screens.length ? this.renderFilter() : nothing}
      </header>
      ${screens.length ? this.renderCards(layout, shown) : this.renderEmpty()}
    `;
  }

  private renderFilter() {
    const choices: Array<['all' | 'with', PlainKey]> = [
      ['all', 'editor_suggest_filter_all'],
      ['with', 'editor_suggest_filter_with'],
    ];
    return html`<div class="filter" role="group" aria-label=${this.text('editor_suggest_filter')}>
      ${choices.map(
        ([value, label]) =>
          html`<button
            class="btn"
            type="button"
            aria-pressed=${this.filter === value ? 'true' : 'false'}
            @click=${() => {
              this.filter = value;
            }}
          >
            ${this.text(label)}
          </button>`,
      )}
    </div>`;
  }

  private renderCards(layout: Layout, screens: Screen[]) {
    return html`
      ${
        screens.length
          ? html`<div class="cards">
              ${screens.map((screen) => this.renderCard(layout, screen))}
            </div>`
          : html`<p class="waiting">${this.text('editor_suggest_none')}</p>`
      }
      <section class="panels">
        <div>
          <h2>${this.text('editor_list_panels_title')}</h2>
          <p>${this.text('editor_list_panels_hint')}</p>
        </div>
        <button class="btn" type="button" @click=${() => this.go({ view: 'panels' })}>
          ${this.text('editor_list_panels_open')}
        </button>
      </section>
    `;
  }

  private renderCard(layout: Layout, screen: Screen) {
    return html`<article class="card">
      <div class="thumb">
        <zellige-ed-preview
          style=${this.thumbWidth(screen)}
          .hass=${this.hass}
          .localize=${this.localize}
          .rooms=${this.state?.rooms}
          .layout=${layout}
          .screen=${screen}
        ></zellige-ed-preview>
      </div>
      <div class="info">
        <h2 title=${screen.name}>${screen.name}</h2>
        <p class="meta">${this.look(screen)}</p>
        <p class="meta">${this.pages(layout, screen)}</p>
        <zellige-ed-presence
          .localize=${this.localize}
          .panels=${this.state?.panels}
          .screenId=${screen.id}
        ></zellige-ed-presence>
        ${this.renderSuggestions(screen)}
        <button
          class="btn edit"
          type="button"
          aria-label=${this.text('editor_list_edit_named', { name: screen.name })}
          @click=${() => this.go({ view: 'screen', id: screen.id })}
        >
          ${this.text('editor_list_edit')}
        </button>
      </div>
    </article>`;
  }

  // A tall page is as high as the well, not as wide.
  private thumbWidth(screen: Screen) {
    const { width, height } = geometryOf(formatOf(screen));
    return `width:${Math.min(1, width / height) * 100}%`;
  }

  private look(screen: Screen) {
    const format = formatOf(screen);
    const mode = this.text(MODE[screen.mode]);
    return format === 'square' ? mode : `${this.text(FORMAT_NAME[format])} · ${mode}`;
  }

  private renderSuggestions(screen: Screen) {
    const said = this.state?.suggestions;
    if (!said) return nothing;
    const count = waiting(said, screen.id).length;
    if (!count) return html`<p class="meta suggestions">${this.text('editor_suggest_none')}</p>`;
    return html`<button
      class="btn suggestions"
      type="button"
      @click=${() => this.go({ view: 'suggestions', id: screen.id })}
    >
      ${this.pending(count)}
    </button>`;
  }

  private renderEmpty() {
    const steps = [
      [this.text('editor_list_step_1_title'), this.text('editor_list_step_1_hint')],
      [this.text('editor_list_step_2_title'), this.text('editor_list_step_2_hint')],
      [this.text('editor_list_step_3_title'), this.text('editor_list_step_3_hint')],
    ];
    return html`<section class="empty">
      <h2>${this.text('editor_list_empty_title')}</h2>
      <p>${this.text('editor_list_empty_hint')}</p>
      <button class="btn primary" type="button" @click=${() => this.go({ view: 'create' })}>
        ${this.text('editor_list_empty_create')}
      </button>
      <ol class="steps">
        ${steps.map(
          ([title, hint], index) =>
            html`<li>
              <span class="number">${index + 1}</span>
              <span><strong>${title}</strong><span>${hint}</span></span>
            </li>`,
        )}
      </ol>
    </section>`;
  }

  private count(count: number, pending: number) {
    const screens =
      count === 1
        ? this.text('editor_list_count_one', { count })
        : this.text('editor_list_count_many', { count });
    return pending ? `${screens} · ${this.pending(pending)}` : screens;
  }

  private pending(count: number) {
    return count === 1
      ? this.text('editor_suggest_pending_one', { count })
      : this.text('editor_suggest_pending_many', { count });
  }

  private pages(layout: Layout, screen: Screen) {
    const count = screen.pages.length;
    if (hasHomePage(layout, screen)) {
      return count === 1
        ? this.text('editor_list_pages_home_one', { count })
        : this.text('editor_list_pages_home_many', { count });
    }
    return count === 1
      ? this.text('editor_list_pages_one', { count })
      : this.text('editor_list_pages_many', { count });
  }

  private go(route: Route) {
    go(this, route);
  }
}

if (!customElements.get('zellige-ed-list')) {
  customElements.define('zellige-ed-list', ZelligeEdList);
}
