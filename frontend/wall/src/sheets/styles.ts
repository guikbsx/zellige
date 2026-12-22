// The measures are those of the mockups. As in styles.ts, nothing Chrome 67
// lacks (research.md, R12).
import { css } from 'lit';

export const sheetStyles = css`
  :host {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 1;
    display: block;
  }
  .veil,
  .sheet,
  .backdrop,
  .content {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
  }
  /* What is left of a page bigger than the full screen: dimmed, and it takes the touches. */
  .veil {
    background: rgba(0, 0, 0, 0.35);
  }
  .sheet {
    overflow: hidden;
    background: var(--tile);
  }
  .backdrop {
    background:
      radial-gradient(60% 55% at 15% 0%, var(--tint-a), transparent 70%),
      radial-gradient(55% 55% at 100% 100%, var(--tint-b), transparent 70%), var(--paper);
  }
  .content {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    padding: 18px;
  }
  header {
    display: flex;
    flex: none;
    align-items: center;
    margin-bottom: 14px;
  }
  .titles {
    flex: 1;
    min-width: 0;
    margin: 0 12px;
  }
  h1,
  .state {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  h1 {
    margin: 0 0 2px;
    font-size: 22px;
    font-weight: 600;
    letter-spacing: -0.5px;
    line-height: 1.1;
  }
  .state {
    font-size: 12.5px;
    color: var(--sub);
  }
  button {
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    touch-action: none;
  }
  button:focus,
  .slide:focus {
    outline: 2px solid var(--ink);
    outline-offset: -3px;
  }
  button.pressed {
    opacity: 0.7;
  }
  svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .round {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 44px;
    height: 44px;
    border: 1px solid var(--edge);
    border-radius: 50%;
    background: var(--tile);
  }
  .on {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
  }
  .body {
    display: flex;
    flex: 1;
    min-height: 0;
  }

  /* The gauge is drawn twice, like a large tile: on the card and on the fill. */
  .gauge {
    position: relative;
    flex: none;
    box-sizing: border-box;
    width: 250px;
    margin-right: 14px;
    overflow: hidden;
    border: 1px solid var(--edge);
    border-radius: 28px;
    background: var(--tile);
  }
  .face,
  .slide {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
  }
  .layer {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 384px;
  }
  .legend {
    position: absolute;
    left: 16px;
    top: 18px;
  }
  .over,
  .note {
    display: block;
  }
  .over {
    font-size: 11.5px;
    font-weight: 600;
    letter-spacing: 0.8px;
    text-transform: uppercase;
    color: var(--sub);
  }
  .note {
    margin-top: 3px;
    font-size: 12.5px;
    color: var(--sub);
  }
  .steps {
    position: absolute;
    right: 14px;
    top: 14px;
    display: flex;
  }
  .steps .round {
    margin-left: 8px;
    border-color: var(--line);
    background: transparent;
  }
  .layer .figure {
    position: absolute;
    left: 16px;
    bottom: 20px;
    white-space: nowrap;
    font-size: 88px;
    font-weight: 600;
    line-height: 0.8;
    letter-spacing: -4.5px;
  }
  .layer .figure small {
    font-size: 32px;
    font-weight: 500;
    letter-spacing: 0;
  }
  .layer.off .figure {
    color: var(--off-num);
  }
  .fill {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    overflow: hidden;
    transition: color 0.4s;
  }
  .hatch {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 384px;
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
  .fill.lit .over,
  .fill.lit .note {
    color: var(--on-accent-sub);
  }
  .fill.lit .steps .round {
    border-color: var(--on-accent);
  }
  .handle {
    position: absolute;
    right: 20px;
    width: 48px;
    height: 5px;
    border-radius: 3px;
    background: var(--ink);
    opacity: 0.32;
  }
  .fill.lit + .handle {
    background: var(--on-accent);
    opacity: 1;
  }
  .slide {
    cursor: ns-resize;
    touch-action: none;
  }
  .step {
    position: absolute;
    top: 14px;
    width: 44px;
    height: 44px;
    border-radius: 50%;
  }
  .step.pressed {
    background: var(--line);
    opacity: 0.4;
  }
  .lower {
    right: 66px;
  }
  .raise {
    right: 14px;
  }

  .side {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .card {
    flex: none;
    box-sizing: border-box;
    margin-bottom: 14px;
    padding: 13px 14px;
    border: 1px solid var(--edge);
    border-radius: 20px;
    background: var(--tile);
  }
  .card:last-child {
    margin-bottom: 0;
  }
  .card.grow {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }
  /* Longer than the card, the list scrolls. */
  .list {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
  }
  .pill {
    display: block;
    flex: 1 0 40px;
    margin-top: 10px;
    border-radius: 999px;
    background: var(--paper);
    text-align: center;
    font-size: 15px;
    font-weight: 600;
    touch-action: pan-y;
  }
  .pill.on {
    background: var(--accent);
  }
  .pill + .over {
    margin-top: 16px;
  }
  .dots {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    grid-gap: 10px 0;
    justify-items: center;
    margin-top: 12px;
  }
  .dot {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 44px;
    min-height: 44px;
    font-size: 11.5px;
    font-weight: 500;
    color: var(--sub);
  }
  .swatch {
    display: block;
    box-sizing: border-box;
    width: 34px;
    height: 34px;
    margin: 0 0 7px;
    border: 1px solid rgba(0, 0, 0, 0.12);
    border-radius: 50%;
  }
  .dot[aria-pressed='true'] {
    color: var(--ink);
  }
  .dot[aria-pressed='true'] .swatch {
    box-shadow:
      0 0 0 2px var(--tile),
      0 0 0 4px var(--ink);
  }
  .moves {
    display: flex;
    justify-content: space-between;
    margin-top: 10px;
  }
  .round.ink {
    border-color: var(--ink);
    background: var(--ink);
    color: var(--tile);
  }
  /* A list the device keeps: things to tick, events, days. It scrolls. */
  .rows {
    flex: 1;
    min-height: 0;
    margin-top: 4px;
    overflow-y: auto;
  }
  .row {
    display: flex;
    align-items: center;
    box-sizing: border-box;
    width: 100%;
    min-height: 52px;
    padding: 6px 0;
    border-top: 1px solid var(--edge);
    font-size: 17px;
    font-weight: 600;
    text-align: left;
  }
  .row:first-child {
    border-top: 0;
  }
  .row .label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .row .when {
    flex: none;
    margin-left: 10px;
    color: var(--sub);
    font-size: 15px;
    font-weight: 500;
  }
  .row .mark {
    display: flex;
    flex: none;
    margin-right: 12px;
  }
  .row .mark svg {
    width: 28px;
    height: 28px;
  }
  .row.done .label {
    color: var(--sub);
    text-decoration: line-through;
  }
  .box {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 28px;
    height: 28px;
    margin-right: 14px;
    border: 2px solid var(--sub);
    border-radius: 9px;
  }
  .row.done .box {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
  }
  .box svg {
    width: 18px;
    height: 18px;
  }
  .empty {
    display: block;
    padding: 18px 0;
    color: var(--sub);
    font-size: 16px;
  }
  /* The picture a device makes, whole, whatever its proportions. */
  .picture {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-width: 0;
    overflow: hidden;
    border: 1px solid var(--edge);
    border-radius: 28px;
    background: var(--tile);
  }
  .picture img {
    display: block;
    max-width: 100%;
    max-height: 100%;
  }
  .help p {
    margin: 0 0 12px;
    font-size: 14px;
    line-height: 1.35;
  }
  .help p + p {
    color: var(--sub);
  }
  .big {
    display: block;
    margin: 8px 0 3px;
    font-size: 30px;
    font-weight: 600;
    letter-spacing: -1px;
    line-height: 1;
  }
  .power {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    margin: 0;
    border-radius: 28px;
    font-size: 19px;
    font-weight: 600;
  }
  .power svg {
    width: 64px;
    height: 64px;
    margin-bottom: 14px;
  }

  @media (prefers-reduced-motion: reduce) {
    .fill {
      transition: none;
    }
  }
`;

/* The gauge to push, drawn once, in its own element. */
export const pushStyles = css`
  :host {
    position: relative;
    display: block;
    flex: none;
    box-sizing: border-box;
    width: 250px;
    margin-right: 14px;
    overflow: hidden;
    border: 1px solid var(--edge);
    border-radius: 28px;
    background: var(--tile);
  }
  .face,
  .slide {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
  }
  .slide {
    cursor: ns-resize;
    touch-action: none;
  }
  .slide:focus {
    outline: 2px solid var(--ink);
    outline-offset: -3px;
  }
  .target {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    display: flex;
    align-items: center;
    box-sizing: border-box;
    height: 96px;
    padding: 0 16px;
    border-bottom: 2px dashed var(--line);
  }
  .round {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 44px;
    height: 44px;
    margin-right: 12px;
    border: 1px solid var(--line);
    border-radius: 50%;
    background: var(--tile);
    transition:
      background-color 0.25s,
      color 0.25s;
  }
  .reached .round {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
  }
  svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .over,
  .what {
    display: block;
  }
  .over {
    font-size: 11.5px;
    font-weight: 600;
    letter-spacing: 0.8px;
    text-transform: uppercase;
    color: var(--sub);
  }
  .what {
    margin-top: 2px;
    font-size: 17px;
    font-weight: 600;
    letter-spacing: -0.3px;
  }
  .chevrons {
    position: absolute;
    left: 0;
    right: 0;
    top: 150px;
    text-align: center;
    color: var(--sub);
  }
  .chevrons svg {
    display: block;
    width: 22px;
    height: 14px;
    margin: 0 auto 6px;
  }
  .fill {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    overflow: hidden;
    background: repeating-linear-gradient(
      -55deg,
      var(--accent) 0 7px,
      var(--accent-stripe) 7px 9px
    );
    color: var(--on-accent);
  }
  .legend {
    position: absolute;
    left: 16px;
    bottom: 18px;
  }
  .legend strong {
    display: block;
    font-size: 22px;
    font-weight: 600;
    letter-spacing: -0.6px;
  }
  .legend small {
    display: block;
    margin-top: 3px;
    font-size: 12.5px;
    color: var(--on-accent-sub);
  }
  .handle {
    position: absolute;
    right: 20px;
    width: 48px;
    height: 5px;
    border-radius: 3px;
    background: var(--on-accent);
  }
  @media (prefers-reduced-motion: reduce) {
    .round {
      transition: none;
    }
  }
`;

/* The keypad of an alarm. */
export const keypadStyles = css`
  :host {
    display: flex;
    flex: 1;
    min-width: 0;
    min-height: 0;
  }
  .grid {
    display: grid;
    flex: 1.45;
    grid-template-columns: repeat(3, 1fr);
    grid-template-rows: repeat(4, 1fr);
    grid-gap: 10px;
    min-width: 0;
    margin-right: 14px;
  }
  button {
    margin: 0;
    padding: 0;
    border: 1px solid var(--edge);
    border-radius: 22px;
    background: var(--tile);
    color: inherit;
    font: inherit;
    font-size: 28px;
    font-weight: 600;
    cursor: pointer;
    touch-action: none;
  }
  button:focus {
    outline: 2px solid var(--ink);
    outline-offset: -3px;
  }
  button.pressed {
    opacity: 0.7;
  }
  button.enter {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
  }
  button[disabled] {
    visibility: hidden;
  }
  svg {
    width: 24px;
    height: 24px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .side {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .code {
    flex: none;
    box-sizing: border-box;
    margin-bottom: 14px;
    padding: 13px 14px;
    border: 1px solid var(--edge);
    border-radius: 20px;
    background: var(--tile);
  }
  .over {
    display: block;
    font-size: 11.5px;
    font-weight: 600;
    letter-spacing: 0.8px;
    text-transform: uppercase;
    color: var(--sub);
  }
  .field {
    display: block;
    box-sizing: border-box;
    width: 100%;
    height: 44px;
    margin: 10px 0 8px;
    padding: 0 16px;
    overflow: hidden;
    border: 0;
    border-radius: 999px;
    background: var(--paper);
    color: inherit;
    font: inherit;
    font-size: 22px;
    line-height: 44px;
    letter-spacing: 3px;
    white-space: nowrap;
  }
  .note {
    display: block;
    font-size: 12.5px;
    line-height: 1.3;
    color: var(--sub);
  }
  .note.warn {
    color: var(--warn);
  }
  .field.asking {
    box-shadow: 0 0 0 2px var(--warn);
  }
`;
