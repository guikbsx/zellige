// View A: the ring around the house and the wires that reach it. `arcsOf` turns the ring so
// that each arc faces its card, and every arrow points at the middle of the arc it fills.
import { reducedMotion } from '@zellige/shared/draw/motion';
import type { Flows, Source } from '@zellige/shared/energy/flows';

const CX = 240;
const CY = 260;
export const RADIUS = 74;
const AROUND = 2 * Math.PI * RADIUS;
/** Where each card stands, seen from the house: degrees, 0 to the right, clockwise. */
const CARD: Record<Source, number> = { bat: 90, sun: 192, grid: 348 };
/** In the order of the arcs, clockwise. */
export const SOURCES: Source[] = ['bat', 'sun', 'grid'];

/** `[turn, share of the battery, of the sun, of the grid, arrow of each]`. */
export type Arcs = [number, number, number, number, number, number, number];

const rounded = (value: number) => Math.round(value * 10_000) / 10_000;
const around = (degrees: number) => ((degrees % 360) + 360) % 360;

export function arcsOf({ share, home }: Flows): Arcs {
  const part = (key: Source) => (home && share[key] ? share[key] / home : 0);
  const middles: Record<string, number> = {};
  let start = 0;
  let x = 0;
  let y = 0;
  for (const key of SOURCES) {
    middles[key] = start + part(key) * 180;
    start += part(key) * 360;
    if (part(key)) {
      const want = ((CARD[key] - middles[key]!) * Math.PI) / 180;
      x += Math.cos(want);
      y += Math.sin(want);
    }
  }
  const turn = x || y ? around((Math.atan2(y, x) * 180) / Math.PI) : 0;
  const angle = (key: Source) => (part(key) ? around(turn + middles[key]!) : CARD[key]);
  return [
    turn,
    part('bat'),
    part('sun'),
    part('grid'),
    angle('bat'),
    angle('sun'),
    angle('grid'),
  ].map(rounded) as Arcs;
}

/** Between two states: angles take the short way, and an arrow stays on its arc's middle. */
export function between(from: Arcs, to: Arcs, t: number): Arcs {
  const turn = (a: number, b: number) => a + (((((b - a) % 360) + 540) % 360) - 180) * t;
  const g = to.map((b, j) =>
    j === 0 || j > 3 ? turn(from[j]!, b) : from[j]! + (b - from[j]!) * t,
  ) as Arcs;
  let start = 0;
  for (let j = 1; j <= 3; j++) {
    if (from[j]! > 0 && to[j]! > 0) g[j + 3] = g[0]! + (start + g[j]! / 2) * 360;
    start += g[j]!;
  }
  return g;
}

type Point = [number, number];

const n = (value: number) => Math.round(value * 10) / 10;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const polar = (deg: number, r: number): Point => {
  const a = (deg * Math.PI) / 180;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
};
const add = (p: Point, d: Point, k: number): Point => [p[0] + d[0] * k, p[1] + d[1] * k];
const pt = (p: Point) => `${n(p[0])} ${n(p[1])}`;

// Where a curve leaves its card: the point and the way out, sliding round the card's corner.
function exit(key: Source, deg: number): { p: Point; n: Point } {
  if (key === 'bat') {
    return { p: [240 + clamp(130 * Math.cos((deg * Math.PI) / 180), -90, 90), 382], n: [0, -1] };
  }
  const a = around(key === 'grid' ? 180 - deg : deg);
  // The point of the card's outline that faces the arrival: bottom, then corner, then side.
  const u =
    a <= 225 ? clamp((a - 192) / 33, 0, 1) * 64.3 : 64.3 + clamp((a - 225) / 37, 0, 1) * 47.3;
  let p: Point;
  let d: Point;
  if (u <= 47) {
    p = [86 + u, 178];
    d = [0, 1];
  } else if (u <= 81.6) {
    const t = (((u - 47) / 34.6) * Math.PI) / 2;
    d = [Math.sin(t), Math.cos(t)];
    p = [133 + 22 * d[0], 156 + 22 * d[1]];
  } else {
    p = [155, 156 - (u - 81.6)];
    d = [1, 0];
  }
  if (key === 'grid') {
    p = [480 - p[0], p[1]];
    d = [-d[0], d[1]];
  }
  return { p, n: d };
}

// One curve between a card and the ring, square to both.
function curve(key: Source, deg: number, gap: number, ring: number) {
  const e = exit(key, deg);
  const dir = polar(deg, 1);
  const r: Point = [dir[0] - CX, dir[1] - CY];
  const a = add(e.p, e.n, gap);
  const b = polar(deg, ring);
  const k = clamp(Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.45, 6, 70);
  return { e, r, a, c1: add(a, e.n, k), c2: add(b, r, k), b };
}

export interface Wire {
  /** The curve, and the arrow head at its end. */
  d: string;
  head: string;
}

export interface Ring {
  /** `stroke-dasharray` and `stroke-dashoffset` of each arc. */
  arcs: Record<Source, { dash: string; offset: number }>;
  /** Into the house, from each card. */
  into: Record<Source, Wire>;
  /** Out of the house: to the battery that charges, to the grid that buys. */
  out: Record<'bat' | 'grid', Wire>;
  /** A source that gives nothing. */
  idle: Record<Source, string>;
}

export function ringOf(g: Arcs): Ring {
  const ring = { arcs: {}, into: {}, out: {}, idle: {} } as Ring;
  const live = [g[1], g[2], g[3]].filter((x) => x > 0.0005).length;
  let start = 0;
  SOURCES.forEach((key, i) => {
    const share = g[1 + i]!;
    const length = share * AROUND;
    const cut = live > 1 && share > 0.0005 ? 4 : 0;
    const drawn = share > 0.0005 ? Math.max(length - cut, 2) : 0;
    const from = ((((g[0] / 360) * AROUND + start + cut / 2) % AROUND) + AROUND) % AROUND;
    ring.arcs[key] = { dash: `${n(drawn)} ${n(AROUND - drawn)}`, offset: n(-from) };
    start += length;

    const angle = g[4 + i]!;
    const into = curve(key, angle, 0, 90);
    const side: Point = [-into.r[1], into.r[0]];
    const base = polar(angle, 92);
    ring.into[key] = {
      d: `M${pt(into.a)}C${pt(into.c1)} ${pt(into.c2)} ${pt(into.b)}`,
      head: `M${pt(polar(angle, 80))}L${pt(add(base, side, 8))}L${pt(add(base, side, -8))}z`,
    };
    const idle = curve(key, CARD[key], 0, 81);
    ring.idle[key] = `M${pt(idle.a)}C${pt(idle.c1)} ${pt(idle.c2)} ${pt(idle.b)}`;
  });
  for (const key of ['bat', 'grid'] as const) {
    const c = curve(key, CARD[key], 9, 82);
    const side: Point = [-c.e.n[1], c.e.n[0]];
    const base = add(c.e.p, c.e.n, 12);
    ring.out[key] = {
      d: `M${pt(c.b)}C${pt(c.c2)} ${pt(c.c1)} ${pt(c.a)}`,
      head: `M${pt(c.e.p)}L${pt(add(base, side, 8))}L${pt(add(base, side, -8))}z`,
    };
  }
  return ring;
}

/** Seconds for one dot to reach the next: the stronger, the faster. */
export function pace(watts: number) {
  if (!watts) return 2;
  const speed = 2.2 - ((Math.log10(Math.abs(watts)) - 1.48) / 2.47) * 1.9;
  return Math.round(Math.max(0.3, Math.min(2.2, speed)) * 100) / 100;
}

/** The ring on its way to what the flows ask: 22 steps of 32 ms. */
export class Turning {
  private shown: Arcs | undefined;

  private asked = '';

  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly redraw: () => void) {}

  to(target: Arcs): Arcs {
    if (this.shown && String(target) === this.asked) return this.shown;
    this.asked = String(target);
    this.stop();
    const from = this.shown;
    if (!from || reducedMotion()) return (this.shown = target);
    let step = 0;
    this.timer = setInterval(() => {
      const t = ++step / 22;
      this.shown = step < 22 ? between(from, target, t * t * (3 - 2 * t)) : target;
      if (step >= 22) this.stop();
      this.redraw();
    }, 32);
    return from;
  }

  stop() {
    clearInterval(this.timer);
    this.timer = undefined;
  }
}
