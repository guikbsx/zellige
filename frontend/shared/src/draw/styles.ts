// The measures are those of the mockups, on a page of 480 × 480. Chrome 67 has
// no `gap` outside grids, `inset`, `min()` or `aspect-ratio` (research.md, R12).
import { css } from 'lit';
import { dialStyles } from './dial';
import { sceneStyles } from './scene';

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
    margin-right: auto;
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
    margin-left: 12px;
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
  /* The arrow back and the way to « Maison »: the same round button at each end. */
  .round {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 38px;
    height: 38px;
    margin: 0;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 50%;
    background: var(--tile);
    color: inherit;
    cursor: pointer;
    touch-action: manipulation;
  }
  .round svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .round.pressed {
    transform: scale(0.92);
  }
  header .round.back {
    align-self: center;
    margin: 0 10px 0 -2px;
  }
  header .side .round {
    align-self: center;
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
  header[data-fit]:not([data-fit='small']) .side > * + * {
    margin-left: 6px;
  }
  header[data-fit='bare'] .side > .badge,
  header[data-fit='least'] .side > .badge,
  header[data-fit='least'] .measure:not(.warning) ~ .measure:not(.warning) {
    display: none;
  }
  /* The page of a room: a large name, what it measures and the time, on one line of 40. */
  header.room {
    left: 19px;
    right: 19px;
    top: 28px;
    align-items: flex-start;
  }
  header.room h1 {
    margin: 0;
    font-size: 32px;
    font-weight: 700;
    letter-spacing: -0.64px;
    line-height: 40px;
  }
  header.room .state {
    min-height: 0;
    margin-top: 2px;
  }
  header.room .side {
    height: 40px;
  }
  header.room .side > * + * {
    margin-left: 14px;
  }
  header.room .pill.weather {
    padding: 0;
    background: none;
    font-size: 23px;
  }
  header.room .pill.weather svg {
    vertical-align: -2px;
  }
  .aside {
    color: var(--sub);
    font-size: 16px;
    white-space: nowrap;
  }
  header.room .measure {
    font-size: 17px;
  }
  header.room .measure svg {
    width: 16px;
    height: 16px;
  }
  header.room .side > .clock {
    display: block;
    margin-left: 18px;
    padding: 0;
    background: none;
    color: var(--sub);
    font-size: 16px;
    font-weight: 500;
  }
  header.room[data-fit] h1 {
    font-size: 26px;
    letter-spacing: -0.5px;
  }
  header.room[data-fit]:not([data-fit='small']) .side > * + * {
    margin-left: 8px;
  }
  header.room[data-fit]:not([data-fit='small']) .measure,
  header.room[data-fit]:not([data-fit='small']) .side > .clock {
    font-size: 15px;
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
  .grid {
    position: absolute;
    left: 17px;
    top: 97px;
    display: grid;
    grid-template-columns: repeat(4, 104px);
    grid-template-rows: repeat(3, 104px);
    grid-gap: 10px;
  }
  /* The bar between the name and the tiles (specs/006, specs/008): capsules that scroll
     sideways, the header closed up and the dots lower, so that the tiles keep theirs. */
  .row {
    position: absolute;
    left: 0;
    right: 0;
    top: 61px;
    display: flex;
    overflow-x: auto;
    overflow-y: hidden;
    padding: 0 17px;
    touch-action: pan-x;
    scrollbar-width: none;
  }
  .row[style] {
    right: auto;
    padding: 0;
  }
  .row::-webkit-scrollbar {
    display: none;
  }
  .capsule {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    max-width: 240px;
    min-width: 58px;
    height: 46px;
    margin: 0 10px 0 0;
    padding: 0 16px;
    border: 1px solid var(--line);
    border-radius: 23px;
    background: var(--tile);
    color: var(--ink);
    font: inherit;
    font-size: 15px;
    font-weight: 600;
    transition: transform 0.2s;
  }
  .capsule:last-child {
    margin-right: 0;
  }
  button.capsule {
    cursor: pointer;
    touch-action: manipulation;
  }
  .capsule.pressed {
    transform: scale(0.95);
  }
  .capsule.unavailable {
    opacity: 0.45;
  }
  .capsule.alert {
    color: var(--warn);
  }
  .capsule svg {
    flex: none;
    width: 19px;
    height: 19px;
    margin-right: 8px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .capsule span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .capsule svg:only-child {
    margin: 0;
  }
  .capsule.short {
    max-width: 184px;
  }
  .capsule small {
    margin-left: 7px;
    opacity: 0.75;
    white-space: nowrap;
  }
  .who {
    display: flex;
  }
  .who b {
    box-sizing: border-box;
    width: 30px;
    height: 30px;
    margin-left: -7px;
    border: 2px solid var(--tile);
    border-radius: 15px;
    background: var(--accent);
    color: var(--on-accent);
    font-size: 13px;
    font-weight: 700;
    line-height: 26px;
    text-align: center;
  }
  .who b:first-child {
    margin-left: 0;
  }
  .capsule.urgent {
    border-color: #ee7462;
    background: #ee7462;
    color: #111210;
  }
  .capsule.ring {
    border-color: var(--ink);
    background: var(--ink);
    color: var(--paper);
  }
  .capsule.timer {
    border-color: var(--ink);
    font-variant-numeric: tabular-nums;
  }
  .capsule.open {
    border-color: var(--warn);
  }
  .rowed header,
  .rowed header.room {
    top: 13px;
  }
  .rowed header h1 {
    font-size: 32px;
  }
  .rowed header[data-fit] h1,
  .rowed header.room[data-fit] h1 {
    font-size: 26px;
  }
  .rowed .dots {
    bottom: 9px;
  }
  @media (prefers-reduced-motion: reduce) {
    .capsule {
      transition: none;
    }
    .capsule.pressed,
    .round.pressed {
      transform: none;
    }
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
    /* A word longer than the tile is broken, not cut at its edge. */
    hyphens: auto;
    -webkit-hyphens: auto;
    word-break: break-word;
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
  /* A fan that runs turns (specs/008, FR-013). */
  .circle.spin svg {
    animation: spin 2s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .circle.spin svg {
      animation: none;
    }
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

  /* A state is written whether on or off: the name of what is off stays in ink. */
  .tile.written.off .name {
    color: inherit;
  }
  .tile.written.plain.small .word {
    display: block;
  }
  .tile.quiet.written .word {
    display: none;
  }
  .foot {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
  }
  .cue {
    flex: none;
    margin-left: 8px;
    font-size: 14px;
    font-weight: 700;
  }
  /* A switch that only tells: the whole tile is what is touched. */
  .flip {
    position: relative;
    flex: none;
    width: 76px;
    height: 40px;
    border-radius: 20px;
    background: var(--line);
  }
  .flip::after {
    content: '';
    position: absolute;
    top: 4px;
    left: 4px;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--sub);
    transition: transform 0.45s cubic-bezier(0.34, 1.7, 0.45, 1);
  }
  .flip.on {
    background: var(--accent);
  }
  .flip.on::after {
    background: var(--on-accent);
    transform: translateX(36px);
  }
  .tile.lit .flip.on {
    background: var(--on-accent);
  }
  .tile.lit .flip.on::after {
    background: var(--accent);
  }
  .rec {
    position: absolute;
    top: 14px;
    right: 14px;
    width: 14px;
    height: 14px;
    border-radius: 7px;
    background: currentColor;
  }
  .ring-busy {
    box-sizing: border-box;
    width: 36px;
    height: 36px;
    margin: 2px 4px 0 0;
    border: 4px solid var(--on-accent-sub);
    border-top-color: var(--on-accent);
    border-radius: 50%;
    animation: spin 1.4s linear infinite;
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
    background: repeating-linear-gradient(
      -55deg,
      var(--hatch-a) 0,
      var(--hatch-a) 7px,
      var(--hatch-b) 7px,
      var(--hatch-b) 9px
    );
  }
  .fill.lit {
    color: var(--on-accent);
  }
  .fill.lit .hatch {
    background: repeating-linear-gradient(
      -55deg,
      var(--accent) 0,
      var(--accent) 7px,
      var(--accent-stripe) 7px,
      var(--accent-stripe) 9px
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

  /* Wide, the name beside the circle (specs/008, FR-007). */
  .beside .top {
    justify-content: flex-start;
  }
  .beside .top .circle {
    margin-right: 10px;
  }
  .medium.beside .label,
  .medium.beside.moves .label {
    max-width: none;
    min-width: 0;
    flex: 1;
  }
  .medium.beside .name,
  .medium.beside.moves .name {
    display: block;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .medium.beside.moves .word {
    display: block;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .medium.beside .word {
    display: block;
  }
  .medium.beside.quiet .word,
  .medium.beside.bold .word,
  .medium.beside.asks .word:empty {
    display: none;
  }
  .medium.beside.moves .word {
    display: block;
  }
  .beside .chevron {
    display: none;
  }
  .ask {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 12px;
    font-weight: 600;
    color: var(--sub);
  }
  .ask .chevron {
    display: block;
    position: static;
  }
  .ask.strong {
    display: block;
    overflow: hidden;
    font-size: 17px;
    font-weight: 700;
    color: inherit;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .ask .over {
    display: block;
    font-size: 12px;
    font-weight: 600;
    opacity: 0.7;
  }
  .tile.dim .figure,
  .tile.dim .ask.strong {
    color: var(--sub);
  }
  .badge {
    min-width: 24px;
    padding: 0 6px;
    border-radius: 12px;
    background: var(--accent);
    color: var(--on-accent);
    font-size: 13px;
    font-weight: 700;
    line-height: 24px;
    text-align: center;
  }
  .tile.sky .circle {
    width: 48px;
    height: 48px;
    border: 0;
  }
  .tile.sky .circle svg {
    width: 40px;
    height: 40px;
  }
  .tile.sky.small .face {
    align-items: center;
    text-align: center;
  }
  .tile.lit .ask,
  .tile.danger .ask {
    color: inherit;
  }
  /* Filled with the warning colour, in the ink that reads on it. */
  .tile.danger,
  .tile.danger.lit {
    border-color: #ff7b66;
    background: #ff7b66;
    color: #111210;
  }
  .tile.danger .word,
  .tile.danger .name,
  .tile.danger.lit .word {
    background: none;
    padding: 0;
    color: #111210;
  }
  .tile.danger .circle,
  .tile.danger .circle.on {
    border-color: #111210;
    background: #111210;
    color: #ff7b66;
  }

  /* What opens: its picture fills the tile, its name over it (specs/008, FR-010). */
  .window {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
  }
  .window.framed {
    top: 62px;
    right: 8px;
    bottom: 8px;
    left: 8px;
    overflow: hidden;
    border-radius: 12px;
  }
  .tall .window.framed {
    top: 86px;
    bottom: 34px;
  }
  .scenic .head {
    color: var(--on-accent);
  }
  .scenic .head .word {
    color: inherit;
  }
  .scenic .head .circle {
    background: var(--on-accent);
    border-color: var(--on-accent);
    color: var(--accent);
  }
  .scenic .head.bare .label {
    padding: 2px 8px;
    border-radius: 10px;
    background: rgba(17, 18, 16, 0.75);
    color: #f4f4ee;
  }
  .scenic .window.framed ~ .head {
    color: inherit;
  }
  .scenic .window.framed ~ .head .word {
    color: var(--sub);
  }
  .scenic .window.framed ~ .head .circle {
    border-color: var(--line);
    background: none;
    color: inherit;
  }
  .scenic .window.framed ~ .head .circle.on {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
  }
  .count {
    position: absolute;
    left: 16px;
    bottom: 14px;
    color: #f4f4ee;
    text-shadow: 0 1px 6px rgba(0, 0, 0, 0.6);
  }
  /* Closed, what covers the picture carries its own ink, not that of what is off. */
  .scenic .window:not(.framed) ~ .head:not(.bare) .name,
  .scenic .window:not(.framed) ~ .count .figure {
    color: inherit;
  }
  .count.framed {
    left: 12px;
    bottom: 10px;
    color: inherit;
    text-shadow: none;
  }
  .large .count.framed {
    display: none;
  }
  .count .figure,
  .tag .figure {
    margin: 0;
    font-size: calc(52px * var(--fit, 1));
    line-height: 0.9;
  }
  .count .figure small,
  .tag .figure small {
    font-size: calc(22px * var(--fit, 1));
    color: inherit;
  }
  .count.framed .figure,
  .count.framed .state {
    font-size: 17px;
    font-weight: 700;
  }
  .tag {
    position: absolute;
    right: 8px;
    bottom: 8px;
    left: 8px;
    padding: 6px 8px;
    border-radius: 14px;
    background: rgba(17, 18, 16, 0.78);
    color: #f4f4ee;
  }
  .tag .label .word {
    display: none;
  }
  .tag .name {
    font-size: 13px;
  }
  .tag .figure {
    display: block;
    font-size: 24px;
    line-height: 1.1;
  }
  .tag .figure small {
    font-size: 14px;
  }
  .scenic .chevron {
    z-index: 1;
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

  /* The tall tile: a narrow gauge, the name under the round icon, the handle still on the
     right (specs/006). */
  .tall .head {
    flex-direction: column;
    align-items: flex-start;
    left: 12px;
    right: 8px;
    top: 13px;
  }
  .tall .head .circle {
    margin: 0 0 6px;
  }
  .tall .head .name {
    font-size: 14px;
  }
  /* What the gauge says already is not written; only that it waits, failed, or is wrong. */
  .tall .head .word {
    display: none;
  }
  .tall.telling .head .word {
    display: block;
  }
  .tall .layer .figure {
    left: 12px;
    bottom: 13px;
    font-size: calc(30px * var(--fit, 1));
  }
  .tall .layer .figure small {
    font-size: calc(16px * var(--fit, 1));
  }
  .tall .handle {
    right: 10px;
    width: 28px;
  }
  .tall .hit {
    top: 11px;
    left: 10px;
  }
  .tall .chevron {
    right: 8px;
  }

  /* The round buttons of a wide tile, beside its name (specs/006). Each is 38 px in a touch
     of 44. */
  .buttons {
    position: absolute;
    right: 6px;
    bottom: 6px;
    display: flex;
  }
  .move {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
  }
  button.move {
    position: static;
    border-radius: 50%;
    color: inherit;
  }
  .ring {
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 38px;
    height: 38px;
    border: 1px solid var(--line);
    border-radius: 50%;
    transition: transform 0.45s cubic-bezier(0.34, 1.7, 0.45, 1);
  }
  .ring svg {
    width: 19px;
    height: 19px;
  }
  .tile.lit .ring {
    border-color: var(--on-accent);
    background: var(--on-accent);
    color: var(--accent);
  }
  .move.pressed .ring {
    transform: scale(0.86);
    transition: transform 0.12s ease-out;
  }
  .move[aria-disabled='true'] .ring {
    opacity: 0.35;
  }
  .medium.moves .label {
    max-width: 112px;
  }
  .medium.moves-3 .label {
    max-width: 68px;
  }
  .medium.moves .name {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    white-space: normal;
  }
  .medium.moves .word {
    display: none;
  }
  .medium.moves.telling .word {
    display: block;
    white-space: normal;
  }
  /* The buttons over the fill of a large tile. */
  .low .buttons {
    right: auto;
    bottom: 10px;
    left: 10px;
  }
  .low:not(.off) .ring {
    border-color: var(--on-accent);
    background: var(--on-accent);
    color: var(--accent);
  }
  /* Keys at the top right, and the state written under the name (specs/008). */
  .keys .buttons {
    top: 9px;
    right: 8px;
    bottom: auto;
  }
  .keys button.move,
  .keys .move {
    width: 50px;
    border-radius: 14px;
  }
  .keys .ring {
    width: 46px;
    height: 42px;
    border-radius: 14px;
    font-size: 18px;
    font-weight: 700;
  }
  .tile.lit.keys .ring {
    border-color: rgba(0, 0, 0, 0.18);
    background: rgba(0, 0, 0, 0.1);
    color: inherit;
  }
  .medium.moves.keys .label {
    max-width: 100%;
  }
  .medium.moves.keys.written:not(.quiet) .word {
    display: block;
  }

  /* What the device measures, across its gauge. */
  .level {
    position: absolute;
    left: 0;
    right: 0;
    border-top: 2px dashed var(--ink);
    pointer-events: none;
  }
  .tile.off .figure {
    color: var(--sub);
  }
  /* A heating: the dial and its name below, « less » and « more » inside the arc. */
  .dialled.large .face .name {
    position: absolute;
    left: 12px;
    right: 12px;
    bottom: 13px;
    text-align: center;
  }
  .dialled .buttons {
    top: 142px;
    right: auto;
    bottom: auto;
    left: 50%;
    margin-left: -48px;
  }
  .dialled .move + .move {
    margin-left: 8px;
  }
  .ends {
    position: absolute;
    top: 70px;
    left: 40px;
    right: 40px;
    display: flex;
    height: 46px;
  }
  .ends button {
    position: static;
    flex: 1;
  }
  .dialled.tall .head .word {
    display: block;
    white-space: normal;
  }

  /* In a view that scrolls, a finger that moves scrolls it (specs/006, FR-023). */
  :host([scrolls]) button {
    touch-action: pan-y;
  }

  @media (prefers-reduced-motion: reduce) {
    .ring-busy {
      animation: none;
    }
    .flip::after,
    .tile,
    .circle,
    .fill,
    .ring {
      transition: none;
    }
    .tile.pressed,
    .tile.poked .circle,
    .move.pressed .ring {
      transform: none;
      transition: none;
    }
  }
  ${dialStyles}
  ${sceneStyles}
`;
