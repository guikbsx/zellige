// `custom:zellige-card` (specs/007, contracts/dashboards.md): the wall inside a card of a
// dashboard. It is small on purpose: the wall is loaded when a first card is drawn.
import type { Hass } from '@zellige/shared/hass';

import { loader } from './load';
import { say } from './words';

/** What the card reads and writes of the wall it holds. */
type Wall = HTMLElement & { card?: string; hass?: Hass };

const STYLE = ':host{display:block;position:relative;overflow:hidden}';

export class ZelligeCard extends HTMLElement {
  private screen = '';

  private homeAssistant: Hass | undefined;

  private place: string | undefined;

  private wall: Wall | undefined;

  /** The page of the screen shown, which the wall says: a square until it does. */
  private shape = { width: 1, height: 1 };

  private observer: ResizeObserver | undefined;

  private loading = false;

  setConfig(config: { screen?: unknown } | undefined) {
    const screen = config?.screen;
    if (typeof screen !== 'string' || !screen) throw new Error(say('card_no_screen'));
    this.screen = screen;
    if (this.wall) this.wall.card = screen;
  }

  set hass(hass: Hass) {
    this.homeAssistant = hass;
    if (this.wall) this.wall.hass = hass;
  }

  /** `panel` in a view that holds this card alone, on the whole page. */
  set layout(place: string | undefined) {
    this.place = place;
    this.fit();
  }

  getCardSize() {
    return 8;
  }

  connectedCallback() {
    if (!this.shadowRoot) {
      const style = document.createElement('style');
      style.textContent = STYLE;
      this.attachShadow({ mode: 'open' }).appendChild(style);
    }
    window.addEventListener('resize', this.fit);
    if (window.ResizeObserver) {
      this.observer = new ResizeObserver(this.fit);
      this.observer.observe(this);
    }
    // Where the card stands is known once the page has been laid out.
    requestAnimationFrame(this.fit);
    this.draw();
  }

  disconnectedCallback() {
    window.removeEventListener('resize', this.fit);
    this.observer?.disconnect();
  }

  private draw() {
    if (this.wall || this.loading) return;
    this.loading = true;
    loader.wall().then(
      () => {
        const wall = document.createElement('zellige-wall') as Wall;
        wall.card = this.screen;
        if (this.homeAssistant) wall.hass = this.homeAssistant;
        wall.addEventListener('zellige-shape', (event) => {
          this.shape = (event as CustomEvent<{ width: number; height: number }>).detail;
          this.fit();
        });
        this.wall = wall;
        this.shadowRoot!.appendChild(wall);
      },
      (error: unknown) => {
        // Tried again the next time the card comes on a page.
        this.loading = false;
        console.error('Zellige: the wall could not be loaded', error);
      },
    );
  }

  // The wall draws itself in the room it is given: the card gives it a height. In a panel view,
  // what is left of the window under the bar of Home Assistant, measured rather than read from
  // its style variables; elsewhere the width of the card, in the shape of the screen.
  private readonly fit = () => {
    if (!this.isConnected) return;
    const { top, width } = this.getBoundingClientRect();
    let height: number;
    if (this.place === 'panel') {
      const style = getComputedStyle(this);
      const under = parseFloat(style.getPropertyValue('--safe-area-inset-bottom')) || 0;
      height = window.innerHeight - (top + window.scrollY) - under;
    } else {
      height = (width * this.shape.height) / this.shape.width;
    }
    height = Math.floor(height);
    if (height > 0 && this.style.height !== `${height}px`) this.style.height = `${height}px`;
  };
}
