// The card that opens over a page from the bar: who is here, or everything that happens now
// (specs/008, FR-018). A tap beside it, or its cross, closes it.
import { css, html } from 'lit';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';
import { repeat } from 'lit/directives/repeat.js';

import { iconBody } from '@zellige/shared/icons';

export interface Line {
  key: string;
  title: string;
  detail: string;
  /** A drawing, or the initial of a person. */
  icon?: string;
  initial?: string;
  /** Who is away, or what has no full screen. */
  dim?: boolean;
  look?: string | undefined;
  tap?: (() => void) | undefined;
}

const drawing = (name: string) => html`<svg viewBox="0 0 24 24">${unsafeSVG(iconBody(name))}</svg>`;

export const barCard = (title: string, lines: Line[], label: string, close: () => void) =>
  html`<div
    class="veil"
    @click=${(event: Event) => {
      if (event.target === event.currentTarget) close();
    }}
  >
    <div class="bar-card" role="dialog" aria-modal="true" aria-label=${title}>
      <h2>${title}</h2>
      <button type="button" class="shut" aria-label=${label} @click=${close}>
        ${drawing('ui-close')}
      </button>
      <ul>
        ${repeat(
          lines,
          (line) => line.key,
          (line) =>
            html`<li>
              <button
                type="button"
                class=${line.dim ? 'line dim' : 'line'}
                aria-disabled=${line.tap ? 'false' : 'true'}
                @click=${() => line.tap?.()}
              >
                <span class=${`mark ${line.look ?? ''}`} aria-hidden="true"
                  >${line.icon ? drawing(line.icon) : line.initial}</span
                >
                <span class="what"><b>${line.title}</b><small>${line.detail}</small></span>
              </button>
            </li>`,
        )}
      </ul>
    </div>
  </div>`;

export const barCardStyles = css`
  .veil {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 40;
    background: rgba(0, 0, 0, 0.6);
    touch-action: none;
  }
  .bar-card {
    position: absolute;
    right: 17px;
    bottom: 17px;
    left: 17px;
    display: flex;
    flex-direction: column;
    max-height: 340px;
    max-width: 480px;
    margin: 0 auto;
    padding: 20px;
    border: 1px solid var(--line);
    border-radius: 28px;
    background: var(--tile);
    color: var(--ink);
  }
  .bar-card h2 {
    margin: 0 52px 14px 0;
    font-size: 22px;
    line-height: 44px;
    letter-spacing: 0;
  }
  .bar-card .shut {
    position: absolute;
    top: 20px;
    right: 20px;
    box-sizing: border-box;
    width: 44px;
    height: 44px;
    padding: 10px;
    border: 1px solid var(--line);
    border-radius: 22px;
    background: none;
    color: inherit;
  }
  .bar-card svg {
    display: block;
    width: 22px;
    height: 22px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .bar-card ul {
    min-height: 0;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
    touch-action: pan-y;
  }
  .bar-card .line {
    display: flex;
    align-items: center;
    width: 100%;
    min-height: 58px;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    touch-action: pan-y;
  }
  .bar-card .mark {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    margin-right: 14px;
    border-radius: 22px;
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 700;
  }
  .bar-card .mark.urgent {
    background: #ee7462;
    color: #111210;
  }
  .bar-card .dim .mark {
    border: 1px dashed var(--line);
    background: none;
    color: var(--sub);
  }
  .bar-card .what {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .bar-card b,
  .bar-card small {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .bar-card small {
    color: var(--sub);
    font-size: 14px;
  }
`;
