// @vitest-environment happy-dom
import './setup';
import { render } from 'lit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { forget, normalize } from '@zellige/shared/energy/data';
import { liveOf } from '@zellige/shared/energy/flows';
import { power, written } from '@zellige/shared/energy/words';
import { sayer } from '@zellige/shared/strings';

import { homeAssistantLocalize } from '../../shared/test/localize';
import { arcsOf, between, RADIUS, ringOf, SOURCES } from '../src/energy/geometry';
import { phraseOf } from '../src/energy/phrase';
import { VIEWS } from '../src/energy/views';
import { CASES, prefsFor, sensors } from './energy-fake';
import { fakeHass, states } from './fake';

const text = sayer(() => homeAssistantLocalize('en'));

function situation(one: (typeof CASES)[number]) {
  const { hass } = fakeHass(states(...sensors(one)), { language: 'en' });
  return { hass, flows: liveOf(hass, normalize(prefsFor(one) as never)) };
}

const read = (element: Element) => element.textContent!.replace(/\s+/g, ' ').trim();

function drawn(view: keyof typeof VIEWS, one: (typeof CASES)[number]) {
  const { hass, flows } = situation(one);
  const root = document.createElement('div');
  render(VIEWS[view]({ hass, text, flows, arcs: arcsOf(flows), devices: undefined }), root);
  return { hass, flows, root, said: read(root) };
}

beforeEach(() => forget());
afterEach(() => vi.restoreAllMocks());

describe.each(CASES)('the energy of « %s » (FR-025, SC-005)', (...one) => {
  const [name, sun, bat, grid] = one;
  const silent = sun === null;
  const home = silent ? null : Math.max(0, (sun ?? 0) + (bat ?? 0) + grid);

  it('is the same figure of the house in the three views, or unknown in all three', () => {
    for (const view of ['a', 'b', 'c'] as const) {
      const { said, hass } = drawn(view, one);
      if (home === null) expect(said, view).toContain('Unknown');
      else expect(said, view).toContain(`${written(hass, home)} W`);
    }
  });

  it('shares the house between the sources without losing a watt', () => {
    const { flows } = situation(one);
    const shared = flows.share.sun + flows.share.bat + flows.share.grid;

    expect(flows.home).toBe(home);
    if (home !== null) expect(shared).toBe(home);
    for (const share of Object.values(flows.share)) expect(share).toBeGreaterThanOrEqual(0);
  });

  it('writes each source that is installed, and no other', () => {
    for (const view of ['a', 'c'] as const) {
      const { root, hass } = drawn(view, one);
      const cards = Array.from(root.querySelectorAll('.nrg-src, .nrg-bat, .nrg-tile'), read);

      expect(cards, view).toHaveLength(
        [sun !== undefined, bat !== undefined, true].filter(Boolean).length,
      );
      for (const watts of [sun, bat, grid]) {
        if (typeof watts !== 'number') continue;
        const figure = power(hass, Math.abs(watts));
        expect(cards.join(' '), `${view} ${name}`).toContain(`${figure.value} ${figure.unit}`);
      }
      if (silent) expect(cards.join(' ')).toContain(text('wall_unavailable'));
    }
  });

  it('writes in view B a block for each flow, the two columns adding up alike', () => {
    const { root } = drawn('b', one);
    const blocks = root.querySelectorAll<HTMLElement>('.nrg-block');
    if (silent) {
      expect(root.querySelectorAll('.nrg-block.hollow')).toHaveLength(1);
      return;
    }
    const left = [sun ?? 0, bat ?? 0, grid].filter((watts) => watts > 0).length;
    const right = [home!, -(bat ?? 0), -grid].filter((watts) => watts > 0).length;
    expect(blocks).toHaveLength(left + right);
    const totals = Array.from(root.querySelectorAll('.nrg-col i'), read);
    expect(totals[0]).toBe(totals[1]);
    for (const block of Array.from(blocks)) {
      expect(parseFloat(block.style.height)).toBeGreaterThanOrEqual(62);
      expect(parseFloat(block.style.top) + parseFloat(block.style.height)).toBeLessThanOrEqual(465);
    }
  });

  it('points each arrow of view A at the middle of the arc it fills', () => {
    const { flows } = situation(one);
    const arcs = arcsOf(flows);
    const ring = ringOf(arcs);
    const around = 2 * Math.PI * RADIUS;
    SOURCES.forEach((source, index) => {
      if (!flows.share[source] || flows.home === null) return;
      const { dash, offset } = ring.arcs[source];
      const middle = (((-offset + parseFloat(dash) / 2) / around) * 360 + 720) % 360;
      const arrow = arcs[4 + index]!;

      expect(Math.abs(((middle - arrow + 540) % 360) - 180)).toBeLessThan(0.2);
      // And the head is drawn there: its point stands 80 from the house.
      const [x, y] = ring.into[source].head.slice(1).split('L')[0]!.split(' ').map(Number);
      const angle = ((Math.atan2(y! - 260, x! - 240) * 180) / Math.PI + 360) % 360;
      expect(Math.abs(((angle - arrow + 540) % 360) - 180)).toBeLessThan(0.2);
    });
  });
});

describe('the sentence of view C', () => {
  const said = (name: string) => {
    const { flows } = situation(CASES.find(([one]) => one === name)!);
    const { key, note } = phraseOf(flows);
    return [text(key), note ? text(note) : ''];
  };

  it.each([
    ['juste', 'The house runs on *sunshine*', ''],
    [
      'surplus',
      'The house runs on *sunshine*',
      'The surplus charges the battery and goes to the grid',
    ],
    ['sunbat', '*Sun* and *battery* run the house', ''],
    ['trois', '*Sun*, *battery* and *grid* at once', ''],
    ['creuses', 'The house runs on *the grid*', 'The grid is charging the battery too'],
    ['pleine', 'The house runs on *sunshine*', 'Battery full, the surplus is sold'],
    ['vide', 'The house runs on *the grid*', 'The battery is empty'],
    ['rien', 'The house runs on *the battery*', 'Almost nothing is on'],
    ['revend', 'The house runs on *the battery*', 'The battery sells to the grid too'],
    ['gros', '*Sun*, *battery* and *grid* at once', 'High consumption right now'],
    ['muet', 'The *solar* reading is missing', 'The consumption cannot be worked out'],
  ])('says %s', (name, sentence, note) => {
    expect(said(name)).toEqual([sentence, note]);
  });
});

describe('the ring between two states', () => {
  it('keeps each arrow on the middle of its arc on the way', () => {
    const from = arcsOf(situation(CASES[3]!).flows);
    const to = arcsOf(situation(CASES[5]!).flows);
    const half = between(from, to, 0.5);
    // Sun is in both: its arrow follows its arc.
    expect(half[5]).toBeCloseTo(half[0] + (half[1] + half[2] / 2) * 360, 5);
  });
});
