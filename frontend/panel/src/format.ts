// What the editor needs to know of the format of a screen (specs/004-screen-formats): the grid
// its pages are placed on, its words, a drawing of its shape, and the choice between the four
// that the creation and the settings of a screen share.
import { css, html, svg } from 'lit';
import { live } from 'lit/directives/live.js';

import { FORMATS, formatOf, GRIDS, type Grid } from '@zellige/shared/formats';
import type { Format, Screen } from '@zellige/shared/layout';
import type { PlainKey, Say } from '@zellige/shared/strings';

/**
 * The grid the editor places the tiles of a screen on. An adaptive screen is ordered, not
 * placed: it has its own view, and nothing that places is asked about it.
 */
export function gridOf(screen?: Pick<Screen, 'format'>): Grid {
  const format = formatOf(screen);
  return GRIDS[format === 'adaptive' ? 'square' : format];
}

export const FORMAT_NAME: Record<Format, PlainKey> = {
  square: 'editor_format_square',
  portrait: 'editor_format_portrait',
  landscape: 'editor_format_landscape',
  adaptive: 'editor_format_adaptive',
};

const FORMAT_HINT: Record<Format, PlainKey> = {
  square: 'editor_format_square_hint',
  portrait: 'editor_format_portrait_hint',
  landscape: 'editor_format_landscape_hint',
  adaptive: 'editor_format_adaptive_hint',
};

/** The shape of the page and its cells; an adaptive one is a window with cells of its own. */
function shape(format: Format) {
  const [width, height, columns, rows] =
    format === 'square'
      ? [28, 28, 2, 2]
      : format === 'portrait'
        ? [22, 34, 2, 3]
        : format === 'landscape'
          ? [34, 22, 3, 2]
          : [34, 26, 3, 2];
  const cell = 6;
  const left = (width - columns * cell - (columns - 1) * 2) / 2;
  const top = (height - rows * cell - (rows - 1) * 2) / 2;
  return html`<svg
    class="shape"
    viewBox="0 0 ${width} ${height}"
    width=${width}
    height=${height}
    aria-hidden="true"
  >
    <rect
      x="1"
      y="1"
      width=${width - 2}
      height=${height - 2}
      rx="4"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-dasharray=${format === 'adaptive' ? '4 3' : 'none'}
    />
    ${Array.from({ length: columns * rows }, (_, at) => {
      const x = left + (at % columns) * (cell + 2);
      const y = top + Math.floor(at / columns) * (cell + 2);
      return svg`<rect x=${x} y=${y} width=${cell} height=${cell} rx="1.5" fill="currentColor" />`;
    })}
  </svg>`;
}

/** The four formats as radios. `name` groups them, `pick` hears the one chosen. */
export const formatChoices = (
  text: Say,
  name: string,
  current: Format,
  pick: (format: Format) => void,
) =>
  html`<div class="formats">
    ${FORMATS.map(
      (format) =>
        html`<label class="format">
          <input
            type="radio"
            name=${name}
            value=${format}
            .checked=${live(format === current)}
            @change=${() => pick(format)}
          />
          <span class="face">
            ${shape(format)}
            <span class="words">
              <strong>${text(FORMAT_NAME[format])}</strong>
              <span class="hint">${text(FORMAT_HINT[format])}</span>
            </span>
          </span>
        </label>`,
    )}
  </div>`;

export const formatStyles = css`
  .formats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 8px;
  }
  .format {
    position: relative;
    display: block;
  }
  .format input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  .format .face {
    display: flex;
    align-items: center;
    gap: 12px;
    box-sizing: border-box;
    height: 100%;
    padding: 8px 12px;
    border: 2px solid var(--ed-line);
    border-radius: 14px;
    background: var(--ed-surface);
    font-weight: 400;
  }
  .format input:checked + .face {
    border-color: var(--ed-accent-edge);
    background: var(--ed-accent);
    color: var(--ed-on-accent);
  }
  .format input:focus-visible + .face {
    outline: 2px solid var(--ed-text);
    outline-offset: 2px;
  }
  .format .shape {
    flex: none;
    width: 34px;
  }
  .format strong {
    display: block;
  }
  .format .words .hint {
    display: block;
    margin: 0;
    color: inherit;
    font-size: 13px;
    line-height: 1.35;
  }
`;
