// The search of the editor (tasks.md, T082): by pieces, without accents or capitals.
import { describe, expect, it } from 'vitest';

import { fold, matches } from '../src/search';

describe('fold', () => {
  it('takes capitals and accents off, and nothing else', () => {
    expect(fold('Éclairage de l’Entrée')).toBe('eclairage de l’entree');
    expect(fold('Crème BRÛLÉE ñ')).toBe('creme brulee n');
  });
});

describe('matches', () => {
  it('finds everything for an empty query, or one of blanks', () => {
    expect(matches('', 'Plafonnier')).toBe(true);
    expect(matches('   ', 'Plafonnier')).toBe(true);
  });

  it('finds a piece of a word, without accents or capitals, either way round', () => {
    expect(matches('eclai', 'Éclairage')).toBe(true);
    expect(matches('ÉCLAI', 'eclairage')).toBe(true);
    expect(matches('lair', 'Éclairage')).toBe(true);
    expect(matches('volet', 'Plafonnier')).toBe(false);
  });

  it('wants every word of the query, in any order, across the fields', () => {
    expect(matches('lampe angle', 'Lampe d’angle', 'Lumière')).toBe(true);
    expect(matches('angle lampe', 'Lampe d’angle', 'Lumière')).toBe(true);
    expect(matches('lampe lumiere', 'Lampe d’angle', 'Lumière')).toBe(true);
    expect(matches('lampe volet', 'Lampe d’angle', 'Lumière')).toBe(false);
  });

  it('skips the fields that are not there', () => {
    expect(matches('prise', undefined, null, 'Prise TV')).toBe(true);
    expect(matches('x', undefined, null)).toBe(false);
  });
});
