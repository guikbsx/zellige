// The measures are those of the mockups, on a page of 480 × 480. Chrome 67 has
// no `gap` outside grids, `inset`, `min()` or `aspect-ratio` (research.md, R12).
import { css } from 'lit';

import { alertStyles } from './alert';
import { sleepStyles } from './sleep';

export const wallStyles = css`
  :host {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    display: block;
    overflow: hidden;
    background: var(--paper);
    color: var(--ink);
    font-family: Onest, system-ui, Roboto, sans-serif;
    -webkit-user-select: none;
    user-select: none;
    -webkit-tap-highlight-color: transparent;
    -webkit-touch-callout: none;
  }
  .stage {
    touch-action: none;
    position: absolute;
    left: 50%;
    top: 50%;
    width: 480px;
    height: 480px;
    margin: -240px 0 0 -240px;
    overflow: hidden;
    background:
      radial-gradient(60% 55% at 15% 0%, var(--tint-a), transparent 70%),
      radial-gradient(55% 55% at 100% 100%, var(--tint-b), transparent 70%), var(--paper);
  }
  .track {
    position: absolute;
    left: 0;
    top: 0;
    width: 480px;
    height: 480px;
  }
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
  .measure .pad {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    margin-right: 6px;
    border-radius: 50%;
    background: var(--line);
    color: var(--ink);
  }
  .measure .pad.warm {
    background: var(--accent);
    color: var(--on-accent);
  }
  .measure .pad.cool {
    background: #c9ceff;
    color: #111210;
  }
  .measure svg {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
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
  header[data-fit='flat'] .side > * + * {
    margin-left: 6px;
  }
  header[data-fit='flat'] .measure .pad {
    width: auto;
    height: auto;
    margin-right: 3px;
    background: none;
    color: var(--sub);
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
  .grid {
    position: absolute;
    left: 17px;
    top: 97px;
    display: grid;
    grid-template-columns: repeat(4, 104px);
    grid-template-rows: repeat(3, 104px);
    grid-gap: 10px;
  }
  /* The last state stays, greyed and out of reach, under the card. */
  .stage.offline .grid,
  .stage.offline header,
  .stage.offline zellige-sheet {
    opacity: 0.45;
    pointer-events: none;
  }
  .lost {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 3;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .lost .card {
    display: flex;
    flex-direction: column;
    align-items: center;
    box-sizing: border-box;
    width: 310px;
    padding: 26px 24px 24px;
    border-radius: 28px;
    background: var(--tile);
    text-align: center;
    box-shadow: 0 12px 36px rgba(0, 0, 0, 0.14);
  }
  .lost .badge {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    margin-bottom: 14px;
    border-radius: 50%;
    background: var(--paper);
  }
  .lost strong {
    margin-bottom: 8px;
    font-size: 20px;
    font-weight: 600;
    letter-spacing: -0.4px;
  }
  .lost .card > span {
    font-size: 13.5px;
    line-height: 1.4;
    color: var(--sub);
  }
  .lost svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .retry {
    display: flex;
    align-items: center;
    margin: 18px 0 0;
    padding: 0 22px;
    height: 46px;
    border: 0;
    border-radius: 999px;
    background: var(--ink);
    color: var(--tile);
    font: inherit;
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
  }
  .retry svg {
    width: 18px;
    height: 18px;
    margin-right: 8px;
  }
  .list {
    position: absolute;
    left: 17px;
    top: 97px;
    width: 446px;
    bottom: 17px;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-y;
  }
  .list::-webkit-scrollbar {
    display: none;
  }
  .choice {
    display: flex;
    align-items: center;
    justify-content: space-between;
    box-sizing: border-box;
    width: 100%;
    height: 64px;
    margin: 0 0 10px;
    padding: 0 22px;
    border: 0;
    border-radius: 22px;
    background: var(--tile);
    color: inherit;
    font: inherit;
    font-size: 19px;
    font-weight: 500;
    letter-spacing: -0.3px;
    text-align: left;
    cursor: pointer;
  }
  .choice:active {
    background: var(--paper);
  }
  .choice.current {
    background: var(--accent);
    color: var(--on-accent);
  }
  .choice .label {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .choice svg {
    flex: none;
    width: 22px;
    height: 22px;
    margin-left: 12px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
    opacity: 0.6;
  }
  .choice.current svg {
    opacity: 1;
  }
  .waiting {
    position: absolute;
    left: 40px;
    right: 40px;
    top: 50%;
    transform: translateY(-50%);
    margin: 0;
    text-align: center;
    font-size: 19px;
    line-height: 1.4;
    color: var(--sub);
  }
  ${alertStyles}
  ${sleepStyles}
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
    border-radius: 20px;
    background: var(--tile);
    transition:
      transform 0.45s cubic-bezier(0.34, 1.7, 0.45, 1),
      border-color 0.2s;
  }
  .tile.large {
    border-radius: 24px;
  }
  .tile.pressed {
    border-color: var(--line);
    transform: scale(0.95);
    transition:
      transform 0.2s ease-out,
      border-color 0.2s;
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
  .small .face {
    padding: 11px;
  }
  .medium .face {
    padding: 11px 14px 11px 11px;
  }
  .left {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: flex-start;
    min-width: 0;
    max-width: 100%;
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
    font-size: 13px;
    font-weight: 600;
    line-height: 1.2;
  }
  .word {
    margin-top: 1px;
    font-size: 11.5px;
    color: var(--sub);
  }
  .medium .name {
    font-size: 13.5px;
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
    width: 36px;
    height: 36px;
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
  .tile.plain.small .word {
    display: none;
  }
  .tile.alert .word,
  .tile.alert .fill.lit .word {
    color: var(--warn);
  }
  .circle.go {
    border-color: var(--ink);
    background-color: var(--ink);
    color: var(--tile);
  }
  .tile.poked .circle {
    transform: scale(0.84);
    transition: transform 0.12s ease-out;
  }
  svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  /* --fit is the part of its size that fit.ts leaves to a figure with little room. */
  .figure {
    align-self: flex-end;
    flex: none;
    margin-left: 8px;
    white-space: nowrap;
    font-size: calc(44px * var(--fit, 1));
    font-weight: 600;
    line-height: 0.86;
    letter-spacing: calc(-2px * var(--fit, 1));
  }
  .figure small {
    font-size: calc(19px * var(--fit, 1));
    font-weight: 500;
    letter-spacing: 0;
    color: var(--sub);
  }

  /* A large tile is drawn twice: once on the tile, once on the fill, in the
     colours that read on it. */
  .layer {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 216px;
  }
  .head {
    position: absolute;
    left: 13px;
    right: 14px;
    top: 13px;
    display: flex;
    align-items: center;
  }
  .head .circle {
    width: 38px;
    height: 38px;
    margin-right: 10px;
  }
  .head .name {
    font-size: 15px;
  }
  .head .word {
    font-size: 12.5px;
  }
  .what {
    position: absolute;
    right: 15px;
    bottom: 17px;
    font-size: 12px;
    font-weight: 600;
  }
  /* The figures sit as far from the bottom as the circle does from the top. */
  .layer .figure {
    position: absolute;
    left: 14px;
    bottom: 16px;
    margin: 0;
    font-size: calc(68px * var(--fit, 1));
    line-height: 0.8;
    letter-spacing: calc(-3.5px * var(--fit, 1));
  }
  .layer .figure small {
    font-size: calc(25px * var(--fit, 1));
    color: inherit;
  }
  .layer.off .figure {
    color: var(--off-num);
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
    height: 216px;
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
  .fill.lit .word {
    color: var(--on-accent-sub);
  }
  .fill.lit .circle.on {
    border: 1.5px solid var(--on-accent);
    background-color: transparent;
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
    top: 7px;
    left: 7px;
    width: 44px;
    height: 44px;
    border-radius: 50%;
  }
  .large .hit {
    top: 10px;
    left: 10px;
  }
  .hit.none {
    display: none;
  }
  button:focus {
    outline: 2px solid var(--ink);
    outline-offset: -3px;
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
