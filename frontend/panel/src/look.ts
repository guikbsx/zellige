// What the views share of their looks (specs/005-simplified-screens): the bar of a page, the
// buttons that are only an icon, the rows of a group and the words kept for a screen reader.
import { css, html } from 'lit';

import type { Say } from '@zellige/shared/strings';

import { iconSvg } from './icon';

/** Said, not seen: the name of a button that shows an icon. */
export const srStyles = css`
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;

export const iconButtonStyles = css`
  .icon-btn {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    border-radius: 12px;
    background: transparent;
    cursor: pointer;
  }
  .icon-btn:hover {
    background: var(--ed-surface);
  }
  .icon-btn svg {
    width: 22px;
    height: 22px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
`;

/** The way back of a page, which names where it leads (specs/007, FR-042). */
export const backButton = (text: Say, name: string | undefined, press: () => void) =>
  html`<button class="back named" type="button" @click=${press}>
    ${iconSvg('ui-back')}<span class="sr">${text('editor_common_back')}</span>
    <span class="back-name">${name ?? text('editor_list_title')}</span>
  </button>`;

export const backStyles = css`
  .back.named {
    display: inline-flex;
    flex: 0 1 auto;
    align-items: center;
    gap: 2px;
    min-width: 0;
    max-width: 16em;
    min-height: 44px;
    padding: 0 8px 0 4px;
    border: 0;
    border-radius: 12px;
    background: transparent;
    cursor: pointer;
  }
  .back.named:hover {
    background: var(--ed-surface);
  }
  .back.named svg {
    flex: none;
    width: 22px;
    height: 22px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  /* A long name goes to the line: nothing is cut. */
  .back-name {
    min-width: 0;
    overflow-wrap: anywhere;
    text-align: left;
    line-height: 1.2;
  }
`;

/** The bar at the top of a page: it runs from edge to edge of the editor. */
export const pageBarStyles = css`
  header.top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    margin: 0 calc(-1 * var(--ed-pad-x, 24px)) 24px;
    padding: 0 var(--ed-pad-x, 24px) 12px;
    border-bottom: 1px solid var(--ed-hairline);
  }
  header.top h1 {
    margin: 0;
    overflow-wrap: anywhere;
    font-size: 22px;
    font-weight: 700;
  }
  header.top .back {
    margin-left: -10px;
  }
  header.top .spacer {
    flex: 1;
  }
  header.top .btn {
    min-height: 44px;
  }
  /* The name keeps at least a few letters of room: when the buttons crowd it, the button for
     the wall goes to the next line, not the name into a column. */
  header.top h1 {
    flex: 0 1 auto;
    min-width: 3ch;
  }
  @media (max-width: 640px) {
    header.top {
      margin-bottom: 16px;
    }
    header.top .wall {
      order: 2;
      flex: 1 1 100%;
    }
  }
`;

/** Rows grouped on a ground of their own, one line between two of them. */
export const rowStyles = css`
  .group {
    margin: 0 0 24px;
  }
  .group > h2 {
    margin: 0 0 8px;
    padding: 0 4px;
    color: var(--ed-muted);
    font-size: 13px;
    font-weight: 500;
  }
  .rows {
    border-radius: 16px;
    background: var(--ed-surface);
  }
  /* Weightier than the rule of a button, which draws no border of its own. */
  .rows > :not(:first-child) {
    border-top: 1px solid var(--ed-hairline);
  }
  .line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
    box-sizing: border-box;
    min-height: 56px;
    padding: 6px 16px;
    font-size: 15px;
  }
  .line .value {
    flex: 1 1 8ch;
    min-width: 0;
    overflow-wrap: anywhere;
    color: var(--ed-muted);
    text-align: right;
  }
  /* A row that opens in place: the detail is folded until it is asked for. */
  details > summary {
    list-style: none;
    cursor: pointer;
  }
  details > summary::-webkit-details-marker {
    display: none;
  }
  details > summary:focus-visible {
    outline: 2px solid var(--ed-text);
    outline-offset: -2px;
  }
  .chevron {
    display: inline-flex;
    flex: none;
    color: var(--ed-muted);
  }
  .chevron svg {
    width: 18px;
    height: 18px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  details[open] > summary .chevron svg {
    transform: rotate(90deg);
  }
  .unfolded {
    padding: 0 16px 16px;
  }
`;
