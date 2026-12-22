# Implementation Plan: Formats d'écran et couleur par écran

**Branch**: `formats-foundations` puis un lot par branche | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

## Résumé

Un écran gagne un `format` et une `color` facultative. Le serveur valide, propose et suggère selon le format ; le dessin partagé sait dessiner une page de chaque format. Puis le mur et l'éditeur s'en servent, en parallèle. Une seule migration.

## Contexte technique

Celui des spécifications 002 et 003 : Python 3.14, TypeScript avec Lit, Chrome 67 pour le mur, budgets de 100 ko (mur) et 160 ko (éditeur) de scripts. Aucune dépendance nouvelle. Règles de Home Assistant utilisées : A-17 à A-20 (`Store`), A-21 à A-24 (commandes), B-03, B-12, B-33, B-34.

## Constitution Check

| Principe | Verdict |
| --- | --- |
| I. Sources | Passe : `Store` vérifié dans le code installé et essayé avec 0.1.0 ; barre latérale dans la documentation actuelle. |
| II. Grille figée | **Écart** : le principe dit « une grille fixe de 4 colonnes sur 3 rangées » et « un écran ne doit pas se réorganiser tout seul ». La décision du 2026-12-22 donne trois grilles fixes et un format adaptatif, où la fenêtre réorganise les rangées sans changer l'ordre. Trois tailles, gestes et sens sûr inchangés. |
| III. Une seule source | Passe : les formats sont écrits une fois par côté (`layout.py`, `formats.ts`), et un test les tient égaux. |
| IV. Léger et local | Passe : géométrie et écoulement en JavaScript, sans `min()` ni `aspect-ratio`. Mur à 65 ko de scripts, éditeur à 107 ko. |
| V. Vérifié avant fusion | Passe pour le dessin (tests, et pages regardées dans un navigateur) ; une vraie tablette reste à voir (lot V). |
| VI. Ce qui est publié ne casse pas | Passe : migration 1.3 testée depuis 1.1 et 1.2, clients 0.1.0 gardés. Nouveaux noms définitifs : `square`, `portrait`, `landscape`, `adaptive`, `format`, `formats`, `color`. |
| VII. Décider au grand jour | Passe : les choix par défaut sont listés dans la spécification. |

L'écart au principe II demande un amendement, dans une pull request à part et avec l'accord du mainteneur (gouvernance). Texte proposé pour la première et la cinquième puce, version 2.0.0 (un principe redéfini) :

> Une page DOIT être donnée par le format de l'écran : une grille fixe de 4 colonnes sur 3 rangées (carré), 4 sur 6 (portrait) ou 6 sur 3 (paysage), ou, en adaptatif, une liste ordonnée que la fenêtre répartit en colonnes et en rangées. Les carreaux ont trois tailles : 1 × 1, 2 × 1 et 2 × 2.
>
> Un écran NE DOIT PAS se réorganiser tout seul : sur une grille fixe aucun carreau ne change de place, en adaptatif aucun ne change de rang. Une page NE DOIT PAS défiler de haut en bas.

## Le document

```text
screens[].format   "square" | "portrait" | "landscape" | "adaptive"   absent : "square"
screens[].color    "#RRGGBB" ou null                                  absent : null
home.tiles         la page « Maison » carrée (inchangée)
home.formats       absent, ou { "portrait"?, "landscape"?, "adaptive"? : { tiles } }
tiles[] (grille)   col, row, size, kind…
tiles[] (adaptif)  size, kind…      pas de col ni de row : l'ordre de la liste
```

- **Une page adaptative est un ordre, pas des positions.** Des positions inutiles seraient une seconde vérité à tenir d'accord avec l'ordre.
- Les grilles et `ADAPTIVE_PLACES = 60` sont dans `layout.py` et `frontend/shared/src/formats.ts`.
- En mémoire et dans ce que le serveur envoie, chaque écran a son `format` et sa `color`. Dans le fichier, `square`, une couleur `null` et un `formats` vide ne s'écrivent pas : voir « Revenir à 0.1.0 ».
- La page « Maison » d'un format : `home.formats[format].tiles`, sinon `home.tiles`, lue rangée par rangée pour l'adaptatif.
- `zellige.layout` 1.3. La migration depuis 1.2 ne change rien au contenu ; depuis 1.1 elle ajoute les `rev` et `remind_lights` comme avant.

## Les commandes

| Commande | Ce qui change |
| --- | --- |
| `zellige/screens/create` | `screen.format` et `screen.color` facultatifs |
| `zellige/screens/save` | sans `format` ou `color`, l'écran garde les siens ; `color: null` revient à celle de l'installation. Changer de format : envoyer le nouveau `format` et des pages qui le suivent, sinon `invalid_screen` |
| `zellige/home/save` | champ `format` facultatif. Sans lui (ou `square`) : remplace la page carrée et garde les autres. Sinon `home.tiles` devient la page de ce format ; la carrée ne bouge pas. Un `home.formats` renvoyé tel quel est ignoré |
| `zellige/layout/save` | un écran sans `format` ou `color` garde les siens ; sans `home.formats`, les pages des autres formats restent |
| `zellige/proposal/get` | `format` facultatif ; `screen.format` dans la réponse |
| `zellige/suggestions/subscribe` | sur un écran adaptatif, `place` vaut `{ page }` |

Aucune commande, aucun code d'erreur, aucun élément nouveau.

## Le dessin partagé

| Module | Rôle |
| --- | --- |
| `formats.ts` | `GRIDS`, `FORMATS`, `ADAPTIVE_PLACES`, `formatOf`, `placesOf`, `flow` (une liste sur les pages d'une grille), `unplaced`, `convertTiles` (changement de format : ce qui reste, ce qui sort), `homeTilesOf` |
| `draw/geometry.ts` | `geometryOf(format, room?)` : page, place de la grille, espaces, échelle ; `pageStyle`, `gridStyle`, `largeHeight` |
| `draw/pages.ts` | `pagesOf(layout, own, shown, grid?)` et `windowsOf(page, grid?)` : en adaptatif, une page devient autant de pages de fenêtre qu'il faut ; la clé d'une cellule y suit son rang, pas sa place |
| `draw/page.ts` | `zellige-page` reçoit la géométrie par `box` ; sans elle, la page minimale de son format. Une grande cellule aux rangées écartées reçoit sa hauteur, que suit sa jauge |
| `theme/citron.ts` | `colorOf(screen, settings)` |

```text
page minimale    largeur = 34 + 104 × colonnes + 10 × (colonnes − 1)
                 hauteur = 97 + 104 × rangées + 10 × (rangées − 1) + 51
portrait,        échelle = min(room.width / largeur, room.height / hauteur) ; page = room / échelle
paysage
adaptatif        échelle = 1 (moins si 2 × 2 ne tient pas) ; colonnes et rangées = ce qui entre
les deux          le surplus d'un sens va aux espaces (20 px au plus), puis aux marges, par moitiés
```

Le carré reste 480 × 480 quelle que soit la place : le mur en montre une ou deux pages, comme en 0.1.0.

## Structure

```text
custom_components/zellige/   layout.py, storage.py, edit.py, proposal.py, sizing.py,
                             suggestions.py, websocket/{home_save,layout_save,proposal_get}.py
frontend/shared/             src/{formats,layout}.ts, src/draw/{geometry,page,pages,tile,styles}.ts,
                             src/theme/citron.ts, src/websocket/{home-save,proposal-get,
                             suggestions-subscribe}.ts
frontend/wall/               lot M (les fondations n'y touchent que le numéro de page signalé)
frontend/panel/              lots E et A (les fondations n'y changent que des types)
```

Les lots et leurs fichiers : [tasks.md](./tasks.md).
