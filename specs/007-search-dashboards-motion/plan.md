# Implementation Plan: Recherche filtrée, tableaux de bord et navigation animée

**Branch**: une branche par lot | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

## Summary

La 0.5.0 remplace les trois façons de choisir un appareil par une seule recherche à filtres, nourrie par un catalogue enrichi ; retire un bouton ; fait d'un écran un tableau de bord Home Assistant (une carte qui réutilise le mur, et une stratégie pour « Ajouter un tableau de bord ») ; et anime la navigation de l'éditeur. Aucune donnée enregistrée ne change de forme.

## Technical Context

**Language/Version**: Python 3.14 (backend), TypeScript (interface, Lit)

**Primary Dependencies**: Home Assistant 2026.12.3 (frontend 20261125.7), Probatio, Lit. Aucune nouvelle.

**Storage**: aucun changement (`zellige.layout` 1.4, `zellige.editor` 1.2). Les filtres et l'historique des vues restent en mémoire ; les tableaux appartiennent à Home Assistant.

**Testing**: pytest par les interfaces de Home Assistant ; vitest avec happy-dom.

**Target Platform**: mur Chrome 67 ; éditeur Chrome 100, Safari 15.4, Firefox 98 ; la carte vit dans la page de Home Assistant.

**Project Type**: intégration personnalisée Home Assistant (backend et interface).

**Performance Goals**: filtrer 300 entités à chaque lettre sans attente visible (tout se calcule dans le navigateur).

**Constraints**: budgets gzip : mur 100 ko (alerte 90), éditeur 160 ko (alerte 144) ; départ environ 78 et 127 ko.

**Scale/Scope**: une maison : quelques dizaines de pièces, quelques centaines d'entités.

### Poids, estimation

| Ajout | Éditeur | Mur |
| --- | --- | --- |
| Recherche et filtres (moins la fenêtre et les listes qu'elle remplace) | + 6 à 8 ko | |
| Tableau de bord | + 2 à 3 ko | + 1 ko |
| Navigation | + 2 à 3 ko | |
| **Total** | **+ 10 à 14 ko, soit 137 à 141 ko** | **environ 79 ko** |

L'éditeur passe près de l'alerte (144 ko) sans la dépasser ; chaque lot relève le poids. Le chargeur de la carte est une troisième surface, avec son propre budget de 5 ko : il est téléchargé sur toutes les pages de Home Assistant.

## Constitution Check

| Principe | Verdict |
| --- | --- |
| I. Sources | Passe : A-21, A-26, A-27, A-31, A-34, B-02, B-05, B-07 à B-11, B-16, B-19, B-22, B-24, B-30, B-31, B-34, B-35, et B-38 à B-40 (ajoutées avec ce plan : script chargé sur toutes les pages, stratégie, carte). Trois appels non documentés, chacun dans un module avec un repli et un test ([research.md](./research.md), R7). |
| II. Grille figée, gestes simples | Passe : la carte dessine l'écran du mur sans rien y changer. La vue d'un tableau ne fait pas défiler la page. |
| III. Une seule source | Passe : une seule recherche, un seul module de filtrage ; la carte réutilise `zellige-wall` ; les textes du chargeur et de la stratégie viennent des fichiers de traduction. |
| IV. Léger et local | Passe : aucune dépendance, aucune ressource extérieure, pas de flou ; budgets ci-dessus. |
| V. Vérifié avant fusion | Passe : tests par les interfaces de Home Assistant. La carte, la stratégie et les transitions se regardent dans un vrai Home Assistant avant d'être dites terminées ; l'essai sur un vrai panneau reste à faire. |
| VI. Ce qui est publié ne casse pas | Passe : nouveaux noms définitifs dans [contracts/dashboards.md](./contracts/dashboards.md#noms-définitifs) ; `catalog/subscribe` ne fait qu'ajouter des champs. |
| VII. Décider au grand jour | Passe : « ni tableau de bord généré par une stratégie » change par la demande de la personne ; `AGENTS.md` est mis à jour avec cette spécification, daté du 2026-12-23. Les autres choix sont marqués « Proposé ». |

Après le dessin (phase 1) : mêmes verdicts.

Un écart assumé avec la spécification 003 : sans « Déplacer vers… », un téléphone sans clavier n'a plus de façon de déplacer une case **sans glisser** (FR-056). Décidé le 2026-12-23 ; la spécification 003 le note. La constitution ne l'exige pas.

## Conception

### Recherche et filtres

| Module | Changement |
| --- | --- |
| `catalog.py` | Étages, étiquettes, noms des intégrations ; par entité : intégration, classe d'appareil, étiquettes ; par pièce : étage. Contrat : [contracts/catalog.md](./contracts/catalog.md). |
| `rooms.py`, `websocket/catalog_subscribe.py` | Écouter aussi les registres des étages et des étiquettes. |
| `shared/src/websocket/catalog-subscribe.ts` | Les types. |
| `panel/src/search/filters.ts` (nouveau) | Fonctions pures : valeurs d'une entité, filtrage, nombres, pastilles, propositions « Filtrer par », groupes. |
| `panel/src/search/search.ts`, `panel.ts`, `rows.ts` (nouveaux) | `zellige-ed-search` (champ, bouton, pastilles, types, liste), le panneau des filtres, les lignes. |
| `screen/devices.ts`, `screen/screen-view.ts`, phone | La colonne « Ajouter un appareil » et la feuille « Appareils » prennent la recherche. |
| `pickers/scene-action.ts`, `screen/row.ts`, `row-offers.ts` | La même recherche, limitée aux domaines permis ; `pickers/device.ts` et `pickers/list.ts` disparaissent. |
| `zellige-panel.ts` | Garde les filtres de l'écran ouvert. |

### Tableau de bord

| Module | Changement |
| --- | --- |
| `frontend/card/` (nouveau paquet du même espace npm) | Le chargeur `zellige-card.js` : `zellige-card`, `ll-strategy-dashboard-zellige`, l'éditeur du choix d'écran, `window.customStrategies`. Il n'importe le paquet du mur qu'à la première carte. |
| `custom_components/zellige/card.py` (nouveau) | `add_extra_js_url` au chargement de l'entrée, `remove_extra_js_url` au déchargement (B-38). |
| `frontend/wall/` | Un mode « dans une carte » : écran donné par la configuration, hauteur de la carte, pas de veille, pas de rechargement, pas de présence ni de mémoire, pas de langue écrite sur la page, Échap écouté sur l'élément. |
| `frontend/shared/src/dashboards.ts` (nouveau) | Le seul module qui parle aux commandes non documentées des tableaux : lister, lire, créer, supprimer. |
| `panel/src/dashboards/` (nouveau) | Fenêtre, groupe des réglages, pastille, question de la suppression. |
| `shared/src/parent.ts` | Ouvrir un tableau et la page de gestion dans la fenêtre de Home Assistant. |
| `scripts/check-size.mjs`, `check-built.mjs`, `compress.mjs`, CI | La troisième surface. |

Contrat : [contracts/dashboards.md](./contracts/dashboards.md).

### Navigation

| Module | Changement |
| --- | --- |
| `panel/src/route.ts`, `zellige-panel.ts` | Un historique des vues en mémoire ; chaque vue reçoit le nom de la précédente. |
| `panel/src/motion.ts` (nouveau) | Le seul module qui lance une transition, et ses styles. |
| vues, menus, fenêtres, feuilles | Leur retour nommé ; le changement d'état passe par `motion.ts`. |

Détail et respect des contraintes des tests : [research.md](./research.md), R9 à R11, et [contracts/motion.md](./contracts/motion.md).

## Lots

| Lot | Contenu | Histoire | Dépend de |
| --- | --- | --- | --- |
| 1 | Catalogue enrichi et logique de filtrage | US1 | |
| 2 | La recherche dans « Ajouter un appareil » et au téléphone | US1 | 1 |
| 3 | Scène, action, rangée ; retrait de la fenêtre des autres pièces | US1 | 2 |
| 4 | Retrait de « Déplacer vers… » | US2 | |
| 5 | Carte, stratégie, chargeur : « Ajouter un tableau de bord » | US3 | |
| 6 | Le bouton dans Zellige, la pastille, la suppression | US3 | 5 |
| 7 | Historique et retours nommés | US4 | 3, 6 |
| 8 | Transitions | US4 | 7 |
| 9 | Vérification, README, version 0.5.0 | | tous |

Chaque lot est une pull request. Le lot 4 peut partir à tout moment ; les lots 5 et 6 peuvent avancer à côté des lots 1 à 3 (seul `screen-view.ts` se croise). La navigation vient en dernier : elle touche toutes les vues, y compris les neuves.

## Project Structure

### Documentation (this feature)

```text
specs/007-search-dashboards-motion/
├── spec.md, checklists/requirements.md
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/   catalog.md, dashboards.md, motion.md
└── tasks.md
```

### Source Code (repository root)

```text
custom_components/zellige/   catalog.py, card.py
frontend/shared/             types, dashboards.ts, parent.ts
frontend/panel/              search/, dashboards/, motion.ts
frontend/wall/               mode carte
frontend/card/               le chargeur (nouveau)
tests/                       test_catalog.py, test_websocket_catalog.py, test_card.py
```

**Structure Decision**: celle du dépôt, plus un paquet `frontend/card/` parce que le chargeur se construit et se télécharge à part (B-09).

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| Troisième surface construite (`frontend/card/`) | La carte doit exister sur toute page avant d'être dessinée, sans télécharger le mur partout | Charger le paquet du mur sur toutes les pages : environ 79 ko pour qui n'ouvre aucun tableau Zellige. |
| Commandes non documentées des tableaux | « Créer » depuis Zellige, la pastille et la suppression | Renvoyer toujours à « Ajouter un tableau de bord » : la demande est d'avoir le bouton. C'est le repli. |
