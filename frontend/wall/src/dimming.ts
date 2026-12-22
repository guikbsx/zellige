// The wall that an automation dims: a black veil over everything, as dense as the level of the
// screen says (contracts/wall.md, 5; research.md, R21). It is not the brightness of the hardware,
// which a web page cannot reach: it is a drawing, with no blur, that keeps the touches.
import { css } from 'lit';

/**
 * The densest the veil gets, at level 0. Past it the time of the dark screen, the date and the
 * greys of the pages no longer read: `test/dimming.test.ts` works out the contrast of each of them
 * under the veil, with the real colours of the theme.
 */
export const MAX_VEIL = 0.35;

/** How opaque the veil is for a level: 100 or none leaves the wall as it is. */
export function veilOpacity(level: number | undefined): number {
  if (level === undefined || !Number.isFinite(level)) return 0;
  const lit = Math.min(100, Math.max(0, level)) / 100;
  return Math.round((1 - lit) * MAX_VEIL * 1000) / 1000;
}

// The veil is the `::after` of the wall, as dense as `--veil` says: nothing is added to the page
// that is drawn, and the touches go through it. In front of the alert (50) and the dark screen
// (10).
export const veilStyles = css`
  :host::after {
    content: '';
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 100;
    background: #000;
    opacity: var(--veil, 0);
    pointer-events: none;
    -webkit-transition: opacity 0.8s ease;
    transition: opacity 0.8s ease;
  }
  @media (prefers-reduced-motion: reduce) {
    :host::after {
      -webkit-transition: none;
      transition: none;
    }
  }
`;
