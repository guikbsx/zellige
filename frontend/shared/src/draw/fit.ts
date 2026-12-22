// The big figure of a tile (a value, a mode, a time) is drawn at its full size when it has
// the room, and smaller when it has not, down to a floor: the way Swift's
// minimumScaleFactor does. Past the floor it goes on two lines, and is cut with an
// ellipsis after that. Chrome 67 has no container queries: the room is measured.

/** How small a figure may get, as a part of its size. */
export const FLOOR = 0.5;

/** What a figure leaves to its label, at most, as a part of the width of the tile. */
const LABEL_SHARE = 0.4;

/** The room kept between a figure and what stands beside it, when the layout gives none. */
const GAP = 6;

/** A half pixel of rounding is not an overflow. */
const SLACK = 0.5;

export interface Fit {
  /** The part of its full size the figure is drawn at: 1 when it fits. */
  scale: number;
  /** The figure does not fit even at the floor: it goes on two lines. */
  wrapped: boolean;
}

/** How a figure that is `natural` px wide at full size is drawn in `room` px. */
export function fitting(natural: number, room: number): Fit {
  // A room that was not measured (a page that is not drawn) asks for nothing.
  if (room <= 0 || natural <= room + SLACK) return { scale: 1, wrapped: false };
  const scale = Math.max(FLOOR, room / natural);
  return { scale, wrapped: natural * scale > room + SLACK };
}

const px = (value: string) => Number.parseFloat(value) || 0;

/** The width the layout of its tile leaves to a figure. */
export function roomOf(figure: HTMLElement): number {
  const own = getComputedStyle(figure);
  const layer = figure.closest<HTMLElement>('.layer');
  if (layer) {
    // On a large tile the figure stands at the left, what it counts at the right.
    const left = px(own.left);
    const what = layer.querySelector<HTMLElement>('.what');
    const beside =
      what && what.offsetWidth > 0
        ? what.offsetWidth + px(getComputedStyle(what).right) + GAP
        : left;
    return layer.clientWidth - left - beside;
  }
  const face = figure.closest<HTMLElement>('.face');
  if (!face) return 0;
  const style = getComputedStyle(face);
  const inner = face.clientWidth - px(style.paddingLeft) - px(style.paddingRight);
  // The name keeps what it needs to be read, up to a share of the tile; the line under it
  // is the first to be cut.
  const name = face.querySelector<HTMLElement>('.name');
  const circle = face.querySelector<HTMLElement>('.circle');
  const label = Math.min(
    Math.max(circle?.offsetWidth ?? 0, name?.scrollWidth ?? 0),
    inner * LABEL_SHARE,
  );
  return inner - label - px(own.marginLeft);
}

/** Draws one figure at the size that fits `room`. */
export function fitFigure(figure: HTMLElement, room: number) {
  figure.classList.remove('wrapped');
  figure.style.removeProperty('--fit');
  figure.style.removeProperty('max-width');
  const natural = figure.offsetWidth;
  let { scale, wrapped } = fitting(natural, room);
  if (scale < 1) {
    figure.style.setProperty('--fit', String(scale));
    // The width of a text is not quite proportional to its size: a second look.
    for (let pass = 0; pass < 2 && !wrapped && figure.offsetWidth > room + SLACK; pass++) {
      scale = Math.max(FLOOR, scale * (room / figure.offsetWidth));
      wrapped = scale === FLOOR && figure.offsetWidth > room + SLACK;
      figure.style.setProperty('--fit', String(scale));
    }
  }
  if (wrapped) {
    figure.classList.add('wrapped');
    figure.style.maxWidth = `${room}px`;
  }
}

// What a figure was fitted to, so that a tile drawn again with the same words reads nothing
// from the layout.
const fitted = new WeakMap<HTMLElement, string>();

/** Fits every figure under `root`; `again` forgets what was fitted (the font has changed). */
export function fitFigures(root: ParentNode, again = false) {
  for (const figure of root.querySelectorAll<HTMLElement>('.figure')) {
    const key = figure.parentElement?.textContent ?? '';
    if (!again && fitted.get(figure) === key) continue;
    const room = roomOf(figure);
    // Not laid out yet: nothing to fit to, and nothing remembered.
    if (room <= 0) continue;
    fitFigure(figure, room);
    fitted.set(figure, key);
  }
}

/** Calls back when a font has been loaded, which changes the width of every text. */
export function onFontLoaded(page: Document, callback: () => void): () => void {
  const fonts = page.fonts as FontFaceSet | undefined;
  if (!fonts?.addEventListener) return () => {};
  fonts.addEventListener('loadingdone', callback);
  return () => fonts.removeEventListener('loadingdone', callback);
}
