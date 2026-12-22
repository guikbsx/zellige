// @vitest-environment happy-dom
import './setup';
import { afterEach, describe, expect, it } from 'vitest';

import { installFont } from '@zellige/shared/draw/font';

afterEach(() => document.head.replaceChildren());

describe('the font of the wall', () => {
  it('declares Onest in the page, in two files that cover each their characters', () => {
    installFont();

    const css = document.getElementById('zellige-font')!.textContent!;
    expect(css.match(/@font-face/g)).toHaveLength(2);
    expect(css).toContain('font-family: Onest');
    expect(css).toContain('font-weight: 100 900');
    expect(css).toContain('format("woff2")');
    expect(css).toContain('unicode-range: U+0000-00FF');
    expect(css).toContain('unicode-range: U+0100-02BA');
    expect(css).toMatch(/onest-latin-ext[^"]*\.woff2/);
    expect(css).toMatch(/onest-latin\.woff2|onest-latin-[^e][^"]*\.woff2/);
  });

  it('asks for nothing outside the package', () => {
    installFont();

    expect(document.getElementById('zellige-font')!.textContent).not.toMatch(/https?:|\/\//);
  });

  it('is declared once, however many walls the page holds', () => {
    installFont();
    installFont();

    expect(document.head.querySelectorAll('#zellige-font')).toHaveLength(1);
  });
});
