# Implementation Plan: Des écrans pour chaque appareil (0.6.0)

**Branch**: `008-simple-screens-everywhere` | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

## Summary

Refaire les cases et les pleins écrans du mur sur des règles communes, ajouter les listes et les pages d'appareil, la barre de capsules, les nouveaux appareils et l'énergie. Une seule version publiée, construite en vagues : une branche et une pull request par vague, chacune essayable sur la maison d'essai. Les maquettes approuvées, hors dépôt, sont la référence visuelle.

## Technical Context

**Language/Version**: Python 3.14 (serveur), TypeScript avec Lit (interface)

**Primary Dependencies**: celles d'aujourd'hui, aucune nouvelle

**Storage**: `Store` `zellige.layout`, version 1.5 ([data-model.md](./data-model.md))

**Testing**: `pytest-homeassistant`, vitest ; `script/check`

**Target Platform**: panneaux muraux, navigateurs depuis Chrome 67 ; éditeur sur ordinateur et téléphone

**Performance Goals**: un carreau ne se redessine que si son état change ; évènement visible en moins de 2 s

**Constraints**: budget de poids du mur (100 ko de code, 200 ko en tout) insuffisant à terme, voir [research.md](./research.md) R6 ; sans Internet

**Scale/Scope**: une trentaine de familles d'appareils, 7 histoires en 12 vagues

## Constitution Check

| Principe | Verdict |
|---|---|
| I. Home Assistant d'abord | Passe : lectures vérifiées (research R1 à R5) ; chaque vague relit les règles A-21 à A-23, A-34, B-12 à B-19, B-31, B-35 et lance la veille avant la release. |
| II. Grille figée, gestes simples | Passe : formes inchangées, sens risqué poussé, aucun curseur horizontal dans la grille. La barre défile sur le côté, hors de la grille. Les listes défilent dans un plein écran, jamais une page. |
| III. Une seule source | Passe : table des domaines et `domaines.md` changent ensemble ; textes traduits en anglais et français. |
| IV. Léger et local | **À surveiller** : le budget de poids sera dépassé ; son relèvement doit être accepté par le mainteneur avant la fusion concernée. Aucune dépendance. |
| V. Vérifié avant fusion | Passe : tests d'abord, regard sur la maison d'essai à chaque vague ; vrai panneau avant la release. |
| VI. Ce qui est publié ne casse pas | Passe : migration 1.4 vers 1.5, commandes seulement complétées, nouveaux noms figés à la publication. |
| VII. Décider au grand jour | Passe : décisions notées ; trois questions ouvertes dans research.md. |

Après conception : mêmes verdicts.

## Project Structure

```text
specs/008-screens-for-every-device/
  spec.md  plan.md  research.md  data-model.md  quickstart.md  contracts/wall.md  tasks.md

custom_components/zellige/   domains.json, layout.py, storage.py, rooms.py, home.py, catalog.py, websocket/device_get.py
frontend/shared/src/draw/    en-tête, cases, barre
frontend/wall/src/sheets/    un fichier par famille
frontend/panel/src/          recherche, réglages (barre, en-tête, vue d'énergie)
```

**Structure Decision**: l'arborescence actuelle, complétée ; les pièces communes (chiffre et unité, titre, boutons, jauge à pousser, liste, points) s'écrivent une fois dans `frontend/shared` ou `sheets/sheet.ts` avant les familles.

## Ordre des vagues

La vague 0 puis la vague 1 précèdent les autres. Les vagues 2 à 6 sont indépendantes entre elles mais touchent des fichiers communs (styles, traductions) : une à la fois de préférence. La 7 attend ses maquettes. Les 8 à 10 sont indépendantes des familles. La 11 ferme la version.
