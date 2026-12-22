# Tasks: Formats d'écran

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

**Tests** : avant le code, comme le demande la constitution (principe V). Un lot = une pull request, `script/check` vert, budget de poids tenu.

## Ordre et travail en parallèle

```text
F (fondations) ──┬── M  le mur ──────────┐
                 ├── E  l'éditeur ───────┼── V  vérification sur appareil, version 0.2.0
                 └── D  mode d'emploi ───┘
```

M, E et D partent de `main` une fois F fusionné et peuvent avancer en même temps : ils ne touchent aucun fichier en commun. Ce que F pose dans `frontend/shared/` ne se change pas dans M ni dans E ; un manque se signale, pour éviter deux retouches en conflit.

| Lot | Fichiers |
| --- | --- |
| F | `custom_components/zellige/{layout,storage,edit,proposal,sizing,suggestions}.py`, `websocket/{home_save,layout_save,proposal_get}.py`, `tests/`, `frontend/shared/`, `specs/004-screen-formats/`, `specs/003-editor/contracts/names.md`, `AGENTS.md`, `docs/` |
| M | `frontend/wall/` seulement (`src/`, `test/`) |
| E | `frontend/panel/` (`src/`, `test/`), `custom_components/zellige/translations/en.json` et `fr.json` (préfixe `editor_format_`), `specs/003-editor/contracts/names.md` (ses lignes) |
| D | `README.md`, `script/load_examples.py`, un nouveau fichier d'écrans d'exemple dans `script/`, `tests/test_examples.py` |

## Lot F : les fondations

- [ ] T001 Spécification, plan, tâches ; `docs/produit/decisions.md` et `AGENTS.md`
- [ ] T002 Le format dans le modèle : grilles, validation par format, page « Maison » de chaque format (`layout.py`)
- [ ] T003 `zellige.layout` 1.3 : migration depuis 1.2 et 1.1, rien d'écrit pour le carré (`storage.py`)
- [ ] T004 Les écritures : un client sans format ne change ni n'efface rien ; supprimer un écran nettoie chaque page (`edit.py`, `websocket/`)
- [ ] T005 Proposition et suggestions à la capacité du format (`proposal.py`, `sizing.py`, `suggestions.py`)
- [ ] T006 Types et outils partagés : `formats.ts`, `layout.ts`, `websocket/`
- [ ] T007 Dessin partagé : `draw/geometry.ts`, `zellige-page` par format, grande cellule, page « Maison » du format ; le carré identique

## Lot M : le mur

Histoires 2 et 4 (côté mur). `geometryOf(format, room)` et `pageStyle(box)` sont prêts ; `pagesOf` choisit déjà la page « Maison » du format.

- [ ] T010 [US2] Calculer la géométrie selon le format de l'écran montré et la place mesurée ; en portrait et en paysage, une seule page à la fois qui remplit tout (`arrangement.ts`, `zellige-wall.ts` : taille de la scène, glissé entre pages avec la largeur de la page, points)
- [ ] T011 [US2] Ce qui occupe toute la scène suit sa taille : liste des écrans, attente, connexion perdue, alerte, veille (`styles.ts`, `waiting.ts`, `connection.ts`, `alert.ts`, `sleep.ts`)
- [ ] T012 [US2] Le plein écran d'une cellule : il part de la cellule et y revient sur une page non carrée ; il reste un carré de 480 au milieu (Par défaut) (`sheets/sheet.ts`, `zellige-wall.ts`)
- [ ] T013 [US2] Visiter une pièce d'un autre format la dessine dans son format ; une rotation de l'appareil redessine sans recharger
- [ ] T014 [US2] Tests : 800 × 1280, 1280 × 800, 1024 × 800 (barre latérale) ; les instantanés carrés ne changent pas ; rien que Chrome 67 ignore

## Lot E : l'éditeur

Histoires 1, 3 et 4. Partagé prêt : `FORMATS`, `formatOf`, `splitByFit`, `homeTilesOf`, `getProposal(hass, areaId, format)`, `saveHome(hass, rev, home, format)`, `geometryOf` et `pageStyle`.

- [ ] T020 [US1] Choisir le format à la création, depuis une pièce ou vide ; la proposition le reçoit (`create/`, `store/draft.ts`)
- [ ] T021 [US1] La grille de l'éditeur suit le format : placement, clavier, glissé, ajout, page pleine, déplacement (`place.ts`, `keys.ts`, `screen/grid.ts`, `screen/add.ts`, `screen/move-panel.ts`)
- [ ] T022 [US1] L'aperçu au format de l'écran (`preview.ts`, `screen/preview.ts`, téléphone compris)
- [ ] T023 [US3] Changer le format dans les réglages : nommer ce qui ne tient plus (`splitByFit`, pages et page « Maison » propre), confirmer, écrire en une fois ; ce qui part se retrouve dans « Pas encore placés » (`settings/`)
- [ ] T024 [US4] La page « Maison » du format de l'écran : montrer `homeTilesOf`, écrire avec le format, garder « Commune » et « Propre à cet écran » (`screen/home/`, `saving.ts`, `screen/screen-view.ts`)
- [ ] T025 [US1] Régénérer au format de l'écran ; la suppression compte aussi les autres pages « Maison » (`settings/regenerate.ts`, `settings/delete.ts`)
- [ ] T026 Textes `editor_format_*` en anglais et en français ; ce qui dit « douze places » suit le format

## Lot D : le mode d'emploi

- [ ] T030 [US5] README : les formats ; masquer la barre latérale et régler l'application Android, d'après la spécification ; ce que fait un retour en 0.1.0
- [ ] T031 Des écrans d'exemple portrait et paysage pour le Home Assistant de développement

## Lot V : après M, E et D

- [ ] T040 (mainteneur) Amendement de la constitution, principe II, dans sa propre pull request ([plan.md](./plan.md#constitution-check))
- [ ] T041 (panneau) Regarder un écran portrait et un écran paysage sur une vraie tablette, barre latérale masquée et visible
- [ ] T042 (mainteneur) Publier 0.2.0
