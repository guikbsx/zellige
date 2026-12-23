# Tasks: Recherche filtrée, tableaux de bord et navigation animée

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

Les tests s'écrivent avant le code (constitution V). Un lot = une branche et une pull request, avec `script/check` vert, les poids relevés et ce qui se voit regardé dans un Home Assistant de développement. `[P]` : fichiers différents, sans attente.

## Lot 1 - Catalogue et filtrage (US1)

**Essai** : le catalogue dit étages, étiquettes, intégrations et classes ; les fonctions de filtrage passent sur une maison inventée.

- [x] T001 [US1] Relever les tests et les poids de départ avec `script/check` pour la pull request
- [x] T002 [US1] Tester dans `tests/test_catalog.py` et `tests/test_websocket_catalog.py` les nouveaux champs (`data-model.md` `Catalog.floors`, `Catalog.labels`, `Catalog.integrations`, `Area.floor_id`, `Entity.platform`, `Entity.device_class`, `Entity.labels`) et le renvoi quand un étage ou une étiquette change
- [x] T003 [US1] Les écrire dans `custom_components/zellige/catalog.py`, `rooms.py` et `websocket/catalog_subscribe.py` (`contracts/catalog.md`)
- [x] T004 [P] [US1] Mettre à jour `frontend/shared/src/websocket/catalog-subscribe.ts` et les fausses réponses de `frontend/panel/test/`
- [x] T005 [US1] Tester puis écrire `frontend/panel/src/search/filters.ts` avec `frontend/panel/test/filters.test.ts` (`data-model.md` `Filters.rooms`, `Filters.states`, `Filters.places` ; FR-003, FR-004, FR-007 à FR-010, FR-012, FR-013)
- [x] T006 [P] [US1] Ajouter `script/load_examples.py` (`--rich`) des étages, des étiquettes colorées et une entité masquée, avec `tests/test_rich_examples.py`

## Lot 2 - La recherche dans « Ajouter un appareil » (US1, MVP)

**Essai** : scénarios 1 à 6 de l'histoire 1, à l'ordinateur et au téléphone.

- [X] T010 [US1] Tester `frontend/panel/test/search.test.ts` : pastilles, types, panneau, lignes, états vides, clavier et lecteur d'écran (FR-001 à FR-013, FR-017)
- [X] T011 [US1] Écrire `frontend/panel/src/search/search.ts`, `panel.ts` et `rows.ts`
- [X] T012 [P] [US1] Écrire les textes dans `custom_components/zellige/translations/en.json` et `fr.json` (FR-016)
- [X] T013 [US1] Brancher la recherche dans `frontend/panel/src/screen/devices.ts`, `screen-view.ts`, `screen/order/order.ts` et la feuille « Appareils » de `phone/`
- [X] T014 [US1] Garder les filtres de l'écran ouvert dans `frontend/panel/src/zellige-panel.ts`, avec son test (FR-014)
- [X] T015 [US1] Vérifier dans un Home Assistant de développement les noms de classes (`entity_component`) et les couleurs d'étiquettes (research.md, R2)

## Lot 3 - Une seule recherche partout (US1)

**Essai** : scénario 7 ; les fenêtres « Scène ou action » et « Appareils d'autres pièces » n'existent plus.

- [X] T020 [US1] Tester dans `frontend/panel/test/scene-action.test.ts` et `row.test.ts` la recherche limitée, et qu'aucune action à sens risqué n'est proposée (FR-015, SC-003)
- [X] T021 [US1] Retirer `frontend/panel/src/pickers/scene-action.ts` : la recherche de « Ajouter un appareil » liste déjà les scènes et les actions
- [X] T022 [US1] Passer le choix de la rangée (`frontend/panel/src/screen/row.ts`, `row-offers.ts`) sur la recherche ; les actions composées (« Tout éteindre », volets, musique) restent en tête
- [X] T023 [US1] Retirer `frontend/panel/src/pickers/device.ts`, `list.ts`, leurs tests et leurs textes ; mettre à jour `specs/003-editor/contracts/names.md`

## Lot 4 - Sans « Déplacer vers… » (US2)

**Essai** : scénarios de l'histoire 2.

- [X] T030 [US2] Adapter `frontend/panel/test/keys.test.ts`, `order.test.ts` et `phone.test.ts` : le bouton n'existe plus, la touche M, le glissé et l'appui long restent
- [X] T031 [US2] Retirer le bouton de `frontend/panel/src/screen/tile-settings.ts` et le texte `editor_drag_start` des deux traductions s'il ne sert plus (FR-020)

## Lot 5 - La carte et la stratégie (US3)

**Essai** : un tableau créé par « Ajouter un tableau de bord » montre l'écran et s'utilise sans droits d'administrateur.

- [x] T040 [US3] Tester `tests/test_card.py` : adresse ajoutée au chargement avec ses deux empreintes, retirée au déchargement
- [x] T041 [US3] Écrire `custom_components/zellige/card.py` et le brancher dans `__init__.py` (`contracts/dashboards.md` ; B-38)
- [x] T042 [US3] Tester dans `frontend/wall/test/card.test.ts` le mode carte : pas de veille, de rechargement, de présence, de mémoire ni de langue écrite ; écran inconnu (FR-035)
- [x] T043 [US3] Écrire le mode carte dans `frontend/wall/src/` et `sheets/sheet.ts` (research.md, R8 ; FR-034)
- [x] T044 [US3] Créer le paquet `frontend/card/` (carte, stratégie, éditeur du choix, `window.customStrategies`) et ses tests (FR-033 ; B-39, B-40)
- [x] T045 [US3] Ajouter la troisième surface à `frontend/package.json`, `scripts/check-size.mjs` (5 ko), `check-built.mjs`, `compress.mjs`, `script/archive` et `specs/001-foundation/contracts/checks.md`
- [ ] T046 [US3] Regarder dans un Home Assistant de développement : hauteur en vue panneau, rechargement, désactivation, Chrome 67 pour le chargeur (tout vu le 2026-12-23 dans un Chrome récent ; reste l'essai en Chrome 67, faute d'en avoir un)

## Lot 6 - Le bouton dans Zellige (US3)

**Essai** : scénarios 1 et 4 à 7 de l'histoire 3.

- [X] T050 [US3] Tester puis écrire `frontend/shared/src/dashboards.ts` : liste, écrans montrés, création, défaire, suppression, chaque erreur (`data-model.md` `DashboardRef.screens`, `DashboardRef.only` ; FR-032, FR-038)
- [X] T051 [US3] Tester puis écrire la fenêtre et le groupe des réglages dans `frontend/panel/src/dashboards/`, `settings/settings.ts`, `home/home.ts` et l'entrée du menu « … » (`screen/page-menu.ts`) (FR-030, FR-031)
- [X] T052 [US3] La pastille dans `frontend/panel/src/list/list.ts`, avec son test (FR-032)
- [X] T053 [US3] La question à la suppression dans `frontend/panel/src/settings/delete.ts` et `settings.ts`, avec `settings-delete.test.ts` (FR-037)
- [X] T054 [P] [US3] Ouvrir et gérer dans `frontend/shared/src/parent.ts`, avec son repli
- [X] T055 [P] [US3] Textes `en.json`, `fr.json` ; « Non documenté » et arborescence dans `AGENTS.md` ; README (FR-039)

## Lot 7 - Les retours nommés (US4)

**Essai** : scénarios 3 à 5 de l'histoire 4, sans animation.

- [x] T060 [US4] Tester `frontend/panel/test/history.test.ts` : pile, retour depuis chaque vue (`data-model.md` `History` ; FR-042, SC-006)
- [x] T061 [US4] Écrire la pile dans `frontend/panel/src/route.ts`, `zellige-panel.ts` et `views.ts`
- [x] T062 [US4] Le retour nommé dans `screen/`, `settings/`, `installation/`, `panels/`, `home/`, `screen/order/` (`contracts/motion.md`)

## Lot 8 - Les transitions (US4)

**Essai** : scénarios 1, 2, 5 et 6 de l'histoire 4.

- [x] T070 [US4] Essayer d'abord, dans Chrome et Safari, un `view-transition-name` dans une racine d'ombre ; noter le résultat dans research.md, R10, et prendre le repli s'il le faut
- [x] T071 [US4] Tester `frontend/panel/test/motion.test.ts` : immédiat sans la fonction et sous « moins de mouvement » ; aucun autre appel ; rien de flou (FR-044, FR-045, SC-007)
- [x] T072 [US4] Écrire `frontend/panel/src/motion.ts` et ses styles ; `push`, `pop`, `grow`, `shrink` (FR-040, FR-041)
- [x] T073 [US4] Menus, fenêtres, feuilles, « Nouvel écran » et réglage d'une case, à l'ouverture et à la fermeture (FR-043)
- [x] T074 [US4] Vérifier que le mur n'a pas changé (FR-046) et ajouter `motion.ts` à la garde de `accessibility.test.ts`

## Lot 9 - Vérification et version

- [ ] T080 Suivre tout [quickstart.md](./quickstart.md), en clair et en sombre (suivi le 2026-12-23 dans un Chrome récent, mise à jour d'une installation 0.4.0 comprise ; restent Safari, une vieille version d'un navigateur et « moins de mouvement » réglé sur l'appareil, ici seulement simulé)
- [x] T081 [P] Vérifier les poids des trois surfaces (SC-008) et SC-002 avec 300 entités (le 2026-12-23 : mur 78 843 octets, éditeur 138 323, chargeur de la carte 2 286 ; 314 entités, 10 ms au plus par lettre)
- [x] T082 [P] Mettre à jour `README.md`, `docs/produit/decisions.md` et `AGENTS.md` avec ce qui a été fait
- [ ] T083 (panneau) Essai sur un vrai panneau et une tablette
- [ ] T084 (mainteneur) Publier la 0.5.0 (`docs/publier-une-version.md`)

## Dépendances et ordre

- Lot 2 après 1, lot 3 après 2. Lot 4 à tout moment. Lot 6 après 5. Lot 7 après 3 et 6, lot 8 après 7. Lot 9 à la fin.
- Les lots 5 et 6 peuvent avancer à côté des lots 1 à 3 ; seul `screen-view.ts` se croise.
- **MVP** : lots 1 et 2.
- **En parallèle** dans un lot : les tâches `[P]`.
