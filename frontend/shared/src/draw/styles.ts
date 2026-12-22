// The measures are those of the mockups, on a page of 480 × 480. Chrome 67 has
// no `gap` outside grids, `inset`, `min()` or `aspect-ratio` (research.md, R12).
import { css } from 'lit';

/**
 * What a page draws: its header, its grid and its dots. The page is drawn in the tree of
 * whatever holds it, so that holder adopts these styles (see page.ts).
 */
export const pageStyles = css`
  .page {
    position: absolute;
    top: 0;
    width: 480px;
    height: 480px;
  }
  .dots {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 15px;
    text-align: center;
    font-size: 0;
    line-height: 0;
  }
  .dot {
    display: inline-block;
    width: 6px;
    height: 6px;
    margin: 0 3px;
    border-radius: 3px;
    background: var(--line);
    vertical-align: middle;
  }
  .dot.on {
    width: 20px;
    background: var(--ink);
  }
  header {
    position: absolute;
    left: 20px;
    right: 20px;
    top: 18px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .title {
    min-width: 72px;
    margin-right: 12px;
  }
  h1 {
    margin: 0 0 4px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 34px;
    font-weight: 500;
    letter-spacing: -1.2px;
    line-height: 1.1;
  }
  .state {
    display: block;
    min-height: 16px;
    font-size: 12.5px;
    color: var(--sub);
  }
  .side {
    display: flex;
    flex: none;
    align-items: center;
  }
  .side > * + * {
    margin-left: 8px;
  }
  .clock,
  .pill {
    display: flex;
    align-items: center;
    flex: none;
    padding: 7px 12px;
    border: 0;
    border-radius: 999px;
    background: var(--tile);
    color: inherit;
    font: inherit;
    font-size: 15px;
    font-weight: 600;
  }
  .pill.back {
    cursor: pointer;
  }
  .pill.danger {
    min-width: 30px;
    height: 30px;
    box-sizing: border-box;
    justify-content: center;
    padding: 0 8px;
    background: #c62828;
    color: #ffffff;
    cursor: pointer;
  }
  .pill.danger svg {
    width: 17px;
    height: 17px;
  }
  .pill.danger svg + * {
    margin-left: 4px;
  }
  .measure {
    display: flex;
    align-items: center;
    flex: none;
    font-size: 15px;
    font-weight: 600;
  }
  .measure svg {
    width: 15px;
    height: 15px;
    margin-right: 4px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .measure.warning {
    color: var(--warn);
  }
  .badge {
    display: inline-block;
    white-space: nowrap;
    padding: 2px 9px;
    border-radius: 999px;
    background: var(--tile);
    color: var(--ink);
    font-weight: 600;
  }
  header[data-fit] h1 {
    font-size: 26px;
    letter-spacing: -0.8px;
  }
  header[data-fit='flat'] .side > * + *,
  header[data-fit='tight'] .side > * + * {
    margin-left: 6px;
  }
  /* The page of a room: a large name, the temperature and the time on its line. */
  header.room {
    top: 28px;
    align-items: baseline;
  }
  header.room h1 {
    margin: 0;
    font-size: 36px;
    font-weight: 700;
    letter-spacing: -0.7px;
  }
  header.room .state {
    min-height: 0;
    margin-top: 2px;
  }
  header.room .side {
    align-items: baseline;
  }
  header.room .side > * + * {
    margin-left: 16px;
  }
  header.room .pill.danger {
    align-self: center;
  }
  /* A block of text, so that what is read sits on the line of the name. */
  header.room .measure {
    display: block;
    font-size: 17px;
  }
  header.room .measure svg {
    display: inline-block;
    vertical-align: -2px;
  }
  header.room .measure.temperature {
    font-size: 24px;
  }
  header.room .clock {
    display: block;
    padding: 0;
    background: none;
    color: var(--sub);
    font-size: 17px;
    font-weight: 500;
  }
  header.room[data-fit] h1 {
    font-size: 28px;
    letter-spacing: -0.5px;
  }
  header.room[data-fit='flat'] .side > * + *,
  header.room[data-fit='tight'] .side > * + * {
    margin-left: 8px;
  }
  header.room[data-fit='flat'] .measure,
  header.room[data-fit='tight'] .measure,
  header.room[data-fit='flat'] .clock,
  header.room[data-fit='tight'] .clock {
    font-size: 15px;
  }
  header.room[data-fit='flat'] .measure.temperature,
  header.room[data-fit='tight'] .measure.temperature {
    font-size: 19px;
  }
  .pill svg {
    width: 18px;
    height: 18px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .pill.weather svg {
    margin-right: 6px;
  }
  .pill.back svg {
    margin: 0 4px 0 -4px;
  }
  /* The last step: the arrow alone, whose label still says where it goes. */
  header[data-fit='tight'] .back {
    font-size: 0;
  }
  header[data-fit='tight'] .back svg {
    margin: 0;
  }
  .grid {
    position: absolute;
    left: 17px;
    top: 97px;
    display: grid;
    grid-template-columns: repeat(4, 104px);
    grid-template-rows: repeat(3, 104px);
    grid-gap: 10px;
  }
`;

export const tileStyles = css`
  :host {
    display: block;
    min-width: 0;
  }
  .tile {
    position: relative;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    overflow: hidden;
    border: 1px solid var(--edge);
    border-radius: 22px;
    background: var(--tile);
    transition:
      transform 0.45s cubic-bezier(0.34, 1.7, 0.45, 1),
      border-color 0.2s,
      background-color 0.35s,
      color 0.35s;
  }
  .tile.pressed {
    border-color: var(--line);
    transform: scale(0.95);
    transition:
      transform 0.2s ease-out,
      border-color 0.2s,
      background-color 0.35s,
      color 0.35s;
  }
  /* Switched on: filled with the colour, written in the ink that reads on it. */
  .tile.lit {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
  }
  .tile.unavailable {
    opacity: 0.45;
  }
  .face {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    display: flex;
    justify-content: space-between;
  }
  .small .face,
  .medium .face {
    flex-direction: column;
    padding: 11px;
  }
  /* The circle, and on a medium tile the figure across from it; the name below, on the
     whole width. */
  .top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
  }
  .label {
    display: block;
    min-width: 0;
    max-width: 100%;
  }
  .name,
  .word {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name {
    font-size: 14px;
    font-weight: 600;
    line-height: 1.2;
  }
  .word {
    margin-top: 1px;
    font-size: 13px;
    color: var(--sub);
  }
  .medium .name {
    font-size: 15px;
  }
  /* A small tile has the room for a second line, not for more. */
  .small .name {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    white-space: normal;
  }
  .circle {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 40px;
    height: 40px;
    border: 1px solid var(--line);
    border-radius: 50%;
    transition:
      background-color 0.35s,
      border-color 0.35s,
      color 0.35s,
      transform 0.45s cubic-bezier(0.34, 1.7, 0.45, 1);
  }
  .circle.on {
    border-color: var(--accent);
    background-color: var(--accent);
    color: var(--on-accent);
  }
  /* On a filled tile the circle turns inside out. */
  .tile.lit .circle.on {
    border-color: var(--on-accent);
    background-color: var(--on-accent);
    color: var(--accent);
  }
  .tile.off .name {
    color: var(--sub);
  }
  .chevron {
    position: absolute;
    top: 12px;
    right: 12px;
    color: var(--sub);
  }
  .chevron svg {
    width: 16px;
    height: 16px;
  }
  .tile.plain.small .word,
  .tile.quiet .word {
    display: none;
  }
  .tile.lit .word,
  .tile.lit .chevron,
  .tile.lit .figure small {
    color: var(--on-accent-sub);
  }
  .tile.alert .word {
    color: var(--warn);
  }
  /* The warning colour would not read on every colour of a screen: a red label does. */
  .tile.lit.alert .word {
    display: inline-block;
    box-sizing: border-box;
    max-width: 100%;
    padding: 0 6px;
    border-radius: 6px;
    background: #c62828;
    color: #ffffff;
    vertical-align: top;
  }
  .tile.poked .circle {
    transform: scale(0.84);
    transition: transform 0.12s ease-out;
  }
  svg {
    width: 22px;
    height: 22px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  /* --fit is the part of its size that fit.ts leaves to a figure with little room. */
  .figure {
    flex: none;
    margin-left: 8px;
    white-space: nowrap;
    font-size: calc(36px * var(--fit, 1));
    font-weight: 700;
    line-height: 1;
    letter-spacing: calc(-1px * var(--fit, 1));
  }
  /* The chevron stands in the corner: the figure leaves it its room. */
  .tile.nav .figure {
    margin-right: 20px;
  }
  .figure small {
    font-size: calc(17px * var(--fit, 1));
    font-weight: 500;
    letter-spacing: 0;
    color: var(--sub);
  }

  /* The figure of a large tile is drawn twice: once on the tile, once on the fill,
     in the colours that read there. */
  /* --inner: a large tile stretched by the gutter of its page (geometry.ts). */
  .layer {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: var(--inner, 216px);
  }
  .head {
    position: absolute;
    left: 13px;
    right: 13px;
    top: 13px;
    display: flex;
    align-items: center;
  }
  .large.nav .head {
    right: 32px;
  }
  .head .circle {
    margin-right: 10px;
  }
  .head .name {
    font-size: 17px;
  }
  /* The figures sit as far from the bottom as the circle does from the top. */
  .layer .figure {
    position: absolute;
    left: 16px;
    bottom: 16px;
    margin: 0;
    font-size: calc(52px * var(--fit, 1));
    line-height: 0.8;
    letter-spacing: calc(-1.5px * var(--fit, 1));
  }
  .layer .figure small {
    font-size: calc(24px * var(--fit, 1));
    color: inherit;
  }
  .layer.off .figure {
    color: var(--off-num);
  }
  .tile.lit .layer .figure {
    color: inherit;
  }
  /* Too long even at the smallest size: two lines, then an ellipsis. */
  .figure.wrapped,
  .layer .figure.wrapped {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    white-space: normal;
    text-align: right;
    line-height: 1.05;
  }
  .fill {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    overflow: hidden;
    transition: color 0.4s;
  }
  /* Fixed in size and anchored at the bottom: the stripes stay still as the
     fill moves. */
  .hatch {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: var(--inner, 216px);
    background: repeating-linear-gradient(-55deg, var(--hatch-a) 0 7px, var(--hatch-b) 7px 9px);
  }
  .fill.lit {
    color: var(--on-accent);
  }
  .fill.lit .hatch {
    background: repeating-linear-gradient(
      -55deg,
      var(--accent) 0 7px,
      var(--accent-stripe) 7px 9px
    );
  }
  .handle {
    position: absolute;
    right: 16px;
    width: 40px;
    height: 5px;
    border-radius: 3px;
    background: var(--ink);
    opacity: 0.32;
  }
  .fill.lit + .handle {
    background: var(--on-accent);
    opacity: 1;
  }

  /* The buttons lie over the drawing, which only the eyes read. */
  button {
    position: absolute;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    touch-action: none;
  }
  .main {
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    border-radius: inherit;
  }
  .hit {
    top: 9px;
    left: 9px;
    width: 44px;
    height: 44px;
    border-radius: 50%;
  }
  .large .hit {
    top: 11px;
    left: 11px;
  }
  .hit.none {
    display: none;
  }
  button:focus {
    outline: 2px solid var(--ink);
    outline-offset: -3px;
  }
  .tile.lit button:focus {
    outline-color: var(--on-accent);
  }

  @media (prefers-reduced-motion: reduce) {
    .tile,
    .circle,
    .fill {
      transition: none;
    }
    .tile.pressed,
    .tile.poked .circle {
      transform: none;
      transition: none;
    }
  }
`;
