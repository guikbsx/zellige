# Tasks: Actions, pièces, « Maison », formes et panneaux

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

Les tests s'écrivent avant le code (constitution V). Quatre lots : **Fondations** d'abord, puis **Mur** (`frontend/shared/src/draw/`, `frontend/wall/`) et **Éditeur** (`frontend/panel/`) en parallèle, puis **Vérification**. Dans chaque lot, les tâches sont rangées par histoire.

## Lot Fondations

### Mise en place et règles

- [X] T001 Relever les tests et les poids de départ avec `script/check` (mur, éditeur), à citer dans la pull request — 767 tests Python, 2256 tests d'interface ; scripts : mur 68,1 ko, éditeur 117,8 ko
- [X] T002 [P] Amender le principe II avec `speckit-constitution` dans `.specify/memory/constitution.md` (forme 1×2, boutons du 2×1, sections de « Maison » qui défilent)
- [X] T003 [P] Noter les décisions de la 0.4.0 dans `docs/produit/decisions.md` et `AGENTS.md`

### US1 - Mettre à jour sans rien perdre (P1)

**Essai** : un fichier écrit par la 0.3.0 s'ouvre avec tout ce qu'il avait.

- [X] T004 [US1] Écrire avec le code publié de la 0.3.0 les fichiers de référence `tests/data/layout_1_3.json` et `tests/data/editor_1_1.json`
- [X] T005 [US1] Tester la migration dans `tests/test_upgrade.py` (rien de perdu, copie d'avant, deuxième passage sans effet, noms en français et en anglais, suppression de Zellige ; FR-060, SC-001)
- [X] T006 [US1] Écrire `custom_components/zellige/upgrade.py` et les clés `server_home_*` de `custom_components/zellige/translations/en.json` et `fr.json` (FR-027 ; data-model.md, « Migration 1.3 vers 1.4 »)
- [X] T007 [US1] Passer `custom_components/zellige/storage.py` en 1.4 : copie d'avant, écriture que la 0.3.0 relit (FR-060 ; data-model.md, « Ce qui s'écrit dans le fichier »)
- [X] T008 [US1] Faire suivre `script/load_examples.py`, `tests/test_examples.py`, `tests/test_rich_examples.py` et `tests/test_storage.py`

### US2 - La rangée d'actions (P1)

**Essai** : une rangée enregistrée revient telle quelle ; une action à sens risqué est refusée.

- [X] T009 [US2] Tester dans `tests/test_actions.py` les actions lues et écrites, refusées, et la case `lights_off` convertie
- [X] T010 [US2] Écrire `custom_components/zellige/actions.py` ; ajouter à `layout.py` et `edit.py` data-model.md `Screen.actions`, `Action.kind`, `Action.entity_id`, `Action.name`, `Action.icon`, `Tile.kind` (FR-004, SC-003)
- [X] T011 [P] [US2] Écrire `frontend/shared/src/actions.ts` et `frontend/shared/test/actions.test.ts` (égalité avec `actions.py`)
- [X] T012 [P] [US2] Donner à `frontend/shared/src/draw/rooms.ts` la portée de plusieurs pièces et de toute la maison (FR-002)

### US3 - L'écran « Maison » (P1)

**Essai** : `home/subscribe` donne les pièces et leurs appareils sans aucun réglage.

- [X] T013 [US3] Tester `home/save` et `home/subscribe` dans `tests/test_websocket_home.py`, et les nouvelles listes dans `tests/test_websocket_rooms.py`
- [X] T014 [US3] Changer « Maison » dans `custom_components/zellige/layout.py`, `edit.py` et `websocket/home_save.py` (data-model.md `home.actions`, `home.hidden_areas`, `home.tiles`, `Screen.id` réservé)
- [X] T015 [P] [US3] Ajouter `covers`, `players` et `locks` à `custom_components/zellige/rooms.py`
- [X] T016 [US3] Écrire `custom_components/zellige/home.py` et `websocket/home_subscribe.py` (contracts/websocket.md ; SC-002)
- [X] T017 [P] [US3] Écrire `frontend/shared/src/home.ts`, `websocket/home-subscribe.ts`, `websocket/home-save.ts` et leurs tests

### US5 - Aucune, une ou plusieurs pièces (P2)

**Essai** : une proposition de deux pièces fait une page par pièce.

- [X] T018 [US5] Tester plusieurs pièces dans `tests/test_proposal.py`, `tests/test_websocket_proposal.py`, `tests/test_suggestions.py` et `tests/test_websocket_edit.py`
- [X] T019 [US5] Passer aux pièces multiples `layout.py`, `proposal.py`, `websocket/proposal_get.py` et `suggestions.py` (FR-010 ; data-model.md `Screen.area_ids`)
- [X] T020 [US5] Mettre à jour `frontend/shared/src/layout.ts` et `websocket/proposal-get.ts`, et adapter `frontend/wall/src/` et `frontend/panel/src/` à `roomsOf`

### US6 - Les formes (P2)

**Essai** : une case haute s'enregistre là où le domaine le permet.

- [X] T021 [US6] Ajouter `tall` à `custom_components/zellige/domains.json`, `layout.py` et `suggestions.py`, avec leurs tests (data-model.md `Tile.size`)
- [X] T022 [P] [US6] Écrire `frontend/shared/src/shapes.ts`, ajouter `tall` à `frontend/shared/src/formats.ts`, et leurs tests

### US8 - Supprimer ou dissocier un panneau (P2)

**Essai** : un panneau supprimé ne revient pas, et son mur l'apprend.

- [X] T023 [US8] Tester dans `tests/test_websocket_panels.py` et `tests/test_memory.py` : supprimer, dissocier, rebrancher, suivre, signal, fichier 1.1
- [X] T024 [US8] Passer `custom_components/zellige/memory.py` en 1.2, écrire `websocket/panels_delete.py`, `panels_dissociate.py`, `panels_restore.py`, `panels_follow.py`, changer `panels_forget.py` et `panels_ping.py` (data-model.md `Panel.deleted`, `Panel.dissociated`)
- [X] T025 [P] [US8] Écrire `frontend/shared/src/websocket/panels-delete.ts`, `panels-dissociate.ts`, `panels-restore.ts`, `panels-follow.ts` et leurs tests

### Clôture du lot

- [X] T026 Essayer le retour à la 0.3.0 avec son code sur des fichiers écrits par la 0.4.0, et corriger `plan.md` s'il diffère
- [X] T027 Passer `script/check` en entier, relever les poids (SC-005), mettre à jour `custom_components/zellige/diagnostics.py` — 824 tests Python (couverture 99 %), 2288 tests d'interface ; scripts : mur 68,3 ko, éditeur 118,1 ko ; hassfest passé sur GitHub ; le diagnostic suit les versions sans changement

## Lot Mur

### US2 - La rangée d'actions

- [X] T030 [US2] Dessiner la rangée de capsules sous le titre, « Tout éteindre » / « Tout allumer », trois sur un carré (`frontend/shared/src/draw/`, FR-001, FR-002, FR-005)
- [X] T031 [US2] Lancer chaque action avec son attente et son échec, et ne jamais lancer ce que `allowedEntity` refuse (`frontend/shared/src/draw/`, `frontend/wall/src/`, FR-003, FR-004, SC-003)
- [X] T032 [US2] Retirer la case `lights_off` du dessin (`frontend/shared/src/draw/templates/`)

### US3 - L'écran « Maison »

- [X] T033 [US3] Suivre `home/subscribe` ; en-tête (qui est là, météo, heure) et rangée de « Maison » (`frontend/wall/src/`, FR-021)
- [X] T034 [US3] Résumé par pièce du panneau carré, feuilleté sur le côté (`frontend/wall/src/`, FR-022)
- [X] T035 [US3] Sections qui défilent pour les autres formats, sans jauge ni forme haute (`frontend/wall/src/`, FR-023, SC-006)
- [X] T036 [US3] Retirer l'ancienne page « Maison » (`frontend/shared/src/draw/pages.ts`, FR-020) — le mur ne la dessine plus ; `pagesOf` et `homePageOf` restent pour l'aperçu de l'éditeur jusqu'à T052
- [X] T037 [US3] Laisser un panneau prendre « Maison » comme écran (`frontend/wall/src/`, `HOME_SCREEN_ID`)

### US4 - Aller et revenir

- [X] T038 [US4] Bouton « maison », ouverture d'une pièce (son écran ou composée), retour (`frontend/wall/src/`, FR-024, FR-026)
- [X] T039 [US4] Glissement de navigation, coupé sous `prefers-reduced-motion`, et retour automatique au délai de veille (`frontend/wall/src/`, FR-025, FR-026)

### US5 - Plusieurs pièces

- [X] T040 [US5] Noms d'appareils entiers et en-tête au nom de l'écran sur un écran de plusieurs pièces (`frontend/shared/src/draw/page.ts`, FR-011)

### US6 - Les formes

- [X] T041 [US6] Dessiner la forme haute, jauge fine à poignée sur le côté droit (`frontend/shared/src/draw/tile.ts`, FR-030, FR-031)
- [X] T042 [US6] Boutons de la forme large : volet, thermostat, musique, lumière (`frontend/shared/src/draw/`, FR-032)

### US8 - Panneaux

- [X] T043 [US8] Suivre `panels/follow` : « Panneau supprimé » avec « Le rebrancher », et retour à la liste quand il est dissocié (`frontend/wall/src/`, FR-050, FR-051, SC-004)

## Lot Éditeur

### US2 - La rangée d'actions

- [X] T050 [US2] Toucher la rangée dans l'aperçu : actions choisies (ordre, retirer) et proposées (`frontend/panel/src/screen/`, FR-003, FR-041)

### US3 - L'écran « Maison »

- [X] T051 [US3] « Maison » dans la liste : masquer une pièce, ajouter une action, dupliquer (`frontend/panel/src/`, FR-020)
- [X] T052 [US3] Retirer l'onglet et la page « Maison » (`frontend/panel/src/screen/home/`)

### US5 - Aucune, une ou plusieurs pièces

- [X] T053 [US5] « Quelles pièces ? » à choix multiple, nom proposé, format (`frontend/panel/src/create/`, FR-010, FR-012, FR-042)
- [X] T054 [US5] Pièces d'un écran dans ses réglages et ses listes d'appareils (`frontend/panel/src/settings/`, `screen/devices.ts`, FR-011, FR-013)

### US6 - Les formes

- [X] T055 [US6] Proposer les quatre formes utiles à l'appareil, et les placer (`frontend/panel/src/place.ts`, `screen/tile-settings.ts`, FR-033)

### US7 - Les poignées

- [X] T056 [US7] Quatre poignées sur la case choisie : accroche, place prise, appui simple, clavier (`frontend/panel/src/screen/`, FR-040)

### US8 - Panneaux

- [X] T057 [US8] « Supprimer » avec confirmation et « Dissocier le panneau » (`frontend/panel/src/panels/`, `settings/`, FR-050, FR-051)

Lot vérifié seul, sans le dessin du lot Mur : `script/check` (hassfest sur GitHub), et chaque écran regardé dans un Home Assistant temporaire. La rangée et la forme haute dans les aperçus, les poignées sur la grille descendue et « Voir sur le panneau » de « Maison » ont été revus après la fusion (T060).

## Lot Vérification

- [X] T060 Regarder les scénarios de [quickstart.md](./quickstart.md) dans un Home Assistant de développement, en clair et en sombre — à partir de fichiers écrits par le code de la 0.3.0 publiée
- [X] T061 [P] Retirer les champs anciens (`area_id`, `Screen.home`, `SharedHome.tiles`, `formats`, `lights_off`, `panels-forget.ts`) de `frontend/shared/src/` — le serveur les lit toujours et garde `panels/forget` pour un éditeur 0.3.0 resté ouvert
- [X] T062 [P] Vérifier les poids (mur 100 ko, éditeur 160 ko) avec `script/check frontend` (SC-005) — scripts compressés : mur 78,1 ko, éditeur 126,5 ko ; 824 tests Python (couverture 99 %), 2311 tests d'interface
- [ ] T063 (panneau) Essai sur un vrai panneau et une tablette
- [ ] T064 (mainteneur) Publier la 0.4.0

## Dépendances et ordre

- Fondations : T001 à T003, puis US1, US2, US3, US5, US6, US8, puis T026 et T027. `layout.py` est touché par US1, US2, US3, US5 et US6 : ces tâches se suivent.
- Mur et Éditeur dépendent des Fondations, pas l'un de l'autre.
- Vérification dépend des deux.

**En parallèle** : les tâches `[P]` d'une même histoire (serveur d'un côté, fichiers communs de l'autre) ; puis les lots Mur et Éditeur entiers.

**Stratégie** : US1 à US3 d'abord (rien ne se perd, la rangée, « Maison »), puis US5, US6 et US8 ; US4 et US7 n'ont que de l'interface. Tout sort ensemble dans la 0.4.0 : aucun lot ne se publie seul.

## Phase 5: Convergence

- [X] T065 Proposer « haut » et « grand » à un lecteur éteint, et à un thermostat qui ne dit pas sa consigne quand il est éteint : `usefulSizes` les retire, parce que Home Assistant ne donne alors ni volume ni consigne (`frontend/shared/src/shapes.ts`, avec son test) per FR-033, US6/AC1, US7/AC1 (partial)
- [X] T066 Dupliquer « Maison » avec plus de cinq pièces sans écarter d'appareil tant qu'il reste des places : les dernières pièces partagent les places libres de toutes les pages, comme la proposition du serveur, et non la seule cinquième page (`pagesFor`, `frontend/shared/src/home.ts`, avec son test) per FR-020, Edge Cases « Plus de cinq pièces » (partial)
- [X] T067 Montrer au moins trois capsules sur une page adaptative étroite : sous 366 px de large, dont un téléphone de 360 px, il n'y en a que deux (`capsulesThatFit`, `frontend/shared/src/draw/row.ts`, avec son test) per spec.md « Choix ajoutés en codant le mur », Capsules hors carré (contradicts)
- [X] T068 Mettre « Dissocier le panneau » à côté de « Brancher un panneau » sur la page « Maison » de l'éditeur, comme dans les réglages d'un écran (`frontend/panel/src/home/home.ts`) per FR-051 (partial)
- [X] T069 Montrer dans « Maison » et les pièces composées toutes les lumières d'un appareil qui en pilote plusieurs, pas seulement son entité principale ; les entités de diagnostic, de réglage et masquées restent dehors (`custom_components/zellige/home.py`, avec son test) per FR-002, FR-021
