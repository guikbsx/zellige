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
    file('wall/zellige-wall.js.gz', 160_000);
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
    file('wall/small.js.gz', 1_000);
    file('wall/zellige-wall.js.gz', 159_001);

    const [problem, ...others] = checkSize(directory);

    expect(others).toEqual([]);
    expect(problem).toContain('160001 bytes');
    expect(problem).toContain('160000');
    expect(problem.indexOf('zellige-wall.js.gz')).toBeLessThan(problem.indexOf('small.js.gz'));
  });

  it('counts a file without a compressed copy as it is', () => {
    file('wall/font.woff2', 260_001);

    const problems = checkSize(directory);

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('260000');
    expect(problems[0]).toContain('font.woff2');
  });

  it('weighs each surface on its own', () => {
    file('panel/zellige-panel.js.gz', 160_000);
    file('wall/zellige-wall.js.gz', 160_000);

    expect(checkSize(directory)).toEqual([]);
  });

  it('names the surface that is too heavy', () => {
    file('panel/zellige-panel.js.gz', 1_000);
    file('wall/zellige-wall.js.gz', 160_001);

    const problems = checkSize(directory);

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('Scripts of wall');
  });

  it('adds what surfaces share to each of them', () => {
    file('shared.woff2', 210_000);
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
  it('says nothing of the scripts of the wall up to 144 kB', () => {
    file('wall/zellige-wall.js.gz', 144_000);

    expect(warnSize(directory)).toEqual([]);
  });

  it('warns of the scripts of the wall past 144 kB without refusing them', () => {
    file('wall/zellige-wall.js.gz', 130_000);
    file('wall/chunk.js.gz', 14_001);

    const [warning, ...others] = warnSize(directory);

    expect(others).toEqual([]);
    expect(warning).toContain('Scripts of wall weigh 144001 bytes');
    expect(warning.indexOf('zellige-wall.js.gz')).toBeLessThan(warning.indexOf('chunk.js.gz'));
    expect(checkSize(directory)).toEqual([]);
  });

  it('warns of the scripts of the editor from 144 kB, nine tenths of its limit', () => {
    file('panel/zellige-panel.js.gz', 144_000);
    expect(warnSize(directory)).toEqual([]);

    file('panel/chunk.js.gz', 1);
    const [warning] = warnSize(directory);

    expect(warning).toContain('Scripts of panel weigh 144001 bytes');
    expect(warning).toContain('the limit is 160000');
  });

  it('warns of the surface that is heavy and not of the other', () => {
    file('panel/zellige-panel.js.gz', 10_000);
    file('wall/zellige-wall.js.gz', 150_000);

    const warnings = warnSize(directory);

    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('Scripts of wall');
  });

  it('does not count a font as a script', () => {
    file('wall/zellige-wall.js.gz', 10_000);
    file('wall/font.woff2', 150_000);

    expect(warnSize(directory)).toEqual([]);
  });
});

describe('the budget of the card', () => {
  it('is 5 kB, for a script that every page of Home Assistant downloads', () => {
    file('card/zellige-card.js.gz', 5_000);
    expect(checkSize(directory)).toEqual([]);

    file('card/chunk.js.gz', 1);

    expect(checkSize(directory).join('\n')).toContain('Scripts of card weigh 5001 bytes');
  });
});

describe('the budget of the editor', () => {
  it('is 160 kB of scripts, 260 kB in all', () => {
    file('panel/zellige-panel.js.gz', 160_000);
    file('panel/font.woff2.gz', 100_000);
    file('wall/zellige-wall.js.gz', 60_000);

    expect(checkSize(directory)).toEqual([]);
  });

  it('holds on its own, beside a lighter wall', () => {
    file('panel/zellige-panel.js.gz', 160_001);
    file('wall/zellige-wall.js.gz', 60_000);

    const problems = checkSize(directory);

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('Scripts of panel');
    expect(problems[0]).toContain('160000');
  });

  it('counts all its files up to 260 kB', () => {
    file('panel/zellige-panel.js.gz', 100_000);
    file('panel/font.woff2.gz', 160_001);

    const problems = checkSize(directory);

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('All files of panel');
    expect(problems[0]).toContain('260000');
  });

  it('gives the wall the same room: 160 kB of scripts, 260 kB in all', () => {
    file('panel/zellige-panel.js.gz', 150_000);
    file('wall/zellige-wall.js.gz', 100_000);
    file('wall/font.woff2.gz', 160_001);

    const problems = checkSize(directory);

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('All files of wall');
    expect(problems[0]).toContain('260000');
  });
});
