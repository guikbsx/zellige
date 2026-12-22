// What every view of the editor shares: the font, the buttons and the focus ring. The colours
// are the `--ed-*` tokens that the shell sets (tokens.ts), which reach the views through the
// tree.
import { css, unsafeCSS } from 'lit';

import { TOUCH_QUERY } from './phone/layout';

export const editorStyles = css`
  :host {
    font-family: Onest, system-ui, Roboto, sans-serif;
    color: var(--ed-text);
  }
  button {
    font: inherit;
    color: inherit;
  }
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 40px;
    padding: 0 16px;
    border: 1px solid var(--ed-line);
    border-radius: 10px;
    background: var(--ed-surface);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
  }
  /* A finger needs 44 px (FR-056). */
  @media ${unsafeCSS(TOUCH_QUERY)} {
    .btn {
      min-height: 44px;
    }
  }
  .btn.primary {
    border-color: var(--ed-accent-edge);
    background: var(--ed-accent);
    color: var(--ed-on-accent);
  }
  button:focus-visible {
    outline: 2px solid var(--ed-text);
    outline-offset: 2px;
  }
  @media (prefers-reduced-motion: reduce) {
    * {
      animation: none !important;
      transition: none !important;
    }
  }
`;
