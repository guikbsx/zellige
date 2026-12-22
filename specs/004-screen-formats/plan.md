# Implementation Plan: Formats d'écran

**Branch**: `formats-foundations` puis un lot par branche | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

## Résumé

Un écran gagne un champ `format`. Le serveur valide, propose et suggère selon la grille du format ; le dessin partagé sait dessiner une page de chaque format. Puis le mur et l'éditeur s'en servent, en parallèle.

## Contexte technique

Celui des spécifications 002 et 003 : Python 3.14, TypeScript avec Lit, Chrome 67 pour le mur, budgets de 100 ko (mur) et 160 ko (éditeur) de scripts. Aucune dépendance nouvelle. Règles de Home Assistant utilisées : A-17 à A-20 (`Store`), A-21 à A-24 (commandes), B-03, B-33, B-34 (cible et poids).

## Constitution Check

| Principe | Verdict |
| --- | --- |
| I. Sources | Passe : `Store` vérifié dans le code installé ; barre latérale dans la documentation actuelle. |
| II. Grille figée | **Écart** : le principe dit « 4 colonnes sur 3 rangées ». La décision du 2026-12-22 donne trois grilles fixes. Le reste du principe tient : grille fixe, trois tailles, aucun réarrangement. |
| III. Une seule source | Passe : les formats sont écrits une fois par côté (`layout.py`, `formats.ts`), et un test les tient égaux. |
| IV. Léger et local | Passe : calcul de géométrie en JavaScript, sans `min()` ni `aspect-ratio`. |
| V. Vérifié avant fusion | Passe. Le remplissage sur une vraie tablette reste à regarder (lot V). |
| VI. Ce qui est publié ne casse pas | Passe : migration 1.3 testée depuis 1.1 et 1.2, clients 0.1.0 gardés. Nouveaux noms définitifs : `square`, `portrait`, `landscape`, `format`, `formats`. |
| VII. Décider au grand jour | Passe : les choix « Par défaut » sont listés dans la spécification. |

L'écart au principe II demande un amendement, dans une pull request à part et avec l'accord du mainteneur (gouvernance). Texte proposé pour la première puce, version 2.0.0 (un principe redéfini) :

> Une page DOIT être une grille fixe, donnée par le format de l'écran : 4 colonnes sur 3 rangées (carré), 4 sur 6 (portrait) ou 6 sur 3 (paysage), avec trois tailles de carreau : 1 × 1, 2 × 1 et 2 × 2.

## Le document

```text
screens[].format      "square" | "portrait" | "landscape"   absent : "square"
home.tiles            la page « Maison » carrée (inchangée)
home.formats          absent, ou { "portrait"?: { tiles }, "landscape"?: { tiles } }
```

- Les grilles : `square` 4 × 3, `portrait` 4 × 6, `landscape` 6 × 3 (colonnes × rangées), dans `layout.py` et `frontend/shared/src/formats.ts`.
- En mémoire et dans ce que le serveur envoie, chaque écran a son `format`. Dans le fichier, `square` ne s'écrit pas, ni un `formats` vide : voir « Revenir à 0.1.0 » dans la spécification.
- La page « Maison » d'un format : `home.formats[format].tiles`, sinon `home.tiles` (toujours valable : la grille carrée tient dans les deux autres).
- `zellige.layout` 1.3. La migration depuis 1.2 ne change rien au contenu ; depuis 1.1 elle ajoute les `rev` et `remind_lights` comme avant.

## Les commandes

| Commande | Ce qui change |
| --- | --- |
| `zellige/screens/create` | `screen.format` facultatif ; carré sans lui |
| `zellige/screens/save` | sans `screen.format`, l'écran garde le sien. Changer de format : envoyer le nouveau `format` et des pages qui tiennent dans sa grille, sinon `invalid_screen` |
| `zellige/home/save` | champ `format` facultatif. Sans lui (ou `square`) : remplace la page carrée et garde les autres. Avec `portrait` ou `landscape` : `home.tiles` devient la page de ce format ; la carrée ne bouge pas. Un `home.formats` renvoyé tel quel est ignoré |
| `zellige/layout/save` | un écran sans `format` garde le sien ; sans `home.formats`, les pages des autres formats restent |
| `zellige/proposal/get` | `format` facultatif ; `screen.format` dans la réponse |
| `zellige/screens/delete`, `layout/subscribe`, suggestions | pas de champ nouveau dans la demande ; elles suivent le format |

Aucune commande, aucun code d'erreur, aucun élément nouveau.

## Le dessin

`frontend/shared/src/draw/geometry.ts` : `geometryOf(format, room?)` rend la page (largeur, hauteur, place de la grille, espaces) et l'échelle à laquelle elle remplit `room`.

```text
page minimale   largeur = 34 + 104 × colonnes + 10 × (colonnes − 1)
                hauteur = 97 + 104 × rangées + 10 × (rangées − 1) + 51
échelle         min(room.width / largeur, room.height / hauteur)
page            room / échelle ; le surplus d'un sens va aux espaces (20 px au plus),
                puis aux marges, par moitiés
```

Le carré reste 480 × 480, quelle que soit la place : le mur en montre une ou deux pages, comme en 0.1.0.

`zellige-page` reçoit la géométrie par sa propriété `box` (sans elle : la page minimale du format de son écran). Celui qui la tient donne sa taille à l'élément avec `pageStyle(box)`. Une grande cellule dont les rangées s'écartent reçoit sa hauteur intérieure, que suit sa jauge.

## Structure

```text
custom_components/zellige/   layout.py, storage.py, edit.py, proposal.py, sizing.py,
                             suggestions.py, websocket/{home_save,layout_save,proposal_get}.py
frontend/shared/src/         formats.ts, layout.ts, draw/{geometry,page,tile,styles,pages}.ts,
                             websocket/{home-save,proposal-get}.ts
frontend/wall/               lot M
frontend/panel/              lot E
```

Les lots et leurs fichiers : [tasks.md](./tasks.md).
