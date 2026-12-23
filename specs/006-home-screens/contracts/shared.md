# Fichiers communs de l'interface

Ce que les lots Mur et Éditeur trouvent prêt dans `frontend/shared/src/`.

## `layout.ts`

- `Screen.area_ids?: string[]`, `Screen.actions?: RowAction[] | null`, `Size` avec `tall`, `SharedHome.actions?`, `SharedHome.hidden_areas?`, `Rooms.covers?`, `players?`, `locks?`.
- `roomsOf(screen)` : les pièces d'un écran (lit aussi l'ancien `area_id`). Ne pas lire `area_id` ni `area_ids` à la main.
- `HOME_SCREEN_ID = '_home'`.
- Gardés pour compiler le mur et l'éditeur actuels, à retirer par la Vérification : `area_id`, `Screen.home`, `SharedHome.tiles`, `formats`, `kind: 'lights_off'`.

## `actions.ts`

| Fonction | Rôle |
| --- | --- |
| `rowOf(actions, hasLights)` | La rangée à montrer : la sienne, sinon « Tout éteindre » s'il y a des lumières. |
| `shownCount(format)` | Combien une page carrée montre au plus (3) ; les autres selon la largeur. |
| `allowedEntity(entityId, deviceClass)` | Ce qui peut être proposé et lancé (FR-004). |
| `targetsOf(action, rooms, states, areas)` | Les lumières, les volets (jamais garage, portail, porte, fenêtre ni trappe) ou les lecteurs que vise une action ; `areas` vide = toute la maison. |
| `ACTION_DOMAINS`, `MAX_ACTIONS` | Les mêmes que `custom_components/zellige/actions.py`. |

## `shapes.ts`

`usefulSizes(hass, entityId)` : les formes du domaine (`domains.json`), sans les formes à jauge (`tall`, `large`) quand l'appareil n'a pas de jauge. Sans état connu, toutes.

## `home.ts`

| Fonction | Rôle |
| --- | --- |
| `screenOfRoom(screens, areaId)` | L'écran de cette seule pièce, sinon le premier qui la contient. |
| `pagesFor(rooms, format)` | Les pages des appareils recommandés d'une ou plusieurs pièces : écran composé d'une pièce (FR-024), ou double de « Maison » (FR-020). Une page au moins par pièce, cinq au plus ; `left` compte ce qui ne tient pas. |

## `websocket/`

| Fichier | Contenu |
| --- | --- |
| `home-subscribe.ts` | `HOME_SUBSCRIBE`, `HomeEvent`, `HomeRoom` |
| `home-save.ts` | `saveHome(hass, rev, home)`, `HomeSettings` |
| `panels-delete.ts`, `panels-dissociate.ts`, `panels-restore.ts` | `deletePanel`, `dissociatePanel`, `restorePanel` |
| `panels-follow.ts` | `followPanel(panelId)`, `PanelState` |
| `panels-forget.ts` | gardé pour l'éditeur actuel ; utiliser `deletePanel` |
| `proposal-get.ts` | `getProposal(hass, areaIds, format?, name?)` |

## `draw/rooms.ts`

`Scope` gagne `{ kind: 'rooms', areas }` ; `scopeOfRooms(areas)` : aucune = la maison, une = la pièce, plusieurs = ces pièces.

## Dessin (ajouté par le lot Mur)

| Fichier | Contenu |
| --- | --- |
| `draw/row.ts` | La rangée : `capsulesOf`, `rowOfScreen`, `capsuleCount`, `rowPlace`, `drawRow`. |
| `draw/page.ts` | La page d'un écran dessine sa rangée elle-même et prend la classe `rowed` ; `capsulesOfPage` dit ce qu'elle porte. |
| `draw/geometry.ts` | `withRow(box)` : la grille 19 px plus bas, la page de la même taille. `rowArea(box)` : où est la rangée, en pixels de la page. |
| `draw/pages.ts` | `screenPages` pour le mur. `pagesOf` et `homePageOf` ne servent plus qu'à l'aperçu de l'ancienne page « Maison » : à retirer avec elle. |
| `draw/header.ts` | `Extras` gagne `home`, `aside` et `compact` ; `back` est une flèche ronde avant le titre. |
| `draw/touch.ts` | La directive des gestes, commune à la page et au mur. |

Pour l'éditeur : un appui sur la rangée se prend avec un bouton posé sur `rowArea(box)`, et la sélection des cases se place avec `withRow(box)` dès que `capsulesOfPage(…)` rend quelque chose.
