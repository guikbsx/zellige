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
    outline: none;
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
  .sheet.filled {
    background: var(--accent);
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
    padding: 19px 18px 18px;
  }
  /* The title at 19 from the top, the round buttons at 20. */
  header {
    display: flex;
    flex: none;
    align-items: flex-start;
    height: 46px;
    margin-bottom: 11px;
  }
  header .round {
    margin-top: 1px;
  }
  .titles {
    flex: 1;
    min-width: 0;
    margin: 0 14px;
  }
  h1,
  .state {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  h1 {
    margin: 0;
    font-size: 26px;
    font-weight: 700;
    letter-spacing: -0.5px;
    line-height: 30px;
  }
  .state {
    font-size: 13px;
    line-height: 16px;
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
    border: 1px solid var(--line);
    border-radius: 50%;
  }
  .on {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
  }
  /* The pages stand side by side, each as wide as the screen: the body takes the
     margins of the content, so that a page leaves and arrives at its edges. */
  .body {
    display: flex;
    flex: 1;
    min-height: 0;
    margin: 0 -18px;
  }
  .body.paged {
    overflow: hidden;
    touch-action: pan-y;
  }
  .track,
  .sheet-page {
    display: flex;
    flex: 1;
    min-width: 0;
    min-height: 0;
  }
  .sheet-page {
    flex: 0 0 100%;
    box-sizing: border-box;
    padding: 0 18px;
  }
  /* Under the pages, in the margin of the content. */
  .page-dots {
    position: absolute;
    right: 0;
    bottom: 6px;
    left: 0;
    display: flex;
    justify-content: center;
    pointer-events: none;
  }
  .page-dots span {
    width: 6px;
    height: 6px;
    margin: 0 3px;
    border-radius: 3px;
    background: var(--line);
  }
  .page-dots span.on {
    width: 20px;
    background: var(--ink);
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
  /* With little or nothing beside it, it takes the room. */
  .gauge.wide {
    flex: 1;
    width: auto;
    margin-right: 0;
  }
  .gauge.wide + .side {
    margin-left: 18px;
  }
  /* Beside names to choose from: the figure above, and no steps to crowd it. */
  .gauge.slim {
    width: 150px;
  }
  .gauge.slim .steps,
  .gauge.slim .step {
    display: none;
  }
  .gauge.slim .layer .figure {
    top: 26px;
    right: 0;
    bottom: auto;
    left: 0;
    text-align: center;
    font-size: 40px;
    letter-spacing: -1.5px;
  }
  .gauge.slim .layer .figure small {
    font-size: 20px;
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
  /* The plus above the minus, under the thumb. */
  .steps {
    position: absolute;
    right: 14px;
    bottom: 14px;
    display: flex;
    flex-direction: column;
  }
  .steps .round {
    width: 48px;
    height: 48px;
  }
  .steps .round + .round {
    margin-top: 10px;
  }
  .layer .figure {
    position: absolute;
    left: 18px;
    bottom: 20px;
    white-space: nowrap;
    /* Beside cards the gauge is narrower: « 20,5° » must stop short of the two steps. */
    font-size: 64px;
    font-weight: 700;
    line-height: 0.8;
    letter-spacing: -3px;
  }
  .gauge.wide .layer .figure {
    left: 22px;
    font-size: 84px;
    letter-spacing: -3.5px;
  }
  .layer .figure small {
    font-size: 28px;
    letter-spacing: 0;
  }
  .gauge.wide .layer .figure small {
    font-size: 38px;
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
  .fill.lit .steps .round {
    border-color: var(--on-accent);
    background: var(--on-accent);
    color: var(--accent);
  }
  .handle {
    position: absolute;
    left: 50%;
    width: 56px;
    height: 6px;
    margin-left: -28px;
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
    right: 14px;
    width: 48px;
    height: 48px;
    border-radius: 50%;
  }
  .step.pressed {
    background: var(--line);
    opacity: 0.4;
  }
  .raise {
    bottom: 72px;
  }
  .lower {
    bottom: 14px;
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
    margin-bottom: 10px;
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
    max-height: 64px;
    margin-top: 10px;
    border-radius: 22px;
    background: var(--paper);
    text-align: center;
    font-size: 15px;
    font-weight: 600;
    touch-action: pan-y;
  }
  .pill:first-child {
    margin-top: 0;
  }
  .pill.on {
    background: var(--accent);
  }
  .pill.on.hot {
    background: var(--hot);
    color: var(--on-tone);
  }
  .pill.on.cold {
    background: var(--cold);
    color: var(--on-tone);
  }
  /* Two columns of names. */
  .list.choices {
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-auto-rows: 60px;
    grid-gap: 10px;
    align-content: start;
  }
  .list.choices .pill {
    max-height: none;
    margin: 0;
    overflow: hidden;
    background: var(--tile);
  }
  .list.choices .pill.on {
    background: var(--accent);
    color: var(--on-accent);
  }
  .over + .pill {
    margin-top: 10px;
  }
  .pill + .over {
    margin-top: 16px;
  }
  .dots {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    grid-gap: 10px 0;
    justify-items: center;
  }
  .dot {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 44px;
    min-height: 44px;
    font-size: 13px;
    font-weight: 500;
    color: var(--sub);
  }
  .swatch {
    display: block;
    box-sizing: border-box;
    width: 40px;
    height: 40px;
    margin: 0 0 6px;
    border: 1px solid rgba(0, 0, 0, 0.12);
    border-radius: 50%;
  }
  .dot[aria-pressed='true'] {
    color: var(--ink);
  }
  .dot[aria-pressed='true'] .swatch {
    box-shadow:
      0 0 0 3px var(--paper),
      0 0 0 5px var(--ink);
  }
  .moves {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    margin: -4px;
  }
  .over + .moves {
    margin-top: 6px;
  }
  .moves .round {
    margin: 4px;
  }
  /* A choice or an action has no outline: the line is for the round controls of the screen. */
  .moves .round {
    border: 0;
    background: var(--paper);
  }
  /* A column beside a large gauge: no card around it. */
  .side.narrow {
    flex: none;
    align-items: center;
    width: 104px;
  }
  .side.narrow .card {
    width: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
  }
  .side.narrow .card.grow {
    flex: 1;
  }
  .side.narrow .list {
    padding: 2px;
  }
  .side.narrow .moves .round {
    background: var(--tile);
  }
  .moves .round.on,
  .side.narrow .moves .round.on {
    background: var(--accent);
    color: var(--on-accent);
  }
  .side.narrow .pill {
    flex: none;
    height: 56px;
    background: var(--tile);
  }
  .side.narrow .pill.on {
    background: var(--accent);
  }
  .side.narrow .pill.on.hot {
    background: var(--hot);
  }
  .side.narrow .pill.on.cold {
    background: var(--cold);
  }
  .side.narrow .dots {
    grid-template-columns: repeat(2, 46px);
    grid-gap: 12px;
    justify-content: center;
    padding-top: 4px;
  }
  .side.narrow .dots .swatch {
    margin: 0;
  }
  .side.narrow .dots.named {
    display: flex;
    flex-direction: column;
    align-items: center;
    /* Newer browsers apply a grid gap to a flex box too: the margins below do the spacing. */
    grid-gap: 0;
    padding-top: 0;
  }
  .side.narrow .dots.named .dot {
    margin-bottom: 24px;
  }
  .side.narrow .dots.named .swatch {
    width: 54px;
    height: 54px;
    margin-bottom: 6px;
  }
  /* The button to what is folded, at the foot of its column. */
  .more {
    display: flex;
    flex: none;
    flex-direction: column;
    align-items: center;
    margin-top: auto;
    font-size: 13px;
    font-weight: 500;
    color: var(--sub);
  }
  .more + .more {
    margin-top: 10px;
  }
  .knob {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 54px;
    height: 54px;
    margin-bottom: 6px;
    border: 1px solid var(--line);
    border-radius: 50%;
    color: var(--ink);
  }
  .more.current .knob {
    box-shadow:
      0 0 0 3px var(--paper),
      0 0 0 5px var(--ink);
  }
  .four {
    display: grid;
    grid-template-columns: repeat(2, 12px);
    grid-gap: 3px;
  }
  .four span {
    width: 12px;
    height: 12px;
    border-radius: 50%;
  }
  /* Beside cards, it is a row as wide as they are. */
  .more.wide {
    margin-top: 0;
    flex-direction: row;
    box-sizing: border-box;
    width: 100%;
    height: 48px;
    padding: 0 14px;
    border-radius: 22px;
    background: var(--tile);
    font-size: 15px;
    font-weight: 600;
    color: var(--ink);
  }
  /* Beside a gauge it lines up with its foot; alone, it follows the cards. */
  .gauge + .side .more.wide {
    margin-top: auto;
  }
  .more.wide .knob {
    width: 20px;
    height: 20px;
    margin: 0 10px 0 0;
    border: 0;
    box-shadow: none;
  }
  .now {
    min-width: 0;
    margin-left: auto;
    padding-left: 8px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
    color: var(--sub);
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
    margin: 0;
    font-size: 14px;
    line-height: 1.35;
  }
  .big {
    display: block;
    margin: 0 0 3px;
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

  .big small {
    font-size: 16px;
    font-weight: 500;
    letter-spacing: 0;
  }
  .mark-card {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    border: 1px solid var(--edge);
    border-radius: 28px;
    background: var(--tile);
    color: var(--sub);
  }
  .mark-card svg {
    width: 120px;
    height: 120px;
    stroke-width: 1.2;
  }

  .over + .big {
    margin-top: 8px;
  }

  .side.narrow.crowded .dots.named .dot {
    margin-bottom: 8px;
  }
  .side.narrow.crowded .dots.named .swatch {
    width: 44px;
    height: 44px;
  }
  .side.narrow.crowded .knob {
    width: 44px;
    height: 44px;
  }

  /* A finger that goes up or down scrolls a list, a page or its rows (FR-015). */
  .row,
  .scroll,
  .scroll button {
    touch-action: pan-y;
  }
  /* The settings and the measures of the device, on pages of their own. */
  .scroll {
    flex: 1;
    min-width: 0;
    min-height: 0;
    overflow-y: auto;
  }
  .setting {
    display: flex;
    align-items: center;
    box-sizing: border-box;
    width: 100%;
    height: 56px;
    margin-bottom: 8px;
    padding: 0 16px;
    border-radius: 22px;
    background: var(--tile);
    font-size: 15px;
    font-weight: 600;
    text-align: left;
  }
  div.setting {
    padding-right: 4px;
  }
  .setting .label,
  .half .label,
  .half .now,
  .measure .label,
  .measure .value {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .setting .label {
    flex: 1;
    min-width: 0;
  }
  .setting .now {
    padding-right: 10px;
    color: var(--ink);
    font-size: 16px;
  }
  .setting .value {
    min-width: 92px;
    text-align: center;
    font-size: 20px;
    white-space: nowrap;
  }
  .setting .value small {
    font-size: 12px;
  }
  .notch {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 56px;
    height: 48px;
    border-radius: 12px;
    background: var(--line);
  }
  button:disabled {
    opacity: 0.4;
  }
  .halves {
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-gap: 8px;
  }
  .half {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 0;
    height: 72px;
    padding: 0 10px;
    border-radius: 22px;
    background: var(--tile);
    font-size: 14px;
    font-weight: 600;
  }
  .half .label,
  .half .now {
    max-width: 100%;
  }
  .half .now {
    margin: 3px 0 0;
    padding: 0;
    color: var(--sub);
    font-size: 12px;
    font-weight: 500;
  }
  .half.on {
    background: var(--accent);
    color: var(--on-accent);
  }
  .half.on .now {
    color: var(--on-accent);
  }
  .measures {
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-gap: 6px 10px;
  }
  .measure {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    box-sizing: border-box;
    min-width: 0;
    height: 144px;
    padding: 14px 16px 16px;
    border-radius: 24px;
    background: var(--tile);
  }
  .measure .label {
    color: var(--sub);
    font-size: 14px;
    font-weight: 600;
  }
  .measure .value {
    font-size: 44px;
    font-weight: 700;
    letter-spacing: -1.5px;
    line-height: 1.1;
  }
  .measure .value.long {
    font-size: 32px;
    letter-spacing: -1px;
  }
  .measure .value.longest {
    font-size: 22px;
    letter-spacing: -0.5px;
  }
  .measure .value small {
    font-size: 18px;
    letter-spacing: 0;
  }

  @media (prefers-reduced-motion: reduce) {
    .fill {
      transition: none;
    }
  }
`;

/* The gauge to push, drawn once, in its own element: the same narrow shape everywhere. */
export const pushStyles = css`
  :host {
    position: relative;
    display: block;
    flex: none;
    box-sizing: border-box;
    width: 104px;
    margin-left: 14px;
    overflow: hidden;
    border: 1px solid var(--line);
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
  /* The chevron and the words, drawn twice like the figure of a gauge: on the card and on the fill. */
  .layer {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 384px;
  }
  svg {
    position: absolute;
    top: 18px;
    left: 50%;
    width: 36px;
    height: 20px;
    margin-left: -18px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .what {
    position: absolute;
    left: 2px;
    right: 2px;
    top: 50px;
    text-align: center;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.3;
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
  .handle {
    position: absolute;
    left: 50%;
    width: 44px;
    height: 5px;
    margin-left: -22px;
    border-radius: 3px;
    background: var(--on-accent);
  }
  /* At the top the words say to let go, and the fill has taken the place of the chevron. */
  .reached svg {
    visibility: hidden;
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
    border: 0;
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
