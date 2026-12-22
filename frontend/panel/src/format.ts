// What the editor needs to know of the format of a screen (specs/004-screen-formats): the grid
// its pages are placed on, its name, a drawing of its shape, and the choice between the four
// that the creation and the settings of a screen share (specs/005-simplified-screens).
import { css, html } from 'lit';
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

/** The shape of a page, drawn as a box; an adaptive one is a window, hence the dashes. */
const SHAPES: Record<Format, [number, number]> = {
  square: [28, 28],
  portrait: [22, 32],
  landscape: [36, 22],
  adaptive: [36, 26],
};

function shape(format: Format) {
  const [width, height] = SHAPES[format];
  const dashed = format === 'adaptive';
  return html`<svg viewBox="0 0 40 36" aria-hidden="true">
    <rect
      x=${(40 - width) / 2}
      y=${(36 - height) / 2}
      width=${width}
      height=${height}
      rx="6"
      fill=${dashed ? 'none' : 'currentColor'}
      stroke=${dashed ? 'currentColor' : 'none'}
      stroke-width="2.4"
      stroke-dasharray=${dashed ? '6 4' : 'none'}
    />
  </svg>`;
}

/**
 * The four formats as radios. `name` groups them, `pick` hears the one chosen. The settings of a
 * screen show the shapes alone, in a row (`icons`); the creation shows their names under them.
 */
export const formatChoices = (
  text: Say,
  name: string,
  current: Format,
  pick: (format: Format) => void,
  look: 'icons' | 'named' = 'named',
) =>
  html`<div class="formats ${look}" role="radiogroup" aria-label=${text('editor_format_label')}>
    ${FORMATS.map(
      (format) =>
        html`<label class="format" title=${text(FORMAT_NAME[format])}>
          <input
            type="radio"
            name=${name}
            value=${format}
            .checked=${live(format === current)}
            @change=${() => pick(format)}
          />
          <span class="face">
            ${shape(format)}
            <span class=${look === 'icons' ? 'sr' : 'words'}>${text(FORMAT_NAME[format])}</span>
          </span>
        </label>`,
    )}
  </div>`;

export const formatStyles = css`
  .formats {
    display: flex;
    gap: 8px;
  }
  .formats.named {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
  }
  .format {
    position: relative;
    display: block;
    min-width: 0;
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
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    box-sizing: border-box;
    height: 100%;
    border: 1px solid var(--ed-line);
    border-radius: 12px;
  }
  .icons .face {
    width: 48px;
    height: 44px;
  }
  .named .face {
    padding: 12px 2px 10px;
    border-radius: 14px;
    font-size: 13px;
    font-weight: 600;
  }
  .format svg {
    width: 22px;
    height: 20px;
    color: var(--ed-muted);
  }
  .named svg {
    width: 40px;
    height: 36px;
  }
  .format input:checked + .face {
    border: 2px solid var(--ed-accent-edge);
  }
  .format input:checked + .face svg {
    color: var(--ed-text);
  }
  .format input:focus-visible + .face {
    outline: 2px solid var(--ed-text);
    outline-offset: 2px;
  }
  .format .words {
    max-width: 100%;
    overflow-wrap: anywhere;
    text-align: center;
  }
`;
