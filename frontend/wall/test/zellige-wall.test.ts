// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

import { ZelligeWall } from '../src/zellige-wall';

describe('zellige-wall', () => {
  it('is defined once, even when the file is loaded again', async () => {
    expect(customElements.get('zellige-wall')).toBe(ZelligeWall);
    vi.resetModules();

    await expect(import('../src/zellige-wall')).resolves.toBeDefined();
  });
});
