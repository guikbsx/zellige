// The pictures of what opens (specs/008, FR-010): a shutter, a curtain, a garage, a
// valve, drawn in CSS from the position the device reports, the same on a tile and on
// a full screen. Nothing Chrome 67 lacks: each colour stop is written on its own.
import { css, html, nothing, type TemplateResult } from 'lit';

export type SceneKind =
  'shutter' | 'blind' | 'curtain' | 'awning' | 'window' | 'garage' | 'gate' | 'door' | 'valve';

export interface Scene {
  kind: SceneKind;
  /** The part of the opening that is covered, from 0 to 1; for an awning, the part rolled out. */
  closed: number;
  /** How far open the slats are, from 0 to 1. */
  tilt?: number | undefined;
  /** Water in the pipe of a valve, rather than gas. */
  water?: boolean;
}

const KINDS: Record<string, SceneKind> = {
  blind: 'blind',
  curtain: 'curtain',
  awning: 'awning',
  window: 'window',
  garage: 'garage',
  gate: 'gate',
  door: 'door',
};

export const sceneKind = (domain: string, deviceClass: unknown): SceneKind =>
  domain === 'valve' ? 'valve' : (KINDS[String(deviceClass)] ?? 'shutter');

// What stays drawn when nothing is covered, so that the handle stays in sight (FR-012).
const LEAST = 8;

const covered = (part: number) => Math.round(LEAST + (100 - LEAST) * part);

// The slats of a blind: the more open, the thinner.
function slats(tilt: number) {
  const thick = Math.round(16 - 10 * tilt);
  return (
    `background-image:repeating-linear-gradient(to bottom,var(--accent) 0,` +
    `var(--accent) ${thick}px,transparent ${thick}px,transparent 20px)`
  );
}

const sky = () =>
  html`<span class="sun"></span><span class="hill one"></span><span class="hill two"></span>`;

function drawn({ kind, closed, tilt, water }: Scene): TemplateResult {
  const part = Math.min(1, Math.max(0, closed));
  switch (kind) {
    case 'curtain': {
      const width = `width:${Math.round(8 + 42 * part)}%`;
      return html`${sky()}<span class="drape left" style=${width}></span
        ><span class="drape right" style=${width}><span class="grip"></span></span>`;
    }
    case 'awning':
      return html`<span class="wall-of"></span
        ><span class="canvas" style=${`height:${covered(part)}%`}
          ><span class="grip"></span
        ></span>`;
    case 'blind':
      return html`${sky()}<span
          class=${tilt === undefined ? 'leaf' : 'leaf slats'}
          style=${`height:${covered(part)}%;${tilt === undefined ? '' : slats(tilt)}`}
          ><span class="grip"></span
        ></span>`;
    case 'gate':
      // It slides aside to open.
      return html`<span class="post left"></span><span class="post right"></span
        ><span class="bars" style=${`width:${Math.round(10 + 74 * part)}%`}
          ><span class="grip"></span
        ></span>`;
    case 'door':
      return html`<span class="frame-of"
        ><span class="board" style=${`width:${Math.round(18 + 82 * part)}%`}
          ><span class="knob-of"></span></span
      ></span>`;
    case 'garage':
      return html`<span class="hole"></span
        ><span class="leaf metal" style=${`height:${covered(part)}%`}
          ><span class="grip"></span
        ></span>`;
    case 'valve':
      return html`<span class="stem"></span>
        <span class="wheel" style=${`transform:rotate(${Math.round((1 - part) * 90)}deg)`}
          ><span class="spoke"></span><span class="spoke across"></span><span class="hub"></span
        ></span>
        <span class="pipe"
          ><span
            class=${water ? 'flow water' : 'flow'}
            style=${`width:${Math.round((1 - part) * 100)}%`}
          ></span
        ></span>`;
    default:
      return html`${sky()}<span class="leaf" style=${`height:${covered(part)}%`}
          ><span class="grip"></span
        ></span>`;
  }
}

/** The picture of `scene`, filling the box that holds it. */
export const sceneOf = (scene: Scene | undefined) =>
  scene
    ? html`<span class=${`scene ${scene.kind}`} aria-hidden="true">${drawn(scene)}</span>`
    : nothing;

export const sceneStyles = css`
  .scene,
  .scene > span {
    position: absolute;
    display: block;
  }
  .scene {
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    overflow: hidden;
    background: linear-gradient(#2c3a63, #676b92);
  }
  .scene .sun {
    top: 18%;
    right: 20%;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: #fff3b8;
  }
  .scene .hill {
    bottom: -22%;
    height: 46%;
    border-radius: 50%;
    background: #2f4a45;
  }
  .scene .hill.one {
    left: -24%;
    width: 92%;
  }
  .scene .hill.two {
    right: -30%;
    bottom: -28%;
    width: 90%;
    background: #263d38;
  }
  .scene .leaf,
  .scene .canvas {
    top: 0;
    left: 0;
    right: 0;
    background-color: var(--accent);
    background-image: repeating-linear-gradient(
      to bottom,
      transparent 0,
      transparent 22px,
      rgba(0, 0, 0, 0.16) 22px,
      rgba(0, 0, 0, 0.16) 25px
    );
  }
  .scene .leaf.slats {
    background-color: transparent;
  }
  .scene .grip {
    position: absolute;
    right: 16px;
    bottom: 9px;
    width: 40px;
    height: 5px;
    border-radius: 3px;
    background: var(--on-accent);
  }
  .scene .drape {
    top: 0;
    bottom: 0;
    background: repeating-linear-gradient(
      to right,
      var(--accent) 0,
      var(--accent) 16px,
      var(--accent-stripe) 16px,
      var(--accent-stripe) 24px
    );
  }
  .scene .drape.left {
    left: 0;
  }
  .scene .drape.right {
    right: 0;
  }
  .scene .drape .grip {
    right: auto;
    left: 4px;
    bottom: 26%;
    width: 30px;
  }
  .scene.awning,
  .scene.gate,
  .scene.door,
  .scene.garage,
  .scene.valve {
    background: var(--tile);
  }
  .scene .wall-of {
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    background: #3d3f38;
  }
  .scene .canvas {
    background-image: repeating-linear-gradient(
      to right,
      transparent 0,
      transparent 29px,
      var(--accent-stripe) 29px,
      var(--accent-stripe) 58px
    );
  }
  .scene .hole {
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    background: #20211d;
  }
  .scene .leaf.metal {
    background-color: #4a4c45;
  }
  .scene .leaf.metal .grip {
    right: 50%;
    margin-right: -20px;
    background: var(--ink);
  }
  .scene .post {
    top: 6%;
    bottom: 6%;
    width: 6%;
    background: #6d6f66;
  }
  .scene .post.left {
    left: 3%;
  }
  .scene .post.right {
    right: 3%;
  }
  .scene .bars {
    top: 18%;
    bottom: 8%;
    left: 9%;
    border-top: 6px solid #8a8c82;
    border-bottom: 6px solid #8a8c82;
    background: repeating-linear-gradient(
      to right,
      #8a8c82 0,
      #8a8c82 6px,
      transparent 6px,
      transparent 18px
    );
  }
  .scene .bars .grip {
    right: 4px;
    bottom: 50%;
    width: 24px;
    background: var(--accent);
  }
  .scene .frame-of {
    top: 4%;
    bottom: 0;
    left: 18%;
    right: 18%;
    border: 3px solid #5d5f57;
    border-bottom: 0;
    background: #141512;
  }
  .scene .board {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    display: block;
    background: #7a7c72;
  }
  .scene .knob-of {
    position: absolute;
    right: 8px;
    top: 50%;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #1d1e1a;
  }
  .scene .stem {
    left: 50%;
    top: 36%;
    bottom: 30%;
    width: 16%;
    margin-left: -8%;
    background: #6d6f66;
  }
  .scene .wheel {
    left: 50%;
    top: 14%;
    width: 116px;
    height: 116px;
    margin-left: -58px;
    box-sizing: border-box;
    border: 12px solid var(--accent);
    border-radius: 50%;
  }
  .scene .spoke {
    position: absolute;
    left: 50%;
    top: 0;
    bottom: 0;
    width: 10px;
    margin-left: -5px;
    background: var(--accent);
  }
  .scene .spoke.across {
    left: 0;
    right: 0;
    top: 50%;
    bottom: auto;
    width: auto;
    height: 10px;
    margin: -5px 0 0;
  }
  .scene .hub {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 30px;
    height: 30px;
    margin: -15px 0 0 -15px;
    border-radius: 50%;
    background: var(--ink);
  }
  .scene .pipe {
    left: 0;
    right: 0;
    bottom: 14%;
    height: 20%;
    border-top: 8px solid #5d5f57;
    border-bottom: 8px solid #5d5f57;
    background: #3d3f38;
  }
  .scene .flow {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    display: block;
    background: var(--accent);
  }
  .scene .flow.water {
    background: var(--cold);
  }
`;
