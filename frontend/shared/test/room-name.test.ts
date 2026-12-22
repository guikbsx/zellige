// On the page of a room, the name of the room is left out of the names of its devices
// (specs/005, FR-004).
import './setup';
import { describe, expect, it } from 'vitest';

import { withoutRoom } from '../src/draw/room-name';

describe('a name without its room', () => {
  it.each([
    ['Plafonnier du salon', 'Salon', 'Plafonnier'],
    ['Plafonnier salon', 'Salon', 'Plafonnier'],
    ['Lampe de la cuisine', 'Cuisine', 'Lampe'],
    ['Lumière de l’entrée', 'Entrée', 'Lumière'],
    ["Lumière de l'entree", 'Entrée', 'Lumière'],
    ['Volet de la salle de bain', 'Salle de bain', 'Volet'],
    ['Miroir salle de bain', 'Salle de bain', 'Miroir'],
    ['Prise au salon', 'Salon', 'Prise'],
    ['Guirlande dans la chambre', 'Chambre', 'Guirlande'],
    ['Applique d’Alix', 'Alix', 'Applique'],
    ['Living room ceiling', 'Living room', 'Ceiling'],
    ['Ceiling in the living room', 'Living room', 'Ceiling'],
    ['Kitchen - Spots', 'Kitchen', 'Spots'],
    ['Kitchen: spots', 'Kitchen', 'Spots'],
    ['Spots (Kitchen)', 'Kitchen', 'Spots'],
    ['Spots – kitchen', 'Kitchen', 'Spots'],
    ['SALON plafonnier', 'Salon', 'Plafonnier'],
    ['salon plafonnier', 'Salon', 'plafonnier'],
    // A name that was written in decomposed characters.
    ['Lampe entrée'.normalize('NFD'), 'Entrée', 'Lampe'],
  ])('%s, in %s, is %s', (name, room, expected) => {
    expect(withoutRoom(name, room)).toBe(expected);
  });

  it.each([
    ['Salon', 'Salon'],
    ['du salon', 'Salon'],
    ['Salon de jardin', 'Salon'],
    ['Lampe salonnière', 'Salon'],
    ['Demi-salon', 'Salon'],
    ['Lampadaire', 'Salon'],
    ['Plafonnier du salon près de la porte', 'Salon'],
    // What is left would end on a small word: the room was part of what the name says.
    ['Lampe près du salon', 'Salon'],
    ['Lamp by the living room', 'Living room'],
    ['Porte vers la cuisine', 'Cuisine'],
    ['Lampe', ''],
    // A room whose name means something to a regular expression.
    ['Lampe', 'Salon (+'],
  ])('keeps %s as it is in %s', (name, room) => {
    expect(withoutRoom(name, room)).toBe(name);
  });
});
