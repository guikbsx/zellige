import { describe, expect, it } from 'vitest';

import { browserName } from '../src/browser';

const WEBKIT = 'AppleWebKit/537.36 (KHTML, like Gecko)';

describe('browserName', () => {
  it.each([
    [`Mozilla/5.0 (X11; Linux x86_64) ${WEBKIT} Chrome/132.0.0.0 Safari/537.36`, 'Chrome 132.0'],
    [
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15',
      'Safari 18.2',
    ],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:134.0) Gecko/20100101 Firefox/134.0', 'Firefox 134.0'],
    [
      `Mozilla/5.0 (Linux; Android 8.1.0; panel Build/OPM8; wv) ${WEBKIT} Version/4.0 Chrome/67.0.3396.87 Safari/537.36`,
      'Android WebView 67.0',
    ],
    [
      `Mozilla/5.0 (Linux; Android 4.4; panel) ${WEBKIT} Version/4.0 Chrome/33.0.0.0 Safari/537.36`,
      'Android WebView 33.0',
    ],
    [
      'Mozilla/5.0 (iPad; CPU OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/132.0.6834.78 Mobile/15E148 Safari/604.1',
      'Chrome 132.0',
    ],
    [
      `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${WEBKIT} Chrome/132.0.0.0 Safari/537.36 Edg/132.0.0.0`,
      'Edge 132.0',
    ],
  ])('names the browser of %s', (userAgent, expected) => {
    expect(browserName(userAgent)).toBe(expected);
  });

  it('gives the user agent itself when it recognises nothing', () => {
    const app =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';

    expect(browserName(app)).toBe(app);
  });
});
