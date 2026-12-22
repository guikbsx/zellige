// The list of the screens (US3, FR-009 to FR-012; mockups ED-1, ED-11, ED-14): one card by
// screen with the drawing of its first page, and the way to every other part of the editor.
// Each card says whether a panel shows its screen (FR-047). The suggestions and their filter
// come with the lot that brings them (13): a line that would say nothing true is not drawn.
import { css, html, LitElement, nothing } from 'lit';

import { pagesOf } from '@zellige/shared/draw/pages';
import type { Hass, Localize } from '@zellige/shared/hass';
import type { Layout, Mode, Screen } from '@zellige/shared/layout';
import { sayer, type PlainKey } from '@zellige/shared/strings';

import '../panels/line';
import '../preview';
import { go, type Route } from '../route';
import type { EditorState } from '../store/store';
import { editorStyles } from '../styles';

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
      .cards {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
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
      .thumb {
        flex: 0 0 202px;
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
        overflow: hidden;
        font-size: 20px;
        font-weight: 700;
        text-overflow: ellipsis;
        white-space: nowrap;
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

  private readonly text = sayer(() => this.localize);

  protected override render() {
    const layout = this.state?.layout;
    if (!layout) return html`<p class="waiting">${this.text('editor_common_loading')}</p>`;
    const { screens } = layout;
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
        ${screens.length ? html`<p class="count">${this.count(screens.length)}</p>` : nothing}
      </header>
      ${screens.length ? this.renderCards(layout) : this.renderEmpty()}
    `;
  }

  private renderCards(layout: Layout) {
    return html`
      <div class="cards">${layout.screens.map((screen) => this.renderCard(layout, screen))}</div>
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
          .hass=${this.hass}
          .localize=${this.localize}
          .rooms=${this.state?.rooms}
          .layout=${layout}
          .screen=${screen}
        ></zellige-ed-preview>
      </div>
      <div class="info">
        <h2 title=${screen.name}>${screen.name}</h2>
        <p class="meta">${this.text(MODE[screen.mode])}</p>
        <p class="meta">${this.pages(layout, screen)}</p>
        <zellige-ed-presence
          .localize=${this.localize}
          .panels=${this.state?.panels}
          .screenId=${screen.id}
        ></zellige-ed-presence>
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

  private count(count: number) {
    return count === 1
      ? this.text('editor_list_count_one', { count })
      : this.text('editor_list_count_many', { count });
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
