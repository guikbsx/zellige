# Implementation Plan: Actions, pièces, « Maison », formes et panneaux

**Branch**: `v040-foundations`, puis une branche par lot | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

## Summary

La 0.4.0 donne à chaque écran des pièces (aucune à plusieurs) et une rangée d'actions, ajoute la forme 1×2, remplace la page « Maison » par un écran généré, et permet de supprimer ou dissocier un panneau. Un premier lot change les données, le serveur et les fichiers communs ; puis le mur et l'éditeur s'en servent, en parallèle, sans presque retoucher au serveur. Une migration (`zellige.layout` 1.4), une autre, sans conversion, pour les panneaux (`zellige.editor` 1.2).

## Technical Context

**Language/Version**: Python 3.14 (backend), TypeScript (interface, Lit)

**Primary Dependencies**: Home Assistant 2026.12.3, Probatio, Lit. Aucune nouvelle.

**Storage**: `Store` : `zellige.layout` (1.4), `zellige.editor` (1.2), et une copie unique du fichier d'avant la mise à jour, `zellige.layout_before_0_4`.

**Testing**: pytest par les interfaces de Home Assistant ; vitest avec happy-dom.

**Target Platform**: mur Chrome 67 ; éditeur Chrome 100.

**Project Type**: intégration personnalisée Home Assistant (backend et interface).

**Performance Goals**: « Maison » composée sans retarder le mur : l'historique est lu au plus une fois par jour (2,5 s au plus, sinon sans lui).

**Constraints**: scripts du mur sous 100 ko (alerte 90), de l'éditeur sous 160 ko (alerte 144) ; au départ 68 ko et 118 ko.

**Scale/Scope**: une maison : quelques dizaines de pièces, quelques centaines d'entités.

## Constitution Check

| Principe | Verdict |
| --- | --- |
| I. Sources | Passe : A-17 à A-21, A-23, A-24, A-31, A-34, A-39, B-16, B-17. Vérifié dans le code installé : la migration de `Store` (`helpers/storage.py`), l'ordre des pièces et leur capteur de température (`helpers/area_registry.py`). |
| II. Grille figée, gestes simples | **Écart** : une forme 1×2, des boutons sur le 2×1, et la vue en sections de « Maison » qui défile de haut en bas. Décidé par la personne le 2026-12-22 (maquettes) ; amendement 3.0.0, dans la pull request des fondations. |
| III. Une seule source | Passe : les formes restent dans `domains.json` ; les règles de la rangée, écrites une fois par côté (`actions.py`, `actions.ts`), sont tenues égales par un test. |
| IV. Léger et local | Passe : aucune dépendance, aucune ressource extérieure. |
| V. Vérifié avant fusion | Passe : tests par les interfaces de Home Assistant ; migration essayée sur un fichier écrit par la 0.3.0. L'essai sur un vrai panneau reste à faire. |
| VI. Ce qui est publié ne casse pas | Passe : migrations versionnées ; `panels/forget`, `area_id` et les cases « Tout éteindre » restent acceptés d'un client 0.3.0. Nouveaux noms définitifs dans [contracts/websocket.md](./contracts/websocket.md#noms-définitifs). |
| VII. Décider au grand jour | Passe : aucune question ouverte tranchée ; les choix par défaut sont dans la spécification. |

Après le dessin (phase 1) : mêmes verdicts.

Procédure : la spécification demande l'amendement dans sa propre pull request ; la consigne permet de le joindre au lot des fondations. Il y est, dans son propre commit, qui se sépare sans toucher au reste.

## Conception

### Backend (`custom_components/zellige/`)

| Module | Changement |
| --- | --- |
| `layout.py` | Écran : `area_ids`, `actions` ; « Maison » : `actions`, `hidden_areas` ; taille `tall` ; l'identifiant `_home` réservé ; les formes anciennes (`area_id`, case `lights_off`) converties à la lecture et à l'écriture. |
| `upgrade.py` (nouveau) | Un document 0.3.0 en document 0.4.0 : les pages « Maison » retouchées deviennent des écrans. Utilisé par la migration et par `layout/save`. |
| `actions.py` (nouveau) | Ce qu'une rangée peut porter, et les boutons à sens risqué. |
| `storage.py` | 1.4, la copie d'avant la mise à jour, ce qu'on écrit pour rester lisible par la 0.3.0. |
| `edit.py` | Règles d'écriture : pas deux fois la même action ; « Maison » ne porte plus de cases. |
| `proposal.py` | Aucune à plusieurs pièces, une page par pièce. |
| `suggestions.py` | Toutes les pièces de l'écran ; aucune sans pièce ; `tall` jamais choisie d'office. |
| `rooms.py` | Volets, lecteurs et serrures dans ce que le mur reçoit. |
| `home.py` (nouveau) | L'écran « Maison » : par pièce, température et appareils recommandés. Réutilise `catalog.py` (le niveau 1 de la règle 7, plus toutes les lumières d'un appareil, [research.md](./research.md) R5) et `usage.py`. |
| `memory.py` | Panneau supprimé ou dissocié, et qui suit cet état. |
| `websocket/` | `home_subscribe`, `panels_delete`, `panels_dissociate`, `panels_restore`, `panels_follow` ; les autres selon les contrats. |

### Interface commune (`frontend/shared/`)

| Module | Rôle |
| --- | --- |
| `layout.ts` | Types de 0.4.0, `roomsOf`, `HOME_SCREEN_ID`. |
| `actions.ts` | La rangée : valeur par défaut, ce qui est montré, ce que chaque action vise, ce qui est interdit (FR-004). |
| `shapes.ts` | Les formes utiles à un appareil (FR-033). |
| `home.ts` | « Son écran » d'une pièce, l'écran composé d'une pièce, les pages d'un double de « Maison ». |
| `websocket/` | Un fichier par commande. |

Détail et formes exactes : [contracts/shared.md](./contracts/shared.md).

Le mur et l'éditeur actuels ne changent que là où les données ont changé (`area_id` devient `area_ids`). Ils ne dessinent encore ni la rangée, ni « Maison », ni la forme 1×2 : ce sont les lots suivants.

### Revenir à 0.3.0

Essayé le 2026-12-23 avec le code de la 0.3.0 publiée, sur des fichiers écrits par ces fondations à partir d'un fichier 0.3.0 (pages « Maison », cases « Tout éteindre » dont une renommée, deux panneaux).

- Home Assistant donne le fichier 1.4 à la 0.3.0, qui réécrit son en-tête en 1.3 sans toucher au contenu.
- **Juste après la mise à jour, sans rien avoir modifié : la 0.3.0 ouvre tout.** Les pages « Maison » y sont des écrans « Ma maison » et la page « Maison » est vide.
- Après une modification faite en 0.4.0, elle ouvre encore le fichier tant qu'aucun écran n'a plusieurs pièces ni de rangée réglée, et que « Maison » n'a ni pièce masquée ni action. Un « Tout éteindre » renommé compte comme une rangée réglée dès la première écriture. Une case 1×2 est laissée de côté, gardée au fichier ; les cases « Tout éteindre » n'y sont plus.
- Sinon elle refuse le document (« Les écrans Zellige enregistrés sont illisibles ») sans le toucher : **ne pas supprimer Zellige**, cela efface les fichiers. Repasser en 0.4.0 retrouve tout.
- **Pour revenir exactement à l'état d'avant** : Home Assistant arrêté, copier `.storage/zellige.layout_before_0_4` sur `.storage/zellige.layout`. Essayé : les écrans, les cases et la page « Maison » reviennent à l'identique.
- Panneaux : la 0.3.0 oublie « supprimé » et « dissocié » ; un panneau supprimé y redevient un panneau sans écran.

## Lots

| Lot | Contenu | Dépend de |
| --- | --- | --- |
| Fondations | données, migration, serveur, fichiers communs, constitution et décisions | |
| Mur | `frontend/shared/src/draw/`, `frontend/wall/` : rangée, formes et boutons, « Maison », glissement, panneau supprimé | Fondations |
| Éditeur | `frontend/panel/` : pièces, rangée, « Maison », poignées, formes, panneaux | Fondations |
| Vérification | ensemble dans un Home Assistant de développement, poids, nettoyage des champs anciens | Mur, Éditeur |

## Project Structure

### Documentation (this feature)

```text
specs/006-home-screens/
├── spec.md, checklists/requirements.md
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/   websocket.md, shared.md
└── tasks.md
```

### Source Code (repository root)

```text
custom_components/zellige/   comme ci-dessus
frontend/shared/src/         comme ci-dessus
frontend/wall/, panel/       adaptations minimales, puis les lots Mur et Éditeur
tests/data/                  layout_1_3.json, editor_1_1.json : écrits par la 0.3.0
```

**Structure Decision**: celle du dépôt, sans dossier nouveau.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| Défilement vertical de « Maison » (principe II) | FR-023 : toutes les pièces à la suite sur une tablette | Des pages balayées sur le côté cachent les pièces ; la personne a choisi les sections. Aucune jauge dans cette vue. |
| Copie du fichier d'avant la mise à jour | Revenir à 0.3.0 sans rien perdre | Garder les anciens champs dans le document : deux vérités à tenir d'accord. |
