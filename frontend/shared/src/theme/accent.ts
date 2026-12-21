// What the colour of the installation brings along: the text that sits on it,
// its stripes and its halo (FR-033). Whatever the colour, the text reads at 4.5
// to 1 at least.
export type Rgb = [number, number, number];

export const INK = '#111210';
export const WHITE = '#FFFFFF';
export const BLACK = '#000000';
const MIN_CONTRAST = 4.5;

/** `#RRGGBB` as three numbers, or nothing when it is anything else. */
export function parseColor(color: string): Rgb | undefined {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color.trim());
  if (!match) return undefined;
  return [parseInt(match[1]!, 16), parseInt(match[2]!, 16), parseInt(match[3]!, 16)];
}

const channel = (value: number) => {
  const unit = value / 255;
  return unit <= 0.03928 ? unit / 12.92 : Math.pow((unit + 0.055) / 1.055, 2.4);
};

/** The relative luminance of the web accessibility guidelines, 0 to 1. */
export function luminance([red, green, blue]: Rgb): number {
  return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
}

/** The contrast of two colours, 1 to 21. */
export function contrast(first: Rgb, second: Rgb): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light! + 0.05) / (dark! + 0.05);
}

/** `amount` of `to` mixed into `from`, 0 to 1. */
export function mix(from: Rgb, to: Rgb, amount: number): Rgb {
  const at = (index: number) => Math.round(from[index]! + (to[index]! - from[index]!) * amount);
  return [at(0), at(1), at(2)];
}

export function hex(color: Rgb): string {
  return `#${color.map((value) => value.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

const rgb = (color: string) => parseColor(color)!;

/** Black or white, whichever reads better on the colour. */
export function inkOn(color: Rgb): string {
  const candidates = [INK, WHITE].sort((a, b) => contrast(color, rgb(b)) - contrast(color, rgb(a)));
  if (contrast(color, rgb(candidates[0]!)) >= MIN_CONTRAST) return candidates[0]!;
  // The soft black of the theme falls short on the middle colours: pure black
  // or white always reaches 4.58.
  return contrast(color, rgb(BLACK)) >= contrast(color, rgb(WHITE)) ? BLACK : WHITE;
}

/** The ink mixed back toward the colour, as far as it stays at 4.5 to 1. */
function softInk(ink: Rgb, color: Rgb, under: Rgb[]): Rgb {
  for (const amount of [0.3, 0.2, 0.1]) {
    const soft = mix(ink, color, amount);
    if (under.every((ground) => contrast(soft, ground) >= MIN_CONTRAST)) return soft;
  }
  return ink;
}

/** The stripes, darker than the colour as far as the text stays readable. */
function stripeOf(color: Rgb, ink: Rgb): Rgb {
  for (const amount of [0.12, 0.08, 0.04]) {
    const stripe = mix(color, [0, 0, 0], amount);
    if (contrast(ink, stripe) >= MIN_CONTRAST) return stripe;
  }
  return color;
}

export type Accent = {
  color: string;
  stripe: string;
  ink: string;
  soft: string;
  halo: (alpha: number) => string;
};

// The yellow of the mockups keeps its hand-picked values.
const YELLOW = '#FFE14D';

export function accentOf(color: string): Accent {
  const base = parseColor(color) ?? rgb(YELLOW);
  const chosen = hex(base);
  const ink = rgb(chosen === YELLOW ? INK : inkOn(base));
  const yellow = chosen === YELLOW;
  const stripe = yellow ? rgb('#F2CC1F') : stripeOf(base, ink);
  return {
    color: chosen,
    stripe: hex(stripe),
    ink: hex(ink),
    soft: yellow ? '#4A4A3E' : hex(softInk(ink, base, [base, stripe])),
    halo: (alpha) => `rgba(${base.join(', ')}, ${alpha})`,
  };
}
