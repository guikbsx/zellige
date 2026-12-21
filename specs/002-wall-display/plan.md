# Implementation Plan: Affichage mural

**Branch**: `002-wall-display` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

**Input**: la spécification `specs/002-wall-display/spec.md`, le cadre technique d'[AGENTS.md](../../AGENTS.md) et les règles de [docs/home-assistant/](../../docs/home-assistant/).

## Summary

Le mur est une seconde page de Zellige, ouverte à tous les comptes et absente de la barre latérale. Elle montre des écrans de carreaux lus dans Home Assistant, et agit sur les appareils.

- **Backend** : un document versionné des écrans, quatre commandes WebSocket, un second panneau. Aucune dépendance.
- **Interface** : un paquet `wall` en Lit, à côté du paquet `panel`, qui partage avec lui les types, les textes, les commandes, le thème et les icônes. Un seul fichier de script, lisible par Chrome 67.
- **Essai** : `script/examples` remplit le Home Assistant de développement avec des écrans d'exemple.

Le raisonnement est dans [research.md](./research.md), les données dans [data-model.md](./data-model.md), les noms et les interfaces dans [contracts/](./contracts/), la vérification dans [quickstart.md](./quickstart.md).

## Technical Context

**Language/Version**: Python 3.14 ; TypeScript 6.0 ; Node 24 (construction)

**Primary Dependencies**: aucune dépendance Python à l'exécution ; Lit 3.3 seule bibliothèque livrée. **Aucune dépendance nouvelle.**

**Storage**: un `Store` versionné, `zellige.layout`

**Testing**: `pytest-homeassistant` et `pytest-cov` ; Vitest et happy-dom

**Target Platform**: Home Assistant 2026.12.3 pendant le développement ; Chrome 67, Safari 15.4, Firefox 98 et plus

**Project Type**: intégration personnalisée pour Home Assistant, avec deux panneaux web

**Performance Goals**: écran affiché en moins de 3 s (SC-001), carreau qui réagit en moins de 0,2 s (SC-002), changement venu d'ailleurs en moins de 1 s (SC-003), alerte en moins de 2 s (FR-017)

**Constraints**: par surface, au plus 200 ko compressés dont 100 ko de code ; aucune requête vers Internet ; aucune entrée-sortie bloquante

**Scale/Scope**: quelques panneaux, quelques écrans de 1 à 5 pages, 33 domaines en 14 gabarits

## Constitution Check

*Revu avant la recherche, puis après la conception. Aucun principe enfreint.*

| Principe | Verdict | Comment le plan le respecte |
| --- | --- | --- |
| I. Home Assistant d'abord | Respecté | Chaque choix cite sa règle. Les API non documentées (panneau sans titre, option `resubscribe`, fichiers d'icônes) restent chacune dans un module, avec un repli et un test ([research.md](./research.md), R1, R5, R10). |
| II. Grille figée, gestes simples | Respecté | Grille 4 × 3, trois tailles, pas de curseur horizontal. Le sens risqué n'est jamais un appui : un test le vérifie pour tous les domaines. L'exception du grand carreau d'ouverture est celle du principe amendé. |
| III. Une seule source | Respecté | `domains.json` seule table ; Citron module à part, sa couleur par jetons ; aucun composant `ha-*` ; textes dans `translations/`. |
| IV. Léger et local | Respecté | Rien d'Internet ; budget vérifié par surface ; un carreau ne se redessine que si son entité change (B-12, B-13) ; lectures de fichiers dans l'exécuteur ; aucune dépendance nouvelle. |
| V. Vérifié avant fusion | Respecté | Tests par les interfaces de Home Assistant ; 95 % de couverture au moins ; le mur est regardé dans un vrai Home Assistant avant d'être déclaré terminé. Les animations restent à essayer sur un vrai panneau avant d'être figées. |
| VI. Ce qui est publié ne casse pas | Respecté | Noms listés dans [contracts/names.md](./contracts/names.md) ; document versionné ; rien n'est publié avant l'éditeur. |
| VII. Décider au grand jour | Respecté | Les questions 9 à 13 ont été tranchées avec la spécification ; aucune question ouverte n'est tranchée ici. |

## Conception

### Backend

| Module | Rôle | Règles |
| --- | --- | --- |
| `__init__.py` | `async_setup` sert les fichiers et déclare les commandes. `async_setup_entry` charge les écrans, puis les deux panneaux. `async_remove_entry` efface le stockage. | A-12 à A-15, A-19, A-21 |
| `domains.json`, `domains.py` | La table des domaines et sa lecture. | constitution III |
| `layout.py` | Le schéma Probatio du document, ses vérifications croisées et ses valeurs par défaut. | A-20, A-39 |
| `storage.py` | Le `Store`, chargé une fois, et les abonnés prévenus à chaque écriture. | A-14, A-17 à A-20 |
| `rooms.py` | Ce que le mur montre des pièces, et la surveillance de ce qui le change. | A-34 |
| `websocket/` | Une commande par fichier. | A-21 à A-24 |
| `mdi.py` | Les tracés d'icônes de Home Assistant, lus hors de la boucle. | A-31 |
| `panel.py` | L'onglet et le mur : enregistrer, retirer. | A-29, B-06 |
| `static_files.py` | L'empreinte et la surveillance des deux scripts. | A-26 à A-28 |

### Interface

```text
frontend/
  shared/
    icons/*.svg, mapping.json   les dessins au trait et leur correspondance
    src/                        hass, textes, domaines, document des écrans,
                                commandes et abonnements, thème Citron, icônes
  panel/                        l'onglet, inchangé
  wall/
    src/
      zellige-wall.ts           l'élément : écran retenu, en-tête, grille, couches
      tile.ts                   un carreau, redessiné seulement quand son entité change
      templates/                un module par gabarit : quoi montrer, quoi faire
      gestures.ts, commands.ts, motion.ts
      sheets/                   les plein écran (histoire 2)
    test/
```

- **Un carreau** reçoit `hass` et sa définition. Son gabarit rend ce qu'il montre et ce que font l'appui, le rond et l'appui long ; l'élément le dessine dans sa taille.
- **Une commande** passe par `commands.ts`, qui montre tout de suite l'état demandé, attend la confirmation et refuse d'envoyer hors connexion.
- **Le mode** vient de l'écran : clair, sombre, ou `auto` d'après `sun.sun`. Le thème du compte est ignoré (décidé).
- **La mise à l'échelle** dessine 480 × 480 et adapte.

### Contrôles

Les six contrôles du socle, avec deux ajouts à `frontend` : le budget par surface, et le refus des API que Chrome 67 n'a pas.

### Où chaque exigence est tenue

| Exigences | Où |
| --- | --- |
| FR-001 à FR-004 | `zellige-wall.ts`, `tile.ts` ; histoire 1 |
| FR-005 à FR-010, FR-013, FR-014 | `templates/`, `gestures.ts`, `sheets/`, `domains.json` |
| FR-011, FR-012 | `templates/`, jauge de confirmation, pavé de code ; test sur tous les domaines |
| FR-015 à FR-018 | `rooms.py`, en-tête, alerte, `lights_off` |
| FR-019, FR-020 | pages et page « Maison » |
| FR-021 à FR-024 | `commands.ts`, abonnement, états de panne |
| FR-025 à FR-030 | `panel.py`, `storage.py`, `script/examples` |
| FR-031 à FR-036 | veille, Citron, icônes, textes |
| FR-037 à FR-040 | construction, budget, liste des API interdites, noms accessibles |

## Les tranches

Chaque tranche est une pull request qui fonctionne seule. La première histoire est montrée à la personne avant de continuer.

1. Plan et tâches.
2. Fondations du backend : table des domaines, document, stockage, commandes, pièces, second panneau, et le paquet du mur encore vide (Zellige ne démarre pas si le script d'un panneau manque).
3. Fondations du mur et histoire 1, avec `script/examples`.
4. Puis les histoires 2 à 9, une ou deux par tranche, dans l'ordre de [tasks.md](./tasks.md).

## Project Structure

```text
specs/002-wall-display/
├── spec.md
├── plan.md              ce fichier
├── research.md
├── data-model.md
├── contracts/           websocket.md, wall.md, names.md
├── quickstart.md
├── checklists/
└── tasks.md
```

**Structure Decision**: celle que le socle a préparée, complétée de `storage.py`, `websocket/` et du paquet `frontend/wall`, comme annoncé dans `AGENTS.md`.

## Ce que le plan suppose

- Rien n'a été essayé sur un vrai panneau ni dans un vrai Chrome 67.
- La police Onest demande un téléchargement que le mainteneur doit accepter ; d'ici là, le mur s'écrit avec la police du panneau.
- Pendant un redémarrage de Home Assistant ou un rechargement de Zellige, le panneau du mur disparaît un instant : l'interface de Home Assistant doit rester sur son adresse. À vérifier avec l'histoire 4.
- Les points de [research.md](./research.md) R18 se vérifient avec leurs tranches.

## Complexity Tracking

Aucun écart à la constitution.
