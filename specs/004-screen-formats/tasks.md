# Tasks: Formats d'écran et couleur par écran

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

**Tests** : avant le code, comme le demande la constitution (principe V). Un lot = une pull request, `script/check` vert, budget de poids tenu.

## Ordre et travail en parallèle

```text
                 ┌── M  le mur ──────────────────────┐
F (fondations) ──┼── E  l'éditeur : formats, couleur ├── V  vérification sur appareil, version 0.2.0
                 ├── A  l'éditeur : adaptatif ───────┤
                 └── D  mode d'emploi ───────────────┘
```

M, E, A et D partent de `main` une fois F fusionné et avancent en même temps. Ce que F pose dans `frontend/shared/` ne se change pas dans ces lots : un manque se signale, pour éviter deux retouches en conflit.

| Lot | Fichiers |
| --- | --- |
| F | `custom_components/zellige/` (serveur), `tests/`, `frontend/shared/`, `script/load_examples.py` (version du fichier), quelques types dans `frontend/panel/`, une ligne dans `frontend/wall/`, `specs/`, `docs/`, `AGENTS.md` |
| M | `frontend/wall/` seulement (`src/`, `test/`) |
| E | `frontend/panel/` sauf `src/screen/order/`, `custom_components/zellige/translations/en.json` et `fr.json` (préfixes `editor_format_` et `editor_color_`), `specs/003-editor/contracts/names.md` (ses lignes) |
| A | `frontend/panel/src/screen/order/` (nouveau dossier), `frontend/panel/test/order*.test.ts`, les traductions (préfixe `editor_order_`), `names.md` (ses lignes) ; **une seule ligne partagée avec E** : dans `screen/screen-view.ts`, montrer la vue d'ordre quand l'écran est adaptatif |
| D | `README.md`, un nouveau fichier d'écrans d'exemple dans `script/`, `script/load_examples.py`, `tests/test_examples.py` |

## Lot F : les fondations

- [x] T001 Spécification, plan, tâches ; `docs/produit/decisions.md`, `AGENTS.md`, règle B-26
- [x] T002 Format et couleur dans le modèle : grilles, pages adaptatives, validation, page « Maison » de chaque format (`layout.py`)
- [x] T003 `zellige.layout` 1.3 : migration depuis 1.2 et 1.1, rien d'écrit pour ce que 0.1.0 ne connaît pas (`storage.py`)
- [x] T004 Les écritures : un client 0.1.0 ne change ni n'efface rien ; supprimer un écran nettoie chaque page (`edit.py`, `websocket/`)
- [x] T005 Proposition et suggestions à la capacité du format (`proposal.py`, `sizing.py`, `suggestions.py`)
- [x] T006 Types et outils partagés : `formats.ts`, `layout.ts`, `colorOf`, commandes
- [x] T007 Dessin partagé : `draw/geometry.ts`, `zellige-page` par format, grande cellule étirée, pages de fenêtre en adaptatif, page « Maison » du format ; le carré identique

## Lot M : le mur

Histoires 2, 3, 5 et 6 (côté mur). Prêts : `geometryOf(format, room)`, `pageStyle(box)`, la propriété `box` de `zellige-page`, `pagesOf(layout, own, shown, grid)`, `colorOf`. `pagesOf` choisit déjà la page « Maison » du format, et le numéro de page signalé est celui de l'écran.

- [ ] T010 [US2] Mesurer la place et calculer la géométrie du format de l'écran montré ; en portrait, paysage et adaptatif, une seule page à la fois qui remplit tout (`arrangement.ts`, `zellige-wall.ts` : taille de la scène, glissé sur la largeur de la page, points)
- [ ] T011 [US3] Adaptatif : donner à `pagesOf` la grille de la fenêtre ; une rotation ou un redimensionnement redessine sans recharger, en gardant la cellule en vue
- [ ] T012 [US2] Ce qui occupe toute la scène suit sa taille : liste des écrans, attente, connexion perdue, alerte, veille (`styles.ts`, `waiting.ts`, `connection.ts`, `alert.ts`, `sleep.ts`)
- [ ] T013 [US2] Le plein écran d'une cellule part d'elle et y revient sur une page non carrée ; il reste un carré de 480 au milieu (Par défaut) (`sheets/sheet.ts`)
- [ ] T014 [US6] La couleur de l'écran montré : `colorOf(displayed, settings)` dans `paint()`, veille comprise
- [ ] T015 Tests : 390 × 844, 800 × 1280, 1280 × 800, 1024 × 800 (barre latérale) ; les instantanés carrés ne changent pas ; aucun défilement de haut en bas ; rien que Chrome 67 ignore

## Lot E : l'éditeur, formats et couleur

Histoires 1, 4, 5 et 6. Prêts : `FORMATS`, `GRIDS`, `formatOf`, `convertTiles`, `homeTilesOf`, `getProposal(hass, areaId, format)`, `saveHome(hass, rev, home, format)`, `geometryOf`, `pageStyle`, `colorOf`.

- [X] T020 [US1] Choisir le format à la création, depuis une pièce ou vide ; la proposition le reçoit (`create/`, `store/draft.ts`)
- [X] T021 [US1] La grille de l'éditeur suit le format : placement, clavier, glissé, ajout, page pleine, déplacement (`place.ts`, `keys.ts`, `screen/grid.ts`, `screen/add.ts`, `screen/move-panel.ts`)
- [X] T022 [US1] L'aperçu au format de l'écran, à sa couleur (`preview.ts`, `screen/preview.ts`, téléphone compris)
- [X] T023 [US4] Changer le format dans les réglages : `convertTiles` sur chaque page et la page « Maison » propre, nommer ce qui sort, confirmer, écrire en une fois ; ce qui part se retrouve dans « Pas encore placés » (`settings/`)
- [X] T024 [US5] La page « Maison » du format de l'écran : montrer `homeTilesOf`, écrire avec le format, garder « Commune » et « Propre à cet écran » (`screen/home/`, `saving.ts`, `screen/screen-view.ts`)
- [X] T025 [US1] Régénérer au format de l'écran ; la suppression compte aussi les autres pages « Maison » (`settings/regenerate.ts`, `settings/delete.ts`)
- [X] T026 [US6] La couleur dans les réglages d'un écran (« Celle de l'installation » ou la sienne), les vignettes de la liste ; la couleur de l'installation devient « par défaut » dans ses textes (`settings/`, `list/`, `installation/`)
- [X] T027 Textes `editor_format_*` et `editor_color_*` en anglais et en français ; ce qui dit « douze places » suit le format

## Lot A : l'éditeur, écran adaptatif

Histoire 3. Prêts : `ADAPTIVE_PLACES`, `placesOf`, `unplaced` (ce qu'on écrit n'a ni colonne ni rangée), `windowsOf`, `geometryOf`.

- [ ] T030 [US3] La vue d'un écran adaptatif : ses pages en liste ordonnée, qu'on réordonne au doigt, à la souris et au clavier ; ajouter, retirer, changer la taille et le nom, dans la limite de 60 places
- [ ] T031 [US3] L'aperçu à trois largeurs (téléphone, tablette, ordinateur), avec ses pages à balayer
- [ ] T032 [US5] La même vue pour la page « Maison » adaptative (`saveHome(…, 'adaptive')`)
- [ ] T033 [US3] Une suggestion s'ajoute à la fin de sa page (`place` sans colonne ni rangée)

## Lot D : le mode d'emploi

- [ ] T040 [US7] README : les formats, la couleur ; masquer la barre latérale et régler l'application Android, d'après la spécification ; ce que fait un retour en 0.1.0
- [ ] T041 Des écrans d'exemple portrait, paysage et adaptatif pour le Home Assistant de développement

## Lot V : après M, E, A et D

- [ ] T050 (mainteneur) Amendement de la constitution, principe II, dans sa propre pull request ([plan.md](./plan.md#constitution-check))
- [ ] T051 (panneau) Regarder un écran de chaque format sur une vraie tablette, barre latérale masquée et visible ; un écran adaptatif sur un téléphone et un ordinateur
- [ ] T052 (mainteneur) Publier 0.2.0
