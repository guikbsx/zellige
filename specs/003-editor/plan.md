# Implementation Plan: Éditeur

**Branch**: `003-editor` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

**Input**: la spécification `specs/003-editor/spec.md`, ses [maquettes](./maquettes.md), le cadre technique d'[AGENTS.md](../../AGENTS.md) et les règles de [docs/home-assistant/](../../docs/home-assistant/).

## Summary

L'éditeur est l'onglet « Zellige » : il remplit le panneau vide du socle et écrit les écrans que le mur lit déjà. Ce plan ne change ni l'adresse ni le nom de l'onglet.

- **Backend** : un document des écrans en version 1.2, avec une version par objet pour que deux administrateurs ne s'écrasent pas ; quinze commandes WebSocket nouvelles ; un catalogue, une proposition, des suggestions et une présence des panneaux calculés par le serveur ; une seconde mémoire, `zellige.editor`. **Aucune dépendance.**
- **Interface** : l'éditeur reste un iframe en Lit, avec ses propres sélecteurs. Le dessin d'un carreau et d'une page sort du mur pour aller dans le paquet partagé : le mur et l'aperçu de l'éditeur dessinent avec le même code. L'éditeur se compile pour des navigateurs plus récents que le mur.
- **Mur** : quatre petites choses nouvelles à lire (page « Maison » propre, rappel des lumières, adresse d'un écran, signal de présence), toutes facultatives pour un mur plus ancien.
- **L'écran comme appareil** (histoire 11) est un lot à part, le dernier, qui se publie ou non sans toucher aux autres.
- **Découpage** : seize lots, une pull request chacun. L'éditeur est utilisable (histoires 1 et 2) après le lot 7.

Le raisonnement est dans [research.md](./research.md), les données dans [data-model.md](./data-model.md), les noms et les interfaces dans [contracts/](./contracts/), la vérification dans [quickstart.md](./quickstart.md), les tâches dans [tasks.md](./tasks.md).

## Technical Context

**Language/Version**: Python 3.14 ; TypeScript 6.0 ; Node 24 (construction)

**Primary Dependencies**: aucune dépendance Python à l'exécution (le recorder et les registres sont dans Home Assistant) ; Lit 3.3 seule bibliothèque livrée. **Aucune dépendance nouvelle** : voir [research.md](./research.md), R23.

**Storage**: deux `Store` : `zellige.layout` (version 1.2, ce que le mur lit) et `zellige.editor` (version 1.1, présence des panneaux et suggestions retenues)

**Testing**: `pytest-homeassistant` (`hass_ws_client`, `hass_storage`, `recorder_mock`) et `pytest-cov` ; Vitest et happy-dom

**Target Platform**: Home Assistant 2026.12.3 pendant le développement. Le mur : Chrome 67, Safari 15.4, Firefox 98 et plus. L'éditeur : Chrome 100, Safari 15.4, Firefox 98 et plus.

**Project Type**: intégration personnalisée pour Home Assistant, avec deux panneaux web (l'éditeur et le mur)

**Performance Goals**: enregistré en moins de 1 s et suivi par le mur en moins de 2 s (SC-003) ; proposition d'une pièce de douze appareils en moins de 3 s (SC-002) ; éditeur ouvert en moins de 3 s avec vingt écrans et cinq cents appareils (SC-013)

**Constraints**: le mur au plus 200 ko compressés dont 100 ko de code (alerte à 90 ko), l'éditeur au plus 260 ko dont 160 ko de code (alerte à 144 ko) ; aucune requête vers Internet ; aucune entrée-sortie bloquante ; aucune commande d'appareil depuis l'éditeur

**Scale/Scope**: quelques administrateurs, vingt écrans de une à cinq pages, cinq cents appareils, cinquante panneaux au plus

## Constitution Check

*Revu avant la recherche, puis après la conception. Aucun principe enfreint, aucun amendement n'est supposé.*

| Principe | Verdict | Comment le plan le respecte |
| --- | --- | --- |
| I. Home Assistant d'abord | Respecté | Chaque choix cite sa règle ([research.md](./research.md)). Deux API non documentées entrent, chacune dans un seul module avec son repli et son test : l'historique du recorder (`usage.py`, R11) et `hass.themes.darkMode` (`ha-mode.ts`, R18). Le catalogue vient des registres documentés, côté serveur, jamais de `hass.entities` (R9). |
| II. Grille figée, gestes simples | Respecté | Aucune taille, aucun domaine, aucun geste nouveau au mur. Rien ne se réorganise sans geste de l'administrateur : une suggestion ne s'applique jamais, un déplacement suit quatre cas fixes sans réarranger les voisins. Un test le prouve pour chaque appareil qui arrive, part ou tombe. |
| III. Une seule source | Respecté | Le dessin de l'aperçu est celui du mur, un seul code (R2). `domains.json` reste la seule table des domaines et gagne `find` et `proposed`. Citron reste un module, sa couleur par jetons. Les textes sont dans `translations/`. Aucun composant `ha-*` (R1). |
| IV. Léger et local | Respecté, avec une alerte | Rien d'Internet ; polices et icônes livrées. Budget propre à l'éditeur, plus large que celui du mur (160 ko de code, R3), mesuré dès le lot 1, alerte à 144 ko. Un carreau ne se redessine que si son entité change : le carreau partagé garde `shouldUpdate`. Les lectures d'historique et de registres se font hors de la boucle (A-31). Aucune dépendance nouvelle (R23). |
| V. Vérifié avant fusion | Respecté | Tests par les interfaces de Home Assistant ; 95 % de couverture ; chaque lot a sa tâche « regarder dans le Home Assistant de développement » ([quickstart.md](./quickstart.md)). Ce que seule la personne ou un vrai panneau peut juger est listé et n'est jamais dit « fait » avant (lot 15). |
| VI. Ce qui est publié ne casse pas | Respecté | Le document passe de 1.1 à 1.2 par une migration versionnée testée avec un vrai fichier 1.1 ; rien n'est supprimé de ce qui existe ; les quinze noms nouveaux sont listés dans [contracts/names.md](./contracts/names.md) ; un mur ancien lit un document enrichi. Le retour à une version sans éditeur n'est pas pris en charge, et le dit. |
| VII. Décider au grand jour | Respecté | La question 14 est tranchée ici et retirée des questions ouvertes ; `AGENTS.md` reçoit les décisions dans la même pull request. Les quatre points qui restent au mainteneur (couleurs, histoire 11, budget, cible de l'éditeur) sont dits dans [research.md](./research.md) et au rapport, avec une valeur par défaut. |

## Conception

### Backend

| Module | Rôle | Règles |
| --- | --- | --- |
| `layout.py` | Le schéma, avec `rev`, `remind_lights` et `home` d'un écran ; les vérifications d'écriture. | A-20, A-39 |
| `storage.py` | `LayoutStore`, une sous-classe de `Store` qui migre 1.1 vers 1.2 ; le nombre de carreaux écartés à la lecture. | A-17 à A-20 |
| `edit.py` | Les écritures par sujet : comparaison de `rev`, unicité des noms, suppression d'un écran et de ses carreaux de la page « Maison ». | A-23, A-24 |
| `catalog.py` | Les trois niveaux de la règle 7, l'entité principale d'un appareil, les capteurs d'en-tête. Réutilise la pièce de `rooms.py`. | A-34 |
| `sizing.py`, `usage.py` | Les tailles proposées ; l'usage des 30 jours. Seul `usage.py` touche l'historique. | A-31, non documenté |
| `proposal.py` | Une pièce devient des pages, avec une raison par carreau. Ne stocke rien. | A-31 |
| `suggestions.py` | Les trois situations, comparées aux écrans ; ne change jamais un écran. | A-31, A-34 |
| `memory.py` | `zellige.editor` : panneaux et marques de suggestion, écrits en différé. | A-17 à A-19 |
| `websocket/` | Une commande par fichier : quinze nouvelles, une enrichie (une seizième, `display/subscribe`, au lot 16). | A-21 à A-24 |
| `devices.py`, `sensor.py`, `binary_sensor.py`, `number.py` | Lot 16 seulement : l'appareil de chaque écran et ses trois entités. | A-12, A-13, A-35 |
| `domains.json`, `domains.py` | `find` et `proposed` par domaine. | constitution III |
| `diagnostics.py` | Version 1.2 et nombre de panneaux, jamais de nom. | A-37 |
| `manifest.json` | `after_dependencies: ["recorder"]`. | |
| `__init__.py` | Charge `memory` et le catalogue avec l'entrée ; `async_remove_entry` efface les deux fichiers. | A-13, A-14, A-19 |

Tout le calcul d'un catalogue, d'une proposition ou d'une suggestion vit dans des fonctions qui ne touchent pas à `hass` autrement qu'en lecture : un test les appelle directement, et un second test les appelle par la commande.

### Interface

```text
frontend/
  shared/
    src/
      draw/                       le dessin, venu du mur : tile.ts, page.ts, header.ts,
                                  templates/, shown.ts, fit.ts, motion.ts, styles.ts,
                                  rooms.ts (le périmètre d'un carreau), pages.ts
      theme/ha-mode.ts            haDarkMode(hass), seule lecture de darkMode
      theme/palette.ts            la liste des couleurs de Citron proposées
      parent.ts                   le seul appel vers la fenêtre parente
      websocket/                  une paire de fichiers par commande, comme au mur
      search.ts                   recherche par sous-chaîne sans accents
  scripts/                        check-size.mjs, le filtre de textes par surface, la police
  wall/
    src/                          ce qui n'est qu'au mur : sheets/, sleep, alerte, connexion,
                                  gestes, commandes, mémoire de l'écran, signal de présence
  panel/                          l'éditeur
    src/
      zellige-panel.ts            l'élément : état de connexion, abonnements, vue courante
      tokens.ts                   les jetons de l'éditeur (Citron clair et sombre)
      store/                      l'état de la page : écrans, catalogue, panneaux, suggestions, brouillon
      saving.ts                   l'envoi de l'écran entier, un seul en vol, les cinq états
      place.ts                    les quatre cas d'un déplacement, fonction pure
      drag.ts, keys.ts            glisser (souris, doigt) et clavier
      list/                       la liste, ses cartes, l'état vide
      create/                     « Nouvel écran », la proposition, l'écran vide
      screen/                     la grille : appareils, aperçu, réglages du carreau, pages, Maison
      pickers/                    appareil, icône, scène et action, taille
      settings/                   réglages d'un écran, dupliquer, régénérer, supprimer
      installation/               couleur et style d'icônes
      panels/                     le guide « Brancher un panneau », la présence
      suggestions/                le panneau de suggestions et ses cartes
      phone/                      barre du bas, feuille du carreau
    test/
```

- **Un aperçu** est un `zellige-page` en lecture seule, à 480 × 480 px, mis à l'échelle quand la place manque. La couche de sélection est à part : elle ne reçoit que le toucher et le clavier de l'éditeur.
- **Une écriture** est un geste sur la copie de l'écran de la page, puis un envoi de l'écran entier ([research.md](./research.md), R19).
- **La disposition** se décide à la largeur de l'iframe : trois colonnes, ou la disposition du téléphone (FR-054).
- **Le mode** de l'éditeur suit `haDarkMode` ; celui de l'aperçu vient de l'écran ou de l'interrupteur.

### Contrôles

Les six contrôles du socle, avec quatre ajouts : le budget de poids de l'éditeur à côté de celui du mur, un contrôle des fichiers construits qui lit le mur en ES2019 et l'éditeur en ES2022, un test qu'aucun code de l'éditeur n'appelle `callService`, et deux tests qui gardent un mur ancien lisible : les champs de la version 1.1 gardent leur sens dans ce que le serveur envoie, et un document 1.1 de référence donne le même dessin qu'avant ([research.md](./research.md), R16).

### Où chaque exigence est tenue

| Exigences | Où | Lot |
| --- | --- | --- |
| FR-001, FR-002, FR-006 | `require_admin` de chaque écriture ; lecture seule du carreau ; aucune suggestion ne s'applique | 2, 1, 13 |
| FR-003, FR-004, FR-007, FR-008 | `saving.ts`, `edit.py`, `rev` | 2, 5 |
| FR-005 | `layout/subscribe` | 2, 4 |
| FR-009 à FR-012 | `list/` | 5 |
| FR-013 à FR-019 | `catalog.py`, `proposal.py`, `usage.py`, `create/` | 3, 6 |
| FR-020 à FR-022 | `settings/`, `edit.py` | 9, 2 |
| FR-023 à FR-032 | `screen/`, `place.ts`, `drag.ts`, `pickers/` | 7 |
| FR-033 à FR-035 | `pickers/` | 11 |
| FR-036 à FR-039 | `screen/` (pages et Maison), `contracts/wall.md` | 4, 8 |
| FR-040 à FR-042 | `settings/` | 9 |
| FR-043 à FR-045 | `installation/` | 10 |
| FR-046 à FR-048 | `memory.py`, `websocket/panels_*.py`, `panels/`, signal du mur | 12 |
| FR-049 à FR-052 | `suggestions.py`, `suggestions/` | 13 |
| FR-053 | `devices.py`, trois plateformes | 16 |
| FR-054 à FR-056 | `phone/`, `drag.ts`, `keys.ts`, tests de contraste | 14 |
| FR-057 | `translations/`, filtre de textes | 1 et tous |
| FR-058 | `check-size.mjs`, contrôle des fichiers construits | 1 et tous |
| FR-059, FR-060 | `layout.py`, `script/examples`, `script/load_examples.py` | 2, 3 |

### Où chaque critère de réussite se vérifie

| Critère | Comment | Lot |
| --- | --- | --- |
| SC-001 | Une personne qui n'a jamais vu l'éditeur, chronométrée : seule la personne peut le dire | 15 |
| SC-002 | Mesure de `zellige/proposal/get` sur douze appareils, et de l'affichage | 3, 6 |
| SC-003 | Enregistrement et suivi du mur, mesurés dans le Home Assistant de développement | 7 |
| SC-004, SC-005, SC-006 | Tests : rien ne change sans geste, rien ne commande, droits | 6, 13 ; 1, 7 ; 5 |
| SC-007 | Test sur les 33 domaines et toutes leurs tailles | 7 |
| SC-008 | Tests de rechargement par domaine de stockage, puis un vrai redémarrage | 2, 12, 13, 15 |
| SC-009 | Même code de dessin, comparé au mur sur chaque page d'exemple | 1, 7 |
| SC-010, SC-011 | Tests à 360 px et de contraste ; lisibilité au doigt sur un vrai téléphone | 14 |
| SC-012 | Contrôle des fichiers construits, puis mesure dans le navigateur | 1, 14, 15 |
| SC-013 | Mesure à vingt écrans et cinq cents appareils ; le téléphone reste à mesurer | 15 |
| SC-014 | Relecture des quinze maquettes contre ce qui est écrit | 15 |

## Les lots

Chaque lot est une pull request qui fonctionne seule : les six contrôles verts, le budget respecté, des tests, et ce qu'on voit à la fin dit dans [tasks.md](./tasks.md). **L'éditeur est utilisable après le lot 7** : on crée l'écran d'une pièce, on le retouche, on le voit sur le mur.

| Lot | Titre | Histoire | Dépend de | Taille |
| --- | --- | --- | --- | --- |
| 1 | Dessin partagé, cible et budget de l'éditeur | — | — | L |
| 2 | Stockage 1.2 et écritures | 1, 2 (socle) | — | M |
| 3 | Catalogue, tailles et proposition | 1 (socle) | — | L |
| 4 | Le mur lit le document enrichi | 4 (socle) | 1, 2 | M |
| 5 | Coque de l'éditeur et liste des écrans | 1, 3 | 1, 2 | L |
| 6 | Créer un écran depuis une pièce | 1 | 3, 5 | M |
| 7 | Retoucher la grille | 2 | 4, 5 | XL |
| 8 | Pages et page « Maison » | 4 | 7 | M |
| 9 | Réglages d'un écran, dupliquer, régénérer, supprimer | 3, 5 | 6, 7 | L |
| 10 | Réglages de l'installation | 6 | 5 | M |
| 11 | Scènes, actions, appareils d'ailleurs, écran vide | 7 | 7 | M |
| 12 | Panneaux et présence | 8 | 4, 5 | L |
| 13 | Suggestions | 9 | 7, 12 | L |
| 14 | Téléphone, fenêtre étroite, accessibilité | 10 | 8, 9, 10, 11, 13 | L |
| 15 | Vérification et finitions | — | 1 à 14 | S |
| 16 | L'écran comme appareil | 11 | 9, 12 | M |

**Ce qui peut avancer en même temps** (chaque agent dans sa propre copie), parce que les fichiers ne se recoupent pas : voir le graphe de [tasks.md](./tasks.md). En bref : les lots 1, 2 et 3 d'abord, ensemble ; puis 4 et 5 ; puis 6, 7, 10 et 12 ; puis 8, 9, 11 et 13 ; puis 14, 15, 16. Les seuls fichiers communs à plusieurs lots sont les listes d'enregistrement des commandes, les fichiers de texte, la route de `zellige-panel.ts` (le lot 5 prépare les routes pour que les suivants ne fassent que remplir leur dossier) et quelques lignes dites dans [tasks.md](./tasks.md) : celui qui fusionne en second les reprend.

## Project Structure

```text
specs/003-editor/
├── spec.md
├── maquettes.md
├── plan.md              ce fichier
├── research.md
├── data-model.md
├── contracts/           names.md, websocket.md, layout.md, wall.md, editor.md
├── quickstart.md
├── checklists/
└── tasks.md
```

**Structure Decision**: celle du socle et du mur, complétée de `edit.py`, `catalog.py`, `sizing.py`, `usage.py`, `proposal.py`, `suggestions.py`, `memory.py` côté Python, et de `frontend/shared/src/draw/` et du contenu de `frontend/panel/src/` côté interface.

## Ce que le plan suppose

- Rien n'a été essayé sur un vrai téléphone ni sur un vrai panneau : le glissé au doigt, le poids sur un téléphone, ce qui entoure le mur et l'effet de l'assombrissement se jugent là (lot 15).
- Home Assistant transmet le sous-chemin `/zellige_wall/<id>` au panneau en `route.path`. À vérifier au lot 4, avec un repli.
- La taille réelle du dessin partagé est estimée à 38,7 ko compressés ; l'interface de l'éditeur est estimée à 40–55 ko. Les deux se mesurent au lot 1 puis à chaque lot.
- Le fonctionnement de `get_significant_states` pour des centaines de milliers de lignes d'historique n'a pas été mesuré : la proposition le borne à 2,5 s, et le lot 3 le mesure sur un historique de test de 30 jours.
- La liste de huit couleurs du lot 10 est provisoire.

## Complexity Tracking

Aucun écart à la constitution. Deux points à surveiller, qui ne sont pas des écarts :

- le budget de poids de l'éditeur peut demander un changement de [checks.md](../001-foundation/contracts/checks.md), donc l'accord du mainteneur (R3) ;
- l'histoire 11 change une ligne d'`AGENTS.md` (« Entités propres ») : elle se fait dans le lot 16, après confirmation, et pas avant.
