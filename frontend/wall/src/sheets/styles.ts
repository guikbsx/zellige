// The measures are those of the mockups. As in styles.ts, nothing Chrome 67
// lacks (research.md, R12).
import { css } from 'lit';
import { dialStyles } from '@zellige/shared/draw/dial';
import { sceneStyles } from '@zellige/shared/draw/scene';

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
  /* The gauge of a light: its figure at the top, and nothing to press on it. */
  .gauge.lamp {
    width: 240px;
    margin: 0 auto;
  }
  .gauge.lamp.narrow {
    width: 150px;
    margin: 0 14px 0 0;
  }
  .gauge.lamp .steps,
  .gauge.lamp .step {
    display: none;
  }
  .gauge.lamp .layer .figure {
    top: 30px;
    right: 0;
    bottom: auto;
    left: 0;
    text-align: center;
    font-size: 64px;
    letter-spacing: -3px;
  }
  .gauge.lamp.narrow .layer .figure {
    font-size: 44px;
    letter-spacing: -2px;
  }
  .gauge.lamp.narrow .layer .figure small {
    font-size: 30px;
  }
  .gauge.lamp.word .layer .figure {
    font-size: 40px;
    letter-spacing: -1px;
  }
  .gauge.lamp.narrow.word .layer .figure {
    font-size: 30px;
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

  /* A light: what is in front, and its tabs at the foot (specs/008, FR-014). */
  .lamp-side {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .colours {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: space-around;
    min-height: 0;
  }
  zellige-wheel {
    flex: none;
    width: 250px;
    height: 250px;
  }
  .pill.pure {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 78px;
    margin: 0;
    background: var(--tile);
  }
  .pill .swatch {
    flex: none;
    width: 28px;
    height: 28px;
    margin: 0 12px 0 0;
  }
  .whites {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  zellige-kelvin {
    flex: none;
    width: 92px;
  }
  .named {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    margin-left: 14px;
  }
  .pill.white {
    display: flex;
    flex: 1;
    align-items: center;
    box-sizing: border-box;
    max-height: none;
    margin-top: 10px;
    padding: 0 14px;
    border: 2px solid transparent;
    background: var(--tile);
    text-align: left;
  }
  .pill.white:first-child {
    margin-top: 0;
  }
  /* The whites are told by their dot: the one in force is ringed, not filled. */
  .pill.white.on {
    border-color: var(--ink);
    background: var(--tile);
  }
  .pill.pure.on {
    background: var(--accent);
    color: var(--on-accent);
  }
  .tabs {
    display: flex;
    flex: none;
    box-sizing: border-box;
    height: 56px;
    margin-top: 10px;
    padding: 4px;
    border-radius: 22px;
    background: var(--tile);
  }
  .tabs button {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    border-radius: 18px;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 15px;
    font-weight: 600;
  }
  .tabs button.on {
    background: var(--accent);
    color: var(--on-accent);
  }
  /* The lamps of a group. */
  .members {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }
  .columns {
    display: flex;
    flex: 1;
    justify-content: center;
    min-height: 0;
  }
  .lamp-column {
    position: relative;
    display: flex;
    flex: 1;
    min-width: 0;
    max-width: 144px;
    margin-left: 12px;
  }
  .lamp-column:first-child {
    margin-left: 0;
  }
  .bar {
    position: relative;
    flex: 1;
    overflow: hidden;
    border: 1px solid var(--edge);
    border-radius: 24px;
    background: var(--tile);
  }
  .bar .fill {
    background: var(--line);
  }
  .bar .fill.lit {
    background: repeating-linear-gradient(
      -55deg,
      var(--accent) 0,
      var(--accent) 7px,
      var(--accent-stripe) 7px,
      var(--accent-stripe) 9px
    );
  }
  .bar .handle {
    top: 14px;
    width: 40px;
    margin-left: -20px;
  }
  /* Over the bar, and touched only on its round button. */
  .over-bar {
    position: absolute;
    top: 12px;
    right: 4px;
    left: 4px;
    display: flex;
    flex-direction: column;
    align-items: center;
    pointer-events: none;
    text-align: center;
  }
  .over-bar .label,
  .over-bar .now {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .over-bar .label {
    margin-top: 8px;
    font-size: 13px;
    font-weight: 600;
  }
  .over-bar .now {
    margin: 0;
    padding: 0;
    color: var(--ink);
    font-size: 18px;
    font-weight: 700;
  }
  /* A full column puts its words on the colour: a soft ground keeps them read. */
  .over-bar .label,
  .over-bar .now {
    padding: 0 5px;
    border-radius: 6px;
    background: var(--tile);
  }
  .lamp-dot {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 44px;
    height: 44px;
    border: 1px solid var(--line);
    border-radius: 50%;
    background: var(--tile);
    pointer-events: auto;
  }
  .lamp-dot span {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: currentColor;
  }
  .lamp-dot.on {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
  }
  .lamp-row {
    display: flex;
    align-items: center;
    height: 64px;
    margin-bottom: 8px;
    padding: 0 10px;
    border-radius: 22px;
    background: var(--tile);
  }
  .lamp-row .names {
    flex: 1;
    min-width: 0;
    margin: 0 12px;
    overflow: hidden;
    white-space: nowrap;
  }
  .lamp-row .label {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 16px;
    font-weight: 600;
  }
  .lamp-row .now {
    display: block;
    margin: 0;
    padding: 0;
    font-size: 13px;
  }
  .lamp-row .notch {
    width: 44px;
    height: 44px;
    margin-left: 10px;
    font-size: 22px;
  }
  .feet {
    display: flex;
    flex: none;
    margin-top: 12px;
  }
  .feet .pill {
    flex: 1;
    height: 52px;
    margin: 0;
    background: var(--tile);
  }
  .feet .pill + .pill {
    margin-left: 10px;
  }
  /* The segments of a strip. */
  .segments {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .chips {
    display: grid;
    flex: none;
    grid-template-columns: repeat(5, 1fr);
    grid-gap: 8px;
    max-height: 148px;
    overflow-y: auto;
    touch-action: pan-y;
  }
  .chip {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-width: 0;
    height: 70px;
    border: 3px solid transparent;
    border-radius: 18px;
    background: var(--tile);
    touch-action: pan-y;
  }
  .chip.on {
    background: var(--accent);
    color: var(--on-accent);
  }
  .chip.chosen {
    border-color: var(--ink);
    box-shadow: inset 0 0 0 2px var(--paper);
  }
  .chip b {
    font-size: 18px;
  }
  .chip span {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12px;
  }
  .segment {
    display: flex;
    flex: 1;
    min-height: 0;
    margin-top: 14px;
  }
  .segment-gauge {
    position: relative;
    display: flex;
    flex: none;
    width: 96px;
  }
  .segment-gauge > .now {
    position: absolute;
    top: 14px;
    right: 6px;
    left: 6px;
    margin: 0;
    padding: 0;
    border-radius: 8px;
    background: var(--tile);
    color: var(--ink);
    pointer-events: none;
    text-align: center;
    font-size: 20px;
    font-weight: 700;
  }
  .segment-rest {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    margin-left: 14px;
  }
  .palette {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: space-between;
    min-height: 0;
  }
  .palette zellige-wheel {
    width: 196px;
    height: 196px;
  }
  .palette .pill {
    width: 100%;
    background: var(--tile);
  }
  .palette .pill.on {
    background: var(--accent);
    color: var(--on-accent);
  }
  .swatches {
    display: grid;
    grid-template-columns: repeat(2, 44px);
    grid-gap: 7px;
  }
  .swatches button {
    width: 44px;
    height: 44px;
    border-radius: 50%;
  }
  .pill.same {
    flex: none;
    height: 54px;
    margin: 10px 0 0;
    background: var(--tile);
  }
  /* A plug: its switch in large, beside what it measures. */
  .plug,
  .strip {
    display: flex;
    flex: 1;
    min-width: 0;
    min-height: 0;
  }
  .strip {
    flex-direction: column;
  }
  .big-switch {
    display: flex;
    flex: 1.6;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 0;
    border-radius: 32px;
    background: var(--tile);
    font-size: 26px;
    font-weight: 700;
  }
  .big-switch svg {
    width: 80px;
    height: 80px;
    margin-bottom: 26px;
  }
  .big-switch.on {
    background: var(--accent);
    color: var(--on-accent);
  }
  .big-switch .now {
    margin: 0;
    padding: 0;
    color: inherit;
    font-weight: 700;
  }
  .plug-measures {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    margin-left: 10px;
  }
  .plug-measures .measure,
  .strip-measure .measure {
    flex: 1;
    height: auto;
  }
  .plug-measures .measure + .measure {
    margin-top: 10px;
  }
  .strip-measure {
    display: flex;
    flex: none;
    height: 116px;
    margin-top: 8px;
  }
  .sockets {
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-gap: 8px 10px;
  }
  .socket {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 0;
    height: 96px;
    padding: 0 10px;
    border-radius: 22px;
    background: var(--tile);
    font-size: 15px;
    font-weight: 600;
  }
  .socket .label {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .socket .now {
    margin: 4px 0 0;
    padding: 0;
    font-size: 13px;
    font-weight: 500;
  }
  .socket.on {
    background: var(--accent);
    color: var(--on-accent);
  }
  .socket.on .now {
    color: var(--on-accent);
  }

  @media (prefers-reduced-motion: reduce) {
    .fill {
      transition: none;
    }
  }
  /* Heat and air: one column that scrolls, and the modes under it (specs/008). */
  .stack {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .column {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
  .column button {
    touch-action: pan-y;
  }
  .column .over {
    margin: 4px 0 6px;
  }
  .dial-box {
    position: relative;
    height: 244px;
  }
  .dial-box .dial {
    transform: scale(1.25);
    transform-origin: 50% 0;
  }
  .dial-box .slide {
    right: 100px;
    bottom: 30px;
    left: 100px;
  }
  .dial-steps {
    display: flex;
    justify-content: center;
    margin: -48px 0 12px;
  }
  .dial-steps.two {
    margin-top: -14px;
  }
  .steps-row {
    display: flex;
    margin: 0 14px;
  }
  .stack .round {
    position: relative;
    width: 48px;
    height: 48px;
    margin: 0 4px;
    background: var(--tile);
  }
  .stack .round.hot {
    color: var(--hot);
  }
  .stack .round.cold {
    color: var(--cold);
  }
  .pair {
    display: flex;
    height: 290px;
    margin-bottom: 10px;
  }
  .beside {
    display: flex;
    flex: 1;
    flex-direction: column;
    justify-content: center;
    min-width: 0;
  }
  .stepper {
    margin-bottom: 14px;
    text-align: center;
  }
  .stepper .big {
    margin-bottom: 8px;
  }
  .stepper .steps-row {
    justify-content: center;
  }
  .gauge.bare .steps,
  .gauge.bare .step,
  .gauge.mute .figure {
    display: none;
  }
  .gauge.tank {
    width: 196px;
    border: 4px solid var(--line);
    border-radius: 60px;
  }
  .level {
    position: absolute;
    right: 0;
    left: 0;
    border-top: 2px dashed var(--ink);
  }
  .cut {
    position: absolute;
    right: 0;
    left: 0;
    height: 2px;
    background: var(--paper);
  }
  .rotor {
    display: flex;
    align-self: center;
    align-items: center;
    justify-content: center;
    width: 200px;
    height: 200px;
    border: 5px solid var(--line);
    border-radius: 50%;
    color: var(--sub);
  }
  .rotor.spin {
    color: var(--accent);
  }
  .rotor svg {
    width: 150px;
    height: 150px;
    stroke-width: 1.2;
  }
  .rotor.spin svg {
    animation: turn 2s linear infinite;
  }
  @keyframes turn {
    to {
      transform: rotate(360deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .rotor.spin svg {
      animation: none;
    }
  }
  .pills {
    display: flex;
    flex-wrap: wrap;
    margin: 0 -4px;
  }
  .pills .pill {
    display: flex;
    flex: 1 0 96px;
    align-items: center;
    justify-content: center;
    height: 44px;
    margin: 0 4px 8px;
    padding: 0 10px;
  }
  .pills .pill:not(.on) {
    background: var(--tile);
  }
  .pill svg {
    margin-right: 6px;
  }
  .pills.big .pill {
    flex: 1 0 40%;
    flex-direction: column;
    height: 100px;
    max-height: none;
  }
  .pills.big .pill svg {
    width: 28px;
    height: 28px;
    margin: 0 0 8px;
  }
  .bar {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    margin-top: 8px;
    padding: 3px;
    border: 1px solid var(--edge);
    border-radius: 28px;
    background: var(--tile);
  }
  .mode {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    min-width: 0;
    height: 44px;
    padding: 0 6px;
    border-radius: 22px;
    font-size: 12.5px;
    font-weight: 600;
    line-height: 14px;
    text-align: left;
    word-break: break-word;
  }
  .bar.wrap .mode {
    flex: 1 0 30%;
  }
  .mode svg {
    flex: none;
    width: 18px;
    height: 18px;
    margin-right: 6px;
  }
  .mode.on.hot {
    background: var(--hot);
    color: var(--on-tone);
  }
  .mode.on.cold {
    background: var(--cold);
    color: var(--on-tone);
  }
  .mode.on.off {
    background: var(--line);
    color: var(--ink);
  }
  ${dialStyles}

  /* What opens, locks and sounds (specs/008, FR-010). */
  .stage {
    display: flex;
    flex: 1;
    min-width: 0;
    min-height: 0;
  }
  .main-col {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .view {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    border: 1px solid var(--edge);
    border-radius: 28px;
  }
  .view.card {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: var(--tile);
    color: var(--sub);
  }
  .view.card svg {
    width: 120px;
    height: 120px;
    stroke-width: 1.2;
  }
  .view.card.on svg {
    color: var(--accent);
  }
  .by {
    margin-top: 14px;
    font-size: 13px;
    font-weight: 600;
    color: var(--sub);
  }
  .view .shown {
    position: absolute;
    left: 18px;
    bottom: 18px;
    font-size: 52px;
    font-weight: 700;
    line-height: 1;
    color: #f4f4ee;
    text-shadow: 0 1px 8px rgba(0, 0, 0, 0.6);
    pointer-events: none;
  }
  .view .shown small {
    font-size: 24px;
  }
  .view .slide {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    cursor: ns-resize;
    touch-action: none;
  }
  .moving {
    display: flex;
    flex: none;
  }
  .moving.column {
    flex-direction: column;
    width: 128px;
    margin-left: 14px;
  }
  .moving.under {
    height: 84px;
    margin-top: 10px;
  }
  .way {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 0;
    min-height: 0;
    border-radius: 22px;
    background: var(--tile);
    font-size: 16px;
    font-weight: 700;
  }
  .way svg {
    margin-bottom: 6px;
    width: 24px;
    height: 24px;
  }
  .moving.column .way + .way {
    margin-top: 10px;
  }
  .moving.under .way + .way {
    margin-left: 8px;
  }
  .way.on {
    background: var(--accent);
    color: var(--on-accent);
  }
  .hint {
    flex: none;
    margin: 16px 6px 6px;
    font-size: 14px;
    font-weight: 600;
    color: var(--sub);
  }
  .bar-col {
    display: flex;
    flex: none;
    flex-direction: column;
    width: 104px;
    margin-left: 14px;
  }
  .bar-col .pill {
    flex: none;
    background: var(--tile);
    height: 40px;
    margin-top: 8px;
  }
  .options {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    overflow-y: auto;
    touch-action: pan-y;
  }
  .options .over {
    margin: 4px 0 8px;
  }
  .grid-of {
    display: grid;
    flex: none;
    grid-template-columns: repeat(3, 1fr);
    grid-gap: 8px;
    margin-bottom: 8px;
  }
  .options .pill {
    min-width: 0;
    background: var(--tile);
    height: 48px;
    margin: 0;
    padding: 0 4px;
  }
  .modes {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    overflow-y: auto;
    touch-action: pan-y;
  }
  .modes .pill {
    background: var(--tile);
    display: flex;
    flex: 1 0 56px;
    align-items: center;
    justify-content: flex-start;
    margin: 0 0 10px;
    padding: 0 20px;
    border-radius: 22px;
    font-size: 16px;
    font-weight: 700;
  }
  .modes .pill:last-child {
    margin-bottom: 0;
  }
  .modes .pill svg {
    margin-right: 14px;
  }
  .modes.big .pill {
    flex-direction: column;
    justify-content: center;
    font-size: 22px;
  }
  .modes.big .pill svg {
    width: 34px;
    height: 34px;
    margin: 0 0 8px;
  }
  .options .pill.on,
  .modes .pill.on {
    background: var(--accent);
    color: var(--on-accent);
  }
  .modes.keyed .pill {
    flex: none;
    min-height: 48px;
  }

  /* An alarm that rings: the whole screen in the warning colour, the pad dark on it. */
  .sheet.triggered,
  .sheet.triggered .backdrop {
    background: #ff7b66;
  }
  .sheet.triggered {
    --sub: #4a1c14;
    --ink: #111210;
    --line: #4a1c14;
    color: #111210;
  }
  .sheet.triggered h1 {
    font-size: 32px;
  }
  .sheet.triggered zellige-keypad {
    --tile: #1d1e1a;
    --key-ink: #f4f4ee;
    --code-bg: transparent;
    --code-ink: #111210;
    --field-ink: #f4f4ee;
  }
  ${sceneStyles}
  /* Players, cameras and robots (specs/008, FR-010). */
  .player {
    display: flex;
    flex: 1;
    min-width: 0;
    min-height: 0;
  }
  .main-col {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .side-col {
    display: flex;
    flex: none;
    flex-direction: column;
    align-items: center;
    width: 96px;
    margin-left: 14px;
  }
  .side-col .gauge {
    width: 96px;
    height: 298px;
    margin: 0 0 12px;
  }
  .side-col .gauge.slim .layer .figure {
    top: 18px;
    font-size: 30px;
  }
  .side-col .gauge.slim .layer .figure small {
    font-size: 16px;
  }
  .key {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-width: 56px;
    height: 56px;
    margin: 0;
    border: 1px solid var(--line);
    border-radius: 28px;
    background: var(--tile);
    font-size: 15px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    touch-action: pan-y;
  }
  .key.round {
    width: 56px;
    background: none;
  }
  .key.on {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
  }
  .key.pill {
    padding: 0 16px;
  }
  .key span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .key svg + span {
    margin-left: 8px;
  }
  .key.fat {
    flex: 1;
    width: 100%;
    height: auto;
    min-height: 88px;
    margin-bottom: 10px;
    border-radius: 28px;
  }
  .key.fat svg {
    width: 32px;
    height: 32px;
  }
  header .key {
    height: 44px;
    min-width: 44px;
    margin: 1px 8px 0 0;
  }
  header .key.round {
    width: 44px;
  }
  header .key:last-child {
    margin-right: 0;
  }
  .keys {
    display: flex;
    flex: none;
    justify-content: center;
    margin-top: 10px;
  }
  .keys .key {
    margin: 0 5px;
  }
  .keys.below .key {
    flex: 1;
    min-width: 0;
  }
  .playing {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 0;
    overflow: hidden;
    text-align: center;
  }
  .playing.with-art {
    flex-direction: row;
    text-align: left;
  }
  .playing img {
    flex: none;
    width: 130px;
    height: 130px;
    margin-right: 14px;
    object-fit: cover;
    border-radius: 22px;
  }
  .playing .what {
    min-width: 0;
    max-width: 100%;
  }
  .playing .title,
  .playing .artist {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .playing .title {
    font-size: 24px;
    font-weight: 700;
    line-height: 30px;
  }
  .playing .artist {
    margin-top: 2px;
    font-size: 14px;
    color: var(--sub);
  }
  .progress {
    flex: none;
    margin-top: 8px;
  }
  .track-bar {
    display: block;
    height: 6px;
    overflow: hidden;
    border-radius: 3px;
    background: var(--line);
  }
  .track-bar span {
    display: block;
    height: 100%;
    background: var(--accent);
  }
  .times {
    display: flex;
    justify-content: space-between;
    margin-top: 4px;
    font-size: 12px;
    color: var(--sub);
  }
  .volume {
    display: flex;
    flex: none;
    height: 100px;
    margin-top: 6px;
  }
  .volume .key.fat {
    margin: 0 5px;
  }
  .player > .main-col > .over,
  .robot > .over {
    margin-top: 6px;
    text-align: center;
  }
  .player.screen > .main-col > .over {
    margin: 0 0 6px;
    text-align: left;
  }
  /* Names to choose from, in columns that scroll. */
  .names {
    display: grid;
    flex: 1;
    grid-auto-rows: 52px;
    grid-gap: 8px;
    align-content: start;
    min-height: 0;
    margin-bottom: 8px;
    overflow-y: auto;
  }
  .names.two {
    grid-template-columns: 1fr 1fr;
  }
  .names.three {
    grid-template-columns: 1fr 1fr 1fr;
    flex: 0 1 104px;
    grid-auto-rows: 48px;
  }
  .names.four {
    grid-template-columns: 1fr 1fr 1fr 1fr;
    grid-auto-rows: 44px;
    flex: 0 1 96px;
  }
  .names.tall {
    grid-auto-rows: 64px;
  }
  .names .pill {
    max-height: none;
    margin: 0;
    overflow: hidden;
    background: var(--tile);
  }
  .names .pill.on {
    background: var(--accent);
    color: var(--on-accent);
  }
  .names .pill small {
    display: block;
    font-size: 12px;
  }
  /* A list that scrolls over a button that stays. */
  .rows-of {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .rows-of > .scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
  .rows-of > .key {
    margin-top: 10px;
  }
  .rows-of .scroll .key {
    width: 100%;
    margin-bottom: 8px;
  }
  .rows-of .item {
    display: block;
    box-sizing: border-box;
    width: 100%;
    min-height: 60px;
    margin-bottom: 8px;
    padding: 8px 20px;
    border-radius: 22px;
    background: var(--tile);
    font-size: 17px;
    font-weight: 600;
    text-align: left;
    touch-action: pan-y;
  }
  .rows-of .item small {
    display: block;
    font-size: 12.5px;
  }
  .rows-of .item.on {
    background: var(--accent);
    color: var(--on-accent);
  }
  .robot {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    min-width: 0;
    min-height: 0;
  }
  .robot .mark {
    display: flex;
    flex: 0 1 110px;
    align-items: center;
    justify-content: center;
    width: 110px;
    min-height: 0;
    border: 1px solid var(--line);
    border-radius: 55px;
  }
  .robot .mark svg {
    width: 48px;
    height: 48px;
  }
  .robot .word {
    flex: none;
    margin: 8px 0;
    font-size: 28px;
    font-weight: 700;
  }
  .orders {
    display: flex;
    flex: none;
    align-self: stretch;
    margin-bottom: 8px;
  }
  .orders .key {
    flex: 1;
    min-width: 0;
    margin: 0 4px;
    height: 60px;
    border-radius: 30px;
  }
  .orders.small .key {
    height: 48px;
    border-radius: 24px;
  }
  .robot .names {
    align-self: stretch;
  }
  .watched {
    display: flex;
    flex: 1;
    flex-direction: column;
    justify-content: center;
    min-width: 0;
    min-height: 0;
  }
  .watched .picture {
    border-radius: 0;
    margin: 0 -18px;
    border-width: 0;
  }
  .watched > .key,
  .watched .keys .key {
    margin-top: 10px;
  }
  .watched .keys {
    margin-top: 0;
  }
  .watched .keys .key {
    flex: 1;
    min-width: 0;
  }
  .watched .hint {
    text-align: center;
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
      var(--accent) 0,
      var(--accent) 7px,
      var(--accent-stripe) 7px,
      var(--accent-stripe) 9px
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
    margin-left: 14px;
  }
  button {
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 22px;
    background: var(--tile);
    color: var(--key-ink, inherit);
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
    order: -1;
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
    border: 1px solid var(--code-bg, var(--edge));
    border-radius: 20px;
    background: var(--code-bg, var(--tile));
    color: var(--code-ink, inherit);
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
    color: var(--field-ink, inherit);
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

/* A narrow gauge beside a picture. */
export const barStyles = css`
  :host {
    display: flex;
    flex: none;
    flex-direction: column;
    text-align: center;
  }
  .over {
    display: block;
    font-size: 12px;
    font-weight: 600;
    color: var(--sub);
  }
  .figure {
    display: block;
    height: 32px;
    font-size: 24px;
    font-weight: 700;
    line-height: 32px;
    white-space: nowrap;
  }
  .figure small {
    font-size: 14px;
  }
  .figure.word {
    font-size: 16px;
  }
  .box {
    position: relative;
    box-sizing: border-box;
    height: 222px;
    margin-top: 6px;
    overflow: hidden;
    border: 1px solid var(--edge);
    border-radius: 28px;
    background: var(--tile);
  }
  .fill {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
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
    left: 50%;
    width: 44px;
    height: 5px;
    margin-left: -22px;
    border-radius: 3px;
    background: var(--on-accent);
  }
  .slide {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    cursor: ns-resize;
    touch-action: none;
  }
  .slide:focus {
    outline: 2px solid var(--ink);
    outline-offset: -3px;
  }
`;

/* The folders of a player, in the scroll of the level (specs/008, FR-015). */
export const libraryStyles = css`
  :host {
    display: block;
    overflow-y: auto;
  }
  .item {
    display: block;
    box-sizing: border-box;
    width: 100%;
    min-height: 56px;
    margin: 0 0 8px;
    padding: 8px 20px;
    border: 0;
    border-radius: 22px;
    background: var(--tile);
    color: inherit;
    font: inherit;
    font-size: 17px;
    font-weight: 600;
    text-align: left;
    touch-action: pan-y;
  }
  .up {
    color: var(--sub);
  }
  p {
    text-align: center;
    color: var(--sub);
  }
`;
