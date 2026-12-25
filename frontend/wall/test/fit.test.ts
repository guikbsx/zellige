// @vitest-environment happy-dom
// A figure that does not fit its tile is drawn smaller, down to a floor, then on two lines
// (fit.ts). The test tool has no layout: the widths are stood in for, from the words.
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Commands } from '../src/commands';
import { FLOOR, fitFigure, fitFigures, fitting, roomOf } from '@zellige/shared/draw/fit';
import { ZelligeTile } from '@zellige/shared/draw/tile';
import { entity, fakeHass, states, tile } from './fake';

const SPEED = entity('select.speed', 'calm', { friendly_name: 'Speed' });
const LONG = 'ridiculous_speed_of_light_in_a_vacuum';

/** A figure as wide as its words and its size say, and no wider than its max-width once wrapped. */
function width(figure: HTMLElement, perLetter: number) {
  const full = (figure.textContent ?? '').trim().length * perLetter;
  const own = full * Number(figure.style.getPropertyValue('--fit') || 1);
  return figure.classList.contains('wrapped')
    ? Math.min(own, Number.parseFloat(figure.style.maxWidth))
    : own;
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('how a figure is fitted', () => {
  it('leaves a figure that has the room at its full size', () => {
    expect(fitting(100, 135)).toEqual({ scale: 1, wrapped: false });
    // A half pixel of rounding is not an overflow.
    expect(fitting(135.4, 135)).toEqual({ scale: 1, wrapped: false });
  });

  it('shrinks it in proportion when it has too little', () => {
    expect(fitting(200, 150)).toEqual({ scale: 0.75, wrapped: false });
  });

  it('stops at the floor, and wraps what is still too wide', () => {
    expect(FLOOR).toBe(0.5);
    expect(fitting(410, 135)).toEqual({ scale: FLOOR, wrapped: true });
    // Exactly the floor is a fit, not a wrap.
    expect(fitting(270, 135)).toEqual({ scale: FLOOR, wrapped: false });
  });

  it('asks for nothing from a room that was not measured', () => {
    expect(fitting(410, 0)).toEqual({ scale: 1, wrapped: false });
    expect(fitting(410, -12)).toEqual({ scale: 1, wrapped: false });
  });
});

describe('drawing a figure', () => {
  const figure = (text: string) => {
    const element = document.createElement('span');
    element.className = 'figure';
    element.textContent = text;
    Object.defineProperty(element, 'offsetWidth', { get: () => width(element, 10) });
    return element;
  };

  it('does not touch a figure that fits', () => {
    const element = figure('Calm');

    fitFigure(element, 135);

    expect(element.style.getPropertyValue('--fit')).toBe('');
    expect(element.classList.contains('wrapped')).toBe(false);
    expect(element.style.maxWidth).toBe('');
  });

  it('draws it smaller, with the part of its size that fits', () => {
    const element = figure('Energetic mode');

    fitFigure(element, 100);

    expect(element.style.getPropertyValue('--fit')).toBe(String(100 / 140));
    expect(element.classList.contains('wrapped')).toBe(false);
  });

  it('puts it on two lines, held to its room, when the floor is not enough', () => {
    const element = figure('Ridiculous speed of the light in a vacuum');

    fitFigure(element, 135);

    expect(element.style.getPropertyValue('--fit')).toBe(String(FLOOR));
    expect(element.classList.contains('wrapped')).toBe(true);
    expect(element.style.maxWidth).toBe('135px');
  });

  it('forgets what it was when the words change to something that fits', () => {
    const element = figure('Ridiculous speed of the light in a vacuum');
    fitFigure(element, 135);

    element.textContent = 'Calm';
    fitFigure(element, 135);

    expect(element.style.getPropertyValue('--fit')).toBe('');
    expect(element.classList.contains('wrapped')).toBe(false);
    expect(element.style.maxWidth).toBe('');
  });

  it('looks twice when the width is not quite in proportion to the size', () => {
    const element = document.createElement('span');
    element.className = 'figure';
    element.textContent = 'x';
    // A text that is 4 px wider than the proportion says, at every size but the full one.
    Object.defineProperty(element, 'offsetWidth', {
      get: () =>
        200 * Number(element.style.getPropertyValue('--fit') || 1) +
        (element.style.getPropertyValue('--fit') ? 4 : 0),
    });

    fitFigure(element, 150);

    expect(element.offsetWidth).toBeLessThanOrEqual(150.5);
    expect(element.classList.contains('wrapped')).toBe(false);
  });
});

describe('the room a layout leaves to a figure', () => {
  /** A medium tile: the figure across from the circle, the name on a line of its own. */
  function flat(name: number, margins = 'margin-left:8px') {
    const face = document.createElement('div');
    face.className = 'face';
    face.style.padding = '11px';
    face.innerHTML =
      `<span class="top"><span class="circle"></span><span class="figure" style="${margins}">Calm</span></span>` +
      '<span class="label"><span class="name">N</span></span>';
    document.body.append(face);
    Object.defineProperty(face, 'clientWidth', { value: 218 });
    Object.defineProperty(face.querySelector('.circle'), 'offsetWidth', { value: 40 });
    Object.defineProperty(face.querySelector('.name'), 'scrollWidth', { value: name });
    return face.querySelector<HTMLElement>('.figure')!;
  }

  it('is what is left of the face beside the circle', () => {
    // 218 − 22 of padding − 40 for the circle − 8 of margin.
    expect(roomOf(flat(50))).toBe(148);
  });

  it('is the same however long the name is, which has a line of its own', () => {
    expect(roomOf(flat(400))).toBe(148);
  });

  it('leaves the chevron in the corner its room', () => {
    expect(roomOf(flat(50, 'margin-left:8px;margin-right:20px'))).toBe(128);
  });

  it('is the width of a large tile, with as much room on each side of the figure', () => {
    const layer = document.createElement('span');
    layer.className = 'layer';
    layer.innerHTML = '<span class="figure" style="left:16px">71 %</span>';
    document.body.append(layer);
    Object.defineProperty(layer, 'clientWidth', { value: 216 });

    expect(roomOf(layer.querySelector<HTMLElement>('.figure')!)).toBe(216 - 16 - 16);
  });

  it('is the whole face for a figure under the circle, on a line of its own', () => {
    const figure = flat(50, 'margin:0');
    const face = figure.closest<HTMLElement>('.face')!;
    face.style.flexDirection = 'column';
    face.append(figure);

    expect(roomOf(figure)).toBe(218 - 22);
  });

  it('is nothing for a figure that is not in a layout', () => {
    expect(roomOf(document.createElement('span'))).toBe(0);
  });
});

describe('the figure of a tile', () => {
  // 10 px a letter, 218 px of tile, 36 px of circle, 7 px a letter of the name.
  function layout() {
    const sized = (name: string, value: (element: HTMLElement) => number) =>
      vi.spyOn(HTMLElement.prototype, name as 'offsetWidth', 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        return value(this);
      });
    sized('offsetWidth', (element) =>
      element.classList.contains('figure')
        ? width(element, 10)
        : element.classList.contains('circle')
          ? 36
          : 0,
    );
    sized('clientWidth', (element) => (element.classList.contains('face') ? 218 : 0));
    sized('scrollWidth', (element) =>
      element.classList.contains('name') ? (element.textContent ?? '').length * 7 : 0,
    );
  }

  async function mount(state: string) {
    layout();
    const { hass } = fakeHass(states({ ...SPEED, state }));
    const element = new ZelligeTile();
    element.commands = new Commands(() => element.requestUpdate());
    element.hass = hass;
    element.tile = tile('select.speed', { size: 'medium' });
    document.body.append(element);
    await element.updateComplete;
    const figure = () => element.shadowRoot!.querySelector<HTMLElement>('.figure')!;
    return { element, figure, hass };
  }

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
  });

  it('is fitted once the tile is drawn', async () => {
    // "word " and 37 letters: 420 px at full size, for a room of 152.
    const { figure } = await mount(LONG);

    expect(figure().style.getPropertyValue('--fit')).toBe(String(FLOOR));
    expect(figure().classList.contains('wrapped')).toBe(true);
  });

  it('is left at its full size when it is short', async () => {
    const { figure } = await mount('calm');

    expect(figure().style.getPropertyValue('--fit')).toBe('');
    expect(figure().classList.contains('wrapped')).toBe(false);
  });

  it('is fitted again when the state brings other words', async () => {
    const { element, figure, hass } = await mount(LONG);
    const say = async (state: string) => {
      element.hass = { ...hass, states: states({ ...SPEED, state }) };
      await element.updateComplete;
    };
    expect(figure().style.getPropertyValue('--fit')).toBe(String(FLOOR));

    await say('calm');
    expect(figure().style.getPropertyValue('--fit')).toBe('');
    expect(figure().classList.contains('wrapped')).toBe(false);

    await say(LONG);
    expect(figure().style.getPropertyValue('--fit')).toBe(String(FLOOR));
    expect(figure().classList.contains('wrapped')).toBe(true);
  });

  it('is fitted again when the font arrives, and stops listening when the tile goes', async () => {
    const fonts = new EventTarget();
    Object.defineProperty(document, 'fonts', { value: fonts, configurable: true });
    const removed = vi.spyOn(fonts, 'removeEventListener');
    const { element, figure } = await mount('calm');
    expect(figure().style.getPropertyValue('--fit')).toBe('');

    // A font that is wider than the one the page started with.
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.classList.contains('figure')
        ? width(this, 40)
        : this.classList.contains('circle')
          ? 36
          : 0;
    });
    fonts.dispatchEvent(new Event('loadingdone'));

    expect(figure().style.getPropertyValue('--fit')).not.toBe('');

    element.remove();
    expect(removed).toHaveBeenCalledWith('loadingdone', expect.any(Function));
    // @ts-expect-error The page has no `fonts` in the test tool unless a test gives it.
    delete document.fonts;
  });

  it('is not measured again by a tile drawn with the same words', async () => {
    const { element, figure, hass } = await mount(LONG);
    expect(figure().style.getPropertyValue('--fit')).toBe(String(FLOOR));
    const read = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get');
    read.mockClear();

    element.hass = { ...hass };
    element.requestUpdate();
    await element.updateComplete;

    expect(read).not.toHaveBeenCalled();
  });

  it('is not fitted by a page that is not laid out', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(0);
    const figure = document.createElement('div');
    figure.innerHTML =
      '<span class="face"><span class="figure">Ridiculous speed of light</span></span>';

    fitFigures(figure);

    expect(figure.querySelector<HTMLElement>('.figure')!.style.getPropertyValue('--fit')).toBe('');
  });
});
