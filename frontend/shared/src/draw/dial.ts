// The setpoint of a heating or a cooling as an arc of three quarters, on its large tile
// and on its full screen (specs/008, FR-010). Drawn only: the buttons are the holder's.
import { css, html, nothing, svg } from 'lit';

import type { Dial } from './templates/types';

const RADIUS = 81;

const LENGTH = RADIUS * Math.PI * 1.5;

// From the bottom left, clockwise, in the square of 216.
const PATH = 'M50.7 162.3A81 81 0 1 1 165.3 162.3';

function point(at: number): [number, number] {
  const angle = ((135 + 270 * at) * Math.PI) / 180;
  return [108 + RADIUS * Math.cos(angle), 105 + RADIUS * Math.sin(angle)];
}

const circle = (at: number, radius: number, look: string) => {
  const [x, y] = point(at);
  return svg`<circle class=${look} cx=${x} cy=${y} r=${radius}></circle>`;
};

export function dialFace(
  { word, note, room, ends, off }: Dial,
  { drag, picked }: { drag?: { at: number; text: string }; picked?: number } = {},
) {
  const shown = drag ? [{ ...ends[0]!, ...drag }] : ends;
  const two = shown.length > 1;
  const from = two ? shown[0]!.at : 0;
  const to = shown[shown.length - 1]!.at;
  return html`<span class=${`dial${off ? ' off' : ''}${two ? ' two' : ''}`}>
    <svg viewBox="0 0 216 216">
      <defs>
        <pattern
          id="h"
          width="9"
          height="9"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(35)"
        >
          <rect class="a" width="9" height="9"></rect>
          <rect class="b" x="7" width="2" height="9"></rect>
        </pattern>
      </defs>
      <path class="track" d=${PATH}></path>
      <path
        class="arc"
        d=${PATH}
        stroke="url(#h)"
        stroke-dasharray=${`${Math.max(0, to - from) * LENGTH} 999`}
        stroke-dashoffset=${-from * LENGTH}
      ></path>
      ${room === undefined ? nothing : circle(room, 3.5, 'room')}
      ${shown.map((end) => circle(end.at, 11, `knob ${two ? end.tone : ''}`))}
    </svg>
    <span class="dial-word">${word}</span>
    <span class="dial-figures"
      >${shown.map(
        (end, index) =>
          html`<span class=${`${two ? end.tone : ''}${two && index === picked ? ' picked' : ''}`}
            >${end.text}</span
          >`,
      )}</span
    >
    ${note ? html`<span class="dial-note">${note}</span>` : nothing}
  </span>`;
}

export const dialStyles = css`
  .dial {
    position: absolute;
    top: 0;
    left: 50%;
    width: 216px;
    height: 216px;
    margin-left: -108px;
    text-align: center;
  }
  .dial svg {
    position: absolute;
    left: 0;
    top: 0;
    width: 216px;
    height: 216px;
    fill: none;
    stroke-width: 15;
  }
  .dial .track {
    stroke: var(--line);
    opacity: 0.6;
  }
  .dial rect {
    stroke: none;
  }
  .dial .a {
    fill: var(--accent);
  }
  .dial .b {
    fill: var(--accent-stripe);
  }
  .dial.off .a,
  .dial.off .b {
    fill: var(--line);
  }
  .dial .knob {
    fill: var(--ink);
    stroke: var(--tile);
    stroke-width: 4;
  }
  .dial .knob.hot {
    stroke: var(--hot);
  }
  .dial .knob.cold {
    stroke: var(--cold);
  }
  .dial .room {
    fill: var(--ink);
    stroke: var(--paper);
    stroke-width: 2;
  }
  .dial-word,
  .dial-figures,
  .dial-note {
    position: absolute;
    left: 40px;
    right: 40px;
    top: 50px;
    overflow: hidden;
    white-space: nowrap;
    font-size: 12px;
    color: var(--sub);
  }
  .dial-figures {
    display: flex;
    justify-content: center;
    top: 70px;
    font-size: 44px;
    font-weight: 700;
    letter-spacing: -2px;
    line-height: 46px;
    color: var(--ink);
  }
  .dial.off .dial-figures {
    color: var(--sub);
  }
  .dial.two .dial-figures {
    font-size: 30px;
    letter-spacing: -1px;
  }
  .dial-figures span {
    padding: 0 6px;
    border-radius: 12px;
  }
  .dial-figures .hot {
    color: var(--hot);
  }
  .dial-figures .cold {
    color: var(--cold);
  }
  .dial-figures .picked.hot {
    background: var(--hot);
    color: var(--on-tone);
  }
  .dial-figures .picked.cold {
    background: var(--cold);
    color: var(--on-tone);
  }
  .dial-note {
    top: 120px;
  }
`;
