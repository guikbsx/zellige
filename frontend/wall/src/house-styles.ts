// The cards and the sections of « Maison », and the screens sliding over one another
// (specs/006-home-screens). Chrome 67: no `gap` outside grids.
import { css } from 'lit';

export const houseStyles = css`
  /* One screen of the wall, over the one it came from: only position and opacity move, as on
     iOS (FR-025). */
  .view {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background:
      radial-gradient(60% 55% at 15% 0%, var(--tint-a), transparent 70%),
      radial-gradient(55% 55% at 100% 100%, var(--tint-b), transparent 70%), var(--paper);
  }
  .view.enter {
    z-index: 2;
    box-shadow: -14px 0 32px rgba(0, 0, 0, 0.35);
    animation: zellige-in 0.5s cubic-bezier(0.32, 0.72, 0, 1);
  }
  .view.recede {
    z-index: 1;
    pointer-events: none;
    animation: zellige-back 0.5s cubic-bezier(0.32, 0.72, 0, 1) forwards;
  }
  .view.return {
    z-index: 1;
    animation: zellige-return 0.5s cubic-bezier(0.32, 0.72, 0, 1);
  }
  .view.leave {
    z-index: 2;
    pointer-events: none;
    box-shadow: -14px 0 32px rgba(0, 0, 0, 0.35);
    animation: zellige-out 0.5s cubic-bezier(0.32, 0.72, 0, 1) forwards;
  }
  .view.recede::after,
  .view.return::after {
    content: '';
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 5;
    background: #000;
    pointer-events: none;
    opacity: 0;
  }
  .view.recede::after {
    animation: zellige-shade 0.5s cubic-bezier(0.32, 0.72, 0, 1) forwards;
  }
  .view.return::after {
    animation: zellige-light 0.5s cubic-bezier(0.32, 0.72, 0, 1) forwards;
  }
  @keyframes zellige-in {
    from {
      transform: translateX(100%);
    }
  }
  @keyframes zellige-back {
    to {
      transform: translateX(-30%);
    }
  }
  @keyframes zellige-return {
    from {
      transform: translateX(-30%);
    }
  }
  @keyframes zellige-out {
    to {
      transform: translateX(100%);
    }
  }
  @keyframes zellige-shade {
    from {
      opacity: 0;
    }
    to {
      opacity: 0.45;
    }
  }
  @keyframes zellige-light {
    from {
      opacity: 0.45;
    }
    to {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .view,
    .view::after {
      animation: none !important;
    }
    .lights {
      transition: none;
    }
    .lights.pressed {
      transform: none;
    }
  }

  /* A card per room on the square panel: two by two, under the row. */
  .cards {
    position: absolute;
    left: 17px;
    width: 446px;
    height: 332px;
    display: grid;
    grid-template-columns: repeat(2, 218px);
    grid-template-rows: repeat(2, 161px);
    grid-gap: 10px;
  }
  .card {
    position: relative;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 12px;
    border: 1px solid var(--edge);
    border-radius: 22px;
    background: var(--tile);
    overflow: hidden;
  }
  .card .open {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: inherit;
    background: none;
    cursor: pointer;
  }
  .card-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    pointer-events: none;
  }
  .card-name {
    min-width: 0;
    margin-right: 8px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 17px;
    font-weight: 700;
  }
  .card-temp {
    display: flex;
    flex: none;
    align-items: center;
    color: var(--sub);
    font-size: 17px;
    font-weight: 600;
  }
  .card-temp svg,
  .room-title svg {
    width: 16px;
    height: 16px;
    margin-left: 4px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  /* The button of the lights and two lines: the same place in every card. */
  .card-body {
    display: flex;
    flex-direction: column;
    height: 92px;
    pointer-events: none;
  }
  .lights {
    position: relative;
    display: flex;
    align-items: center;
    box-sizing: border-box;
    width: 100%;
    height: 40px;
    margin: 0;
    padding: 0 12px;
    border: 1px solid var(--line);
    border-radius: 20px;
    background: transparent;
    color: var(--sub);
    font: inherit;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    pointer-events: auto;
    transition: transform 0.2s;
  }
  .lights.on {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
  }
  .lights.pressed {
    transform: scale(0.96);
  }
  .lights svg,
  .line svg {
    flex: none;
    width: 18px;
    height: 18px;
    margin-right: 8px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .line {
    display: flex;
    align-items: center;
    margin-top: 8px;
    color: var(--sub);
    font-size: 14px;
    white-space: nowrap;
  }
  .line > span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .line.warning {
    color: var(--warn);
  }
  .loading {
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    margin: 0;
    text-align: center;
    color: var(--sub);
    font-size: 17px;
  }

  /* The sections of the wider screens: they scroll, and nothing in them can be slid (FR-023). */
  .sections {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    box-sizing: border-box;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 0 var(--margin) 28px;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-y;
  }
  .sections::-webkit-scrollbar {
    display: none;
  }
  .sections header,
  .sections header.room {
    position: static;
    padding-top: 22px;
  }
  .sections .row {
    position: static;
    margin-top: 16px;
  }
  /* One line: they share it, up to the width of the mockup of a tablet. */
  .sections .capsule {
    flex: 1 1 0%;
    width: auto;
    max-width: 172px;
    touch-action: pan-y;
  }

  .sections .round {
    touch-action: pan-y;
  }
  .room-section {
    margin-top: 22px;
  }
  .room-section h2 {
    margin: 0 0 8px;
    font: inherit;
  }
  .room-title {
    display: flex;
    align-items: baseline;
    width: 100%;
    min-height: 36px;
    margin: 0;
    padding: 4px 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    touch-action: pan-y;
  }
  .room-title svg {
    flex: none;
    align-self: center;
    width: 20px;
    height: 20px;
    color: var(--sub);
  }
  .room-name {
    flex: none;
    max-width: 60%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 21px;
    font-weight: 700;
  }
  .room-temp {
    flex: none;
    margin-left: 12px;
    color: var(--sub);
    font-size: 17px;
  }
  .room-warning {
    flex: 1 1 auto;
    min-width: 0;
    margin-left: 14px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--warn);
    font-size: 15px;
    font-weight: 600;
  }
  .room-tiles {
    display: grid;
    grid-gap: 10px;
  }
  .stage.offline .cards,
  .stage.offline .row,
  .stage.offline .sections {
    opacity: 0.45;
    pointer-events: none;
  }

  /* A panel that was deleted says so, and offers to be plugged back (FR-050). */
  .removed {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    padding: 0 40px;
    text-align: center;
  }
  .removed-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 76px;
    height: 76px;
    border-radius: 50%;
    background: var(--tile);
    color: var(--sub);
  }
  .removed-icon svg {
    width: 34px;
    height: 34px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .removed h1 {
    margin: 22px 0 0;
    font-size: 30px;
    font-weight: 700;
    letter-spacing: -0.6px;
  }
  .removed p {
    margin: 12px 0 0;
    color: var(--sub);
    font-size: 17px;
  }
  .replug {
    height: 52px;
    margin: 30px 0 0;
    padding: 0 28px;
    border: 0;
    border-radius: 14px;
    background: var(--accent);
    color: var(--on-accent);
    font: inherit;
    font-size: 16px;
    font-weight: 700;
    cursor: pointer;
  }
`;
