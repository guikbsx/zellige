# Fichiers communs de l'interface

Ce que les lots Mur et Éditeur trouvent prêt dans `frontend/shared/src/`.

## `layout.ts`

- `Screen.area_ids?: string[]`, `Screen.actions?: RowAction[] | null`, `Size` avec `tall`, `SharedHome.actions?`, `SharedHome.hidden_areas?`, `Rooms.covers?`, `players?`, `locks?`.
- `roomsOf(screen)` : les pièces d'un écran. Ne pas lire `area_ids` à la main.
- `HOME_SCREEN_ID = '_home'`.
- L'interface ne connaît plus les champs de la 0.3.0 (`area_id`, `Screen.home`, `SharedHome.tiles`, `formats`, case `lights_off`) : le serveur convertit à la lecture et ne les envoie jamais.

## `actions.ts`

| Fonction | Rôle |
| --- | --- |
| `rowOf(actions, hasLights)` | La rangée à montrer : la sienne, sinon « Tout éteindre » s'il y a des lumières. |
| `shownCount(format)` | Combien une page carrée montre au plus (3) ; les autres selon la largeur. |
| `allowedEntity(entityId, deviceClass)` | Ce qui peut être proposé et lancé (FR-004). |
| `targetsOf(action, rooms, states, areas)` | Les lumières, les volets (jamais garage, portail, porte, fenêtre ni trappe) ou les lecteurs que vise une action ; `areas` vide = toute la maison. |
| `ACTION_DOMAINS`, `MAX_ACTIONS` | Les mêmes que `custom_components/zellige/actions.py`. |

## `shapes.ts`

`usefulSizes(hass, entityId)` : les formes du domaine (`domains.json`), sans les formes à jauge (`tall`, `large`) quand l'appareil n'a rien qu'on puisse régler, d'après ce qu'il déclare et non d'après son état ([research.md](../research.md), R8). Sans état connu, toutes.

`hasWideButtons(hass, entityId)` : si la forme large de l'appareil porte des boutons, demandé au dessin du mur (un appareil éteint qui les montre allumé compte).

## `home.ts`

| Fonction | Rôle |
| --- | --- |
| `screenOfRoom(screens, areaId)` | L'écran de cette seule pièce, sinon le premier qui la contient. |
| `pagesFor(rooms, format)` | Les pages des appareils recommandés d'une ou plusieurs pièces : écran composé d'une pièce (FR-024), ou double de « Maison » (FR-020). Cinq pages au plus : les cinq premières pièces en commencent une chacune ; les autres, et ce qu'une pièce n'a pas pu garder sur les siennes, prennent les places libres de toutes les pages. `left` compte ce qui ne tient nulle part. |

## `websocket/`

| Fichier | Contenu |
| --- | --- |
| `home-subscribe.ts` | `HOME_SUBSCRIBE`, `HomeEvent`, `HomeRoom` |
| `home-save.ts` | `saveHome(hass, rev, home)`, `HomeSettings` |
| `panels-delete.ts`, `panels-dissociate.ts`, `panels-restore.ts` | `deletePanel`, `dissociatePanel`, `restorePanel` |
| `panels-follow.ts` | `followPanel(panelId)`, `PanelState` |
| `proposal-get.ts` | `getProposal(hass, areaIds, format?, name?)` |

## `draw/rooms.ts`

`Scope` gagne `{ kind: 'rooms', areas }` ; `scopeOfRooms(areas)` : aucune = la maison, une = la pièce, plusieurs = ces pièces.

## Dessin (ajouté par le lot Mur)

| Fichier | Contenu |
| --- | --- |
| `draw/row.ts` | La rangée : `capsulesOf`, `rowOfScreen`, `capsuleCount`, `rowPlace`, `drawRow`. |
| `draw/page.ts` | La page d'un écran dessine sa rangée elle-même et prend la classe `rowed` ; `capsulesOfPage` dit ce qu'elle porte. |
| `draw/geometry.ts` | `withRow(box)` : la grille 19 px plus bas, la page de la même taille. `rowArea(box)` : où est la rangée, en pixels de la page. |
| `draw/pages.ts` | `screenPages` pour le mur, `windowsOf` pour l'aperçu. |
| `draw/header.ts` | `Extras` gagne `home`, `aside` et `compact` ; `back` est une flèche ronde avant le titre. |
| `draw/touch.ts` | La directive des gestes, commune à la page et au mur. |

Pour l'éditeur : un appui sur la rangée se prend avec un bouton posé sur `rowArea(box)`, et la sélection des cases se place avec `withRow(box)` dès que `capsulesOfPage(…)` rend quelque chose.
