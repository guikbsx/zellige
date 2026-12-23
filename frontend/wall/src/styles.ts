// The measures are those of the mockups, on a page of 480 × 480. Chrome 67 has
// no `gap` outside grids, `inset`, `min()` or `aspect-ratio` (research.md, R12).
import { css } from 'lit';

import { pageStyles } from '@zellige/shared/draw/styles';

import { alertStyles } from './alert';
import { veilStyles } from './dimming';
import { houseStyles } from './house-styles';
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
  /* In a dashboard card the wall takes the room of the card, under whatever Home Assistant
     puts over it, and takes none of the text settings of the page. */
  :host([card]) {
    position: relative;
    z-index: 0;
    width: 100%;
    height: 100%;
    font-size: 16px;
    font-style: normal;
    font-weight: 400;
    line-height: normal;
    letter-spacing: normal;
    text-align: left;
    text-transform: none;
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
  ${pageStyles}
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
    right: 17px;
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
    /* A tablet is wider than a name needs. */
    max-width: 640px;
    height: 64px;
    margin: 0 auto 10px;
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
  ${houseStyles}
  ${alertStyles}
  ${sleepStyles}
  ${veilStyles}
`;
