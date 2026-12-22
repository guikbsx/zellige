// Whether a colour of the installation can be told from the ground it is drawn on (FR-044).
// The contrast of the text on it is the theme's to guarantee, whatever the colour; this is the
// other question, the one the person is warned of: an active tile that looks like a tile
// that is off. The yellow of the mockups sits at 1.15 to 1 from the paper, so the contrast of
// the guidelines would call it invisible: what tells it apart is its hue, which a distance
// between colours, in the space the eye is measured in, does count.
import { parseColor, type Rgb } from '@zellige/shared/theme/accent';
import { themeTokens } from '@zellige/shared/theme';

/** CIE76 between two colours: about 2.3 is the least a trained eye sees, 25 is a clear gap. */
const MIN_DISTANCE = 25;

type Lab = [number, number, number];

const channel = (value: number) => {
  const unit = value / 255;
  return unit <= 0.04045 ? unit / 12.92 : Math.pow((unit + 0.055) / 1.055, 2.4);
};

const curve = (value: number) => (value > 0.008856 ? Math.cbrt(value) : 7.787 * value + 16 / 116);

/** CIELAB, for a white of D65. */
function lab([red, green, blue]: Rgb): Lab {
  const [r, g, b] = [channel(red), channel(green), channel(blue)];
  const x = curve((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
  const y = curve(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = curve((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

const distance = (first: Rgb, second: Rgb) =>
  Math.hypot(...lab(first).map((v, i) => v - lab(second)[i]!));

/** True when the colour is too close to the paper or to a tile of the mode, to stand out on it. */
export function hardToTell(color: string, dark: boolean): boolean {
  const base = parseColor(color);
  if (!base) return false;
  const tokens = themeTokens(dark, color);
  return [tokens['--paper']!, tokens['--tile']!].some((ground) => {
    const found = parseColor(ground);
    return found !== undefined && distance(base, found) < MIN_DISTANCE;
  });
}
