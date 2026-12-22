import './setup';
import { describe, expect, it } from 'vitest';

import { clockText } from '@zellige/shared/draw/header';

describe('the time in the header', () => {
  it('writes the time as the account asks', () => {
    const evening = new Date(2027, 0, 1, 19, 42);

    expect(clockText({ language: 'fr', locale: { time_format: 'language' } }, evening)).toBe(
      '19:42',
    );
    expect(clockText({ language: 'en', locale: { time_format: '24' } }, evening)).toBe('19:42');
    expect(clockText({ language: 'en', locale: { time_format: '12' } }, evening)).toMatch(/7:42/);
    expect(clockText(undefined, evening)).toMatch(/42/);
  });
});
