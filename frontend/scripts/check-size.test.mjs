import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { checkSize, warnSize } from './check-size.mjs';

let directory;

function file(name, size) {
  mkdirSync(join(directory, name, '..'), { recursive: true });
  writeFileSync(join(directory, name), randomBytes(size));
}

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'zellige-size-'));
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

describe('checkSize', () => {
  it('accepts a package within both budgets', () => {
    file('panel/zellige-panel.js.gz', 100_000);
    file('font.woff2.gz', 100_000);

    expect(checkSize(directory)).toEqual([]);
  });

  it('counts the gzip copy of a file that has one', () => {
    file('panel/zellige-panel.js', 500_000);
    file('panel/zellige-panel.js.br', 500_000);
    file('panel/zellige-panel.js.gz', 1_000);

    expect(checkSize(directory)).toEqual([]);
  });

  it('names the weight, the limit and the heaviest files when scripts are too heavy', () => {
    file('panel/small.js.gz', 1_000);
    file('panel/zellige-panel.js.gz', 99_001);

    const [problem, ...others] = checkSize(directory);

    expect(others).toEqual([]);
    expect(problem).toContain('100001 bytes');
    expect(problem).toContain('100000');
    expect(problem.indexOf('zellige-panel.js.gz')).toBeLessThan(problem.indexOf('small.js.gz'));
  });

  it('counts a file without a compressed copy as it is', () => {
    file('wall/font.woff2', 200_001);

    const problems = checkSize(directory);

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('200000');
    expect(problems[0]).toContain('font.woff2');
  });

  it('weighs each surface on its own', () => {
    file('panel/zellige-panel.js.gz', 100_000);
    file('wall/zellige-wall.js.gz', 100_000);

    expect(checkSize(directory)).toEqual([]);
  });

  it('names the surface that is too heavy', () => {
    file('panel/zellige-panel.js.gz', 1_000);
    file('wall/zellige-wall.js.gz', 100_001);

    const problems = checkSize(directory);

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('Scripts of wall');
  });

  it('adds what surfaces share to each of them', () => {
    file('shared.woff2', 150_000);
    file('panel/zellige-panel.js.gz', 1_000);
    file('wall/zellige-wall.js.gz', 60_000);

    const problems = checkSize(directory);

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('All files of wall');
  });

  it('refuses a package with nothing to measure', () => {
    expect(checkSize(directory)).toHaveLength(1);
  });
});

describe('warnSize', () => {
  it('says nothing of scripts up to 90 kB', () => {
    file('panel/zellige-panel.js.gz', 90_000);

    expect(warnSize(directory)).toEqual([]);
  });

  it('warns of scripts past 90 kB without refusing them', () => {
    file('panel/zellige-panel.js.gz', 70_000);
    file('panel/chunk.js.gz', 20_001);

    const [warning, ...others] = warnSize(directory);

    expect(others).toEqual([]);
    expect(warning).toContain('Scripts of panel weigh 90001 bytes');
    expect(warning.indexOf('zellige-panel.js.gz')).toBeLessThan(warning.indexOf('chunk.js.gz'));
    expect(checkSize(directory)).toEqual([]);
  });

  it('warns of the surface that is heavy and not of the other', () => {
    file('panel/zellige-panel.js.gz', 10_000);
    file('wall/zellige-wall.js.gz', 95_000);

    const warnings = warnSize(directory);

    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('Scripts of wall');
  });

  it('does not count a font as a script', () => {
    file('panel/zellige-panel.js.gz', 10_000);
    file('panel/font.woff2', 95_000);

    expect(warnSize(directory)).toEqual([]);
  });
});

describe('the budget of the editor', () => {
  it('holds on its own, beside a lighter wall', () => {
    file('panel/zellige-panel.js.gz', 100_001);
    file('wall/zellige-wall.js.gz', 60_000);

    const problems = checkSize(directory);

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('Scripts of panel');
  });
});
