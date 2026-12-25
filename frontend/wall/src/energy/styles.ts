// The measures of the mockups of the energy. Nothing Chrome 67 lacks: no gap between the
// items of a flex box, no inset.
import { css } from 'lit';

export const energyScreenStyles = css`
  /* The views reach from 74 to 466: a little more room than a device has. */
  .nrg-sheet .content {
    padding-bottom: 12px;
  }
  .nrg-sheet header {
    margin-bottom: 8px;
  }
  .nrg-sheet .sheet-page {
    position: relative;
    flex-direction: column;
  }
  /* A view is drawn on the whole square, under the header. */
  .nrg-stage {
    position: absolute;
    top: -73px;
    left: 0;
    width: 480px;
    height: 480px;
    transition: transform 0.6s cubic-bezier(0.3, 1.25, 0.4, 1);
    pointer-events: none;
  }
  .nrg-stage button {
    pointer-events: auto;
  }
  .nrg-empty {
    margin: auto;
    padding: 0 24px;
    text-align: center;
    color: var(--sub);
  }
  .num {
    white-space: nowrap;
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.03em;
  }
  .num small {
    font-weight: 500;
    letter-spacing: 0;
  }
  .nrg-action {
    margin-left: 8px;
  }
  .nrg-ring {
    position: absolute;
    top: 0;
    left: 0;
    width: 480px;
    height: 480px;
    fill: none;
    stroke-width: 1;
    stroke-linecap: butt;
  }
  .nrg-ring path {
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .nrg-dots {
    stroke-dasharray: 0.1 18;
    animation: nrg-dots 1s linear infinite;
  }
  .nrg-halo {
    opacity: 0.14;
    animation: nrg-halo 2.4s ease-in-out infinite alternate;
  }
  .nrg-center {
    position: absolute;
    top: 205px;
    left: 160px;
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 160px;
  }
  .nrg-center svg {
    width: 32px;
    height: 32px;
    margin-bottom: 3px;
  }
  .nrg-sub {
    margin-top: 4px;
    font-size: 14px;
    color: var(--sub);
  }
  .nrg-house {
    position: absolute;
    top: 185px;
    left: 165px;
    width: 150px;
    height: 150px;
    border-radius: 50%;
  }
  .nrg-card {
    box-sizing: border-box;
    overflow: hidden;
    border: 1px solid var(--edge);
    border-radius: 22px;
    background: var(--tile);
  }
  .nrg-src {
    position: absolute;
    top: 74px;
    width: 138px;
    height: 104px;
    padding: 10px;
  }
  .nrg-src.sun {
    left: 17px;
    color: var(--sub);
  }
  .nrg-src.grid {
    right: 17px;
  }
  .nrg-card.sun.lit {
    border-color: #ffe14d;
    background: #ffe14d;
    color: #111210;
  }
  .nrg-disc {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border-radius: 20px;
    background: var(--line);
  }
  .nrg-disc svg {
    width: 24px;
    height: 24px;
  }
  .grid .nrg-disc {
    background: #6fb7ff;
    color: #111210;
  }
  .lit .nrg-disc {
    background: #111210;
    color: #ffe14d;
  }
  .nrg-label {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 14px;
    font-weight: 600;
    color: var(--sub);
  }
  .lit .nrg-label {
    color: #111210;
  }
  .nrg-src .nrg-label {
    margin-top: 4px;
    /* « Acheté au réseau » whole, in a card of 138. */
    font-size: 13px;
  }
  .nrg-bat {
    position: absolute;
    top: 382px;
    left: 125px;
    width: 230px;
    height: 84px;
    padding: 20px 12px 0 80px;
  }
  .nrg-bat .num {
    display: block;
  }
  .nrg-gauge {
    position: absolute;
    top: 10px;
    left: 10px;
    width: 56px;
    height: 64px;
    overflow: hidden;
    border-radius: 14px;
    background: var(--line);
  }
  .nrg-gauge b {
    position: absolute;
    left: 0;
    width: 56px;
    text-align: center;
    font-size: 14px;
  }
  b.on-level {
    color: #111210;
  }
  .nrg-level {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    background: repeating-linear-gradient(
      -45deg,
      #5fd0a0 0,
      #5fd0a0 6px,
      #4fbe8e 6px,
      #4fbe8e 10px
    );
    transition: height 0.7s cubic-bezier(0.3, 1.25, 0.4, 1);
  }
  .nrg-level.empty {
    background: #6d6e66;
  }
  .nrg-level i {
    display: block;
    width: 34px;
    height: 4px;
    margin: 4px auto 0;
    border-radius: 2px;
    background: #111210;
  }

  .nrg-col {
    position: absolute;
    top: 78px;
    display: flex;
    justify-content: space-between;
    width: 196px;
    font-size: 15px;
  }
  .nrg-col i {
    font-style: normal;
    font-weight: 600;
    color: var(--sub);
  }
  .nrg-block {
    position: absolute;
    box-sizing: border-box;
    width: 196px;
    overflow: hidden;
    border-radius: 20px;
    padding: 9px 14px;
    color: #111210;
    transition:
      top 0.7s cubic-bezier(0.3, 1.25, 0.4, 1),
      height 0.7s cubic-bezier(0.3, 1.25, 0.4, 1);
  }
  .nrg-block.hollow {
    border: 2px dashed #6d6e66;
    color: var(--ink);
  }
  /* The house is drawn in ink: it is written in the colour of a tile. */
  .nrg-block.ink {
    color: var(--tile);
  }
  .nrg-name,
  .nrg-block .num {
    display: block;
    font-weight: 700;
  }
  .nrg-name {
    font-size: 14px;
  }
  .nrg-mini {
    position: absolute;
    top: 12px;
    right: 12px;
  }
  .nrg-mini svg {
    width: 26px;
    height: 26px;
  }
  .nrg-large-icon {
    position: absolute;
    right: 16px;
    bottom: 16px;
  }
  .nrg-large-icon svg {
    width: 64px;
    height: 64px;
  }
  .nrg-chevrons {
    position: absolute;
    left: 219px;
    display: flex;
    width: 42px;
  }
  .nrg-chevrons svg {
    width: 21px;
    height: 28px;
    stroke-width: 3;
    animation: nrg-push 1.4s ease-in-out infinite;
  }
  .nrg-chevrons svg + svg {
    animation-delay: 0.2s;
  }
  .nrg-foot {
    position: absolute;
    top: 447px;
    left: 0;
    width: 480px;
    text-align: center;
    font-size: 15px;
    font-weight: 600;
  }

  .nrg-says {
    box-sizing: border-box;
    padding: 0 24px;
    position: absolute;
    top: 82px;
    left: 0;
    width: 480px;
    margin: 0;
    text-align: center;
    font-size: 34px;
    font-weight: 700;
    line-height: 1.12;
    letter-spacing: -0.02em;
  }
  .nrg-total,
  .nrg-used,
  .nrg-note {
    position: absolute;
    left: 0;
    width: 480px;
    text-align: center;
  }
  .nrg-total {
    top: 164px;
  }
  .nrg-used {
    top: 263px;
    font-size: 15px;
    color: var(--sub);
  }
  .nrg-note {
    top: 287px;
    font-size: 15px;
    font-weight: 600;
  }
  .nrg-tiles {
    position: absolute;
    top: 314px;
    left: 17px;
    display: flex;
    width: 446px;
    height: 150px;
  }
  .nrg-tile {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    justify-content: flex-end;
    min-width: 0;
    padding: 12px;
  }
  .nrg-tile + .nrg-tile {
    margin-left: 10px;
  }
  .nrg-tile.sun {
    color: var(--sub);
  }
  .nrg-tile.sun.lit {
    color: #111210;
  }
  .nrg-tile .nrg-disc {
    position: absolute;
    top: 12px;
    left: 12px;
  }
  .nrg-tile.bat {
    justify-content: flex-start;
  }
  .nrg-tile.bat .nrg-label,
  .nrg-tile.bat .num,
  .nrg-tile.bat b,
  .nrg-tile.bat .nrg-arrow {
    z-index: 1;
  }
  .nrg-tile.bat b {
    position: absolute;
    left: 14px;
    font-size: 16px;
  }
  .nrg-tile.bat .num {
    position: relative;
  }
  .nrg-tile.bat .nrg-label {
    position: relative;
  }
  .nrg-arrow {
    position: absolute;
    top: 12px;
    right: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border-radius: 16px;
    background: #111210;
    color: #f4f4ee;
  }
  .nrg-tile.bat .nrg-arrow {
    top: auto;
    bottom: 10px;
  }
  .nrg-arrow svg {
    animation: nrg-up 1s ease-in-out infinite;
    animation-duration: inherit;
  }
  .nrg-arrow.down svg {
    animation-name: nrg-down;
  }

  .nrg-page {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .nrg-tabs {
    display: flex;
    flex: none;
  }
  .nrg-tab {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 48px;
    border-radius: 24px;
    background: var(--tile);
    font-size: 15px;
    font-weight: 700;
  }
  .nrg-tab + .nrg-tab {
    margin-left: 8px;
  }
  .nrg-tab.on {
    background: var(--accent);
    color: var(--on-accent);
  }
  .nrg-legend {
    display: flex;
    flex: none;
    min-height: 20px;
    margin: 12px 6px 0;
    font-size: 14px;
    color: var(--sub);
  }
  .nrg-legend span {
    display: flex;
    align-items: center;
    margin-right: 20px;
  }
  .nrg-legend i {
    width: 10px;
    height: 10px;
    margin-right: 6px;
    border-radius: 3px;
  }
  .nrg-bars {
    display: flex;
    flex: none;
    align-items: stretch;
    margin: auto 4px 0;
  }
  .nrg-hour {
    display: flex;
    flex: 1;
    flex-direction: column;
    justify-content: flex-end;
    align-items: center;
    position: relative;
    min-width: 0;
    border-radius: 4px;
  }
  .nrg-hour.read {
    background: var(--line);
  }
  .nrg-hour i {
    display: block;
    flex: none;
    width: 12px;
    margin-top: 2px;
    border-radius: 3px;
  }
  .nrg-hour i.nrg-none {
    height: 2px;
    background: var(--line);
  }
  .nrg-expected {
    position: absolute;
    bottom: 0;
    box-sizing: border-box;
    border: 1px dashed var(--sub);
    opacity: 0.6;
  }
  .nrg-axis {
    position: relative;
    flex: none;
    height: 18px;
    margin: 4px 4px 0;
    font-size: 11px;
    color: var(--sub);
  }
  .nrg-axis span {
    position: absolute;
    top: 0;
  }
  .nrg-read {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    font-size: 15px;
  }
  .nrg-figure-line {
    margin: 0 0 6px;
    text-align: center;
  }
  .nrg-line,
  .nrg-switch {
    display: flex;
    flex: none;
    align-items: center;
    min-height: 58px;
    box-sizing: border-box;
    margin-bottom: 8px;
    padding: 0 16px;
    border: 1px solid var(--edge);
    border-radius: 24px;
    background: var(--tile);
  }
  .nrg-line svg {
    flex: none;
    margin-right: 16px;
  }
  .nrg-line span {
    flex: 1;
    min-width: 0;
  }
  .nrg-line b,
  .nrg-line i {
    display: block;
  }
  .nrg-line i {
    font-size: 12px;
    font-style: normal;
    color: var(--sub);
  }
  .nrg-line strong {
    font-size: 18px;
  }
  .nrg-small {
    margin: auto 0 0;
    text-align: center;
    font-size: 13px;
    color: var(--sub);
  }
  .nrg-meter {
    display: flex;
    flex: none;
    align-items: flex-end;
    justify-content: space-between;
    margin-top: 16px;
  }
  .nrg-meter > span:last-child {
    display: block;
    text-align: right;
    font-size: 15px;
  }
  .nrg-meter b,
  .nrg-meter i {
    display: block;
  }
  .nrg-meter i {
    font-size: 13px;
    font-style: normal;
    color: var(--sub);
  }
  .nrg-battery {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .nrg-tank {
    position: relative;
    flex: none;
    width: 168px;
    overflow: hidden;
    border: 1px solid var(--edge);
    border-radius: 34px;
    background: var(--tile);
  }
  .nrg-tank b {
    position: absolute;
    bottom: 24px;
    width: 100%;
    text-align: center;
    font-size: 48px;
    color: #111210;
  }
  .nrg-level.empty ~ b {
    color: var(--ink);
  }
  .nrg-tank b small {
    font-size: 22px;
  }
  .nrg-stats {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    margin-left: 10px;
  }
  .nrg-stat {
    display: flex;
    flex: 1;
    flex-direction: column;
    justify-content: center;
    box-sizing: border-box;
    padding: 0 18px;
    border: 1px solid var(--edge);
    border-radius: 24px;
    background: var(--tile);
    font-size: 13px;
    color: var(--sub);
  }
  .nrg-stat .num {
    color: var(--ink);
  }
  .nrg-stat + .nrg-stat {
    margin-top: 6px;
  }
  .nrg-pair {
    display: flex;
    flex: none;
    height: 120px;
    margin-bottom: 8px;
  }
  .nrg-pair .nrg-stat + .nrg-stat {
    margin: 0 0 0 8px;
  }
  .nrg-switch {
    justify-content: space-between;
    min-height: 66px;
    text-align: left;
    font-size: 15px;
    font-weight: 700;
  }
  .nrg-flip {
    position: relative;
    width: 72px;
    height: 44px;
    border-radius: 22px;
    background: var(--line);
  }
  .nrg-flip::after {
    position: absolute;
    top: 6px;
    left: 6px;
    width: 32px;
    height: 32px;
    border-radius: 16px;
    background: #111210;
    content: '';
    transition: left 0.3s;
  }
  .nrg-flip.on {
    background: var(--accent);
  }
  .nrg-flip.on::after {
    left: 34px;
  }
  .nrg-list {
    flex: 1;
    min-height: 0;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
    touch-action: pan-y;
  }
  .nrg-row {
    position: relative;
    display: flex;
    align-items: center;
    width: 100%;
    height: 58px;
    box-sizing: border-box;
    margin-bottom: 6px;
    padding: 0 18px;
    overflow: hidden;
    border: 1px solid var(--edge);
    border-radius: 24px;
    background: var(--tile);
    text-align: left;
    touch-action: pan-y;
  }
  .nrg-row > i {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    background: var(--accent);
    opacity: 0.25;
  }
  .nrg-row > svg,
  .nrg-row > span,
  .nrg-row > b {
    position: relative;
  }
  .nrg-row > span {
    flex: 1;
    min-width: 0;
    margin: 0 14px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  @keyframes nrg-dots {
    to {
      stroke-dashoffset: -18.1;
    }
  }
  @keyframes nrg-halo {
    from {
      opacity: 0.1;
    }
    to {
      opacity: 0.24;
    }
  }
  @keyframes nrg-push {
    0%,
    100% {
      opacity: 0.2;
      transform: translateX(-4px);
    }
    50% {
      opacity: 1;
    }
  }
  @keyframes nrg-up {
    from {
      transform: translateY(3px);
    }
    to {
      transform: translateY(-3px);
    }
  }
  @keyframes nrg-down {
    from {
      transform: translateY(-3px);
    }
    to {
      transform: translateY(3px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .nrg-stage,
    .nrg-stage *,
    .nrg-flip::after {
      animation: none !important;
      transition: none !important;
    }
  }
`;
