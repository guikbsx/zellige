# Tasks: Des écrans pour chaque appareil (0.6.0)

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

Les tests s'écrivent avant le code (constitution V). Une vague = une branche et une pull request fusionnable seule, avec `script/check` vert, le poids relevé et ce qui se voit regardé sur la maison d'essai.

## Vague 0 - Règles communes (US1)

**Essai** : en-tête, plein écran, boutons, jauge à pousser, chiffres, plus aucun « · », ventilateur qui tourne, plus de rond marche/arrêt au chauffage et à la clim.

- [x] T001 [US1] Mesurer et noter dans la pull request le poids du mur et les résultats de `script/check`
- [x] T002 [US1] Tester puis écrire les chiffres avec unité, titre et sous-titre, fermeture et marche/arrêt communs (`frontend/wall/src/sheets/sheet.ts`, `styles.ts` ; FR-002, FR-003)
- [x] T003 [US1] Tester puis écrire les boutons de choix et la jauge à pousser communs (`sheets/push.ts` ; FR-005, FR-006)
- [x] T004 [US1] Tester puis écrire le nouvel en-tête de pièce (`frontend/shared/src/draw/header.ts` ; FR-001)
- [x] T005 [US1] Tester qu'aucun texte ne contient « · » puis corriger `header.ts`, `wall/src/sleep.ts`, `panel/src/` (réglages, recherche, tailles, rangée, liste, accueil) et les traductions (FR-008)
- [x] T006 [US1] Retirer le rond marche/arrêt du chauffage et de la clim ; faire tourner l'icône du ventilateur, sauf « moins de mouvement » (FR-004, FR-013)

## Vague 1 - Listes et pages d'appareil (US3)

**Essai** : une lumière à effets et un appareil à réglages montrent listes, « Réglages » et « Infos ».

- [x] T007 [US3] Tester puis écrire `custom_components/zellige/websocket/device_get.py` (contracts/wall.md), compte sans droits compris
- [x] T008 [US3] Tester puis écrire la liste défilante et les pages balayées avec leurs points (`frontend/wall/src/sheets/` ; FR-009, FR-015, FR-016)
- [x] T009 [US3] Textes dans `custom_components/zellige/translations/en.json` et `fr.json`, commande notée dans `AGENTS.md`, poids relevé

## Vague 2 - Lumières, prises, actions (US2)

**Essai** : toutes les variantes de lumières (segments et groupes compris), prises qui mesurent, scènes, scripts, automatisations, boutons.

- [x] T010 [US2] Tester puis redessiner les cases de lumière, prise, scène, script, automatisation et bouton (`frontend/shared/src/draw/`)
- [x] T011 [US2] Tester puis redessiner le plein écran des lumières : blancs, couleurs, blanc pur, effets, segments, groupes (FR-014)
- [x] T012 [US2] Tester puis écrire le plein écran d'une prise et d'une multiprise, et la confirmation « Redémarrer » (FR-011)
- [x] T013 [US2] Textes dans `custom_components/zellige/translations/en.json` et `fr.json`, essai sur la maison d'essai, poids relevé

## Vague 3 - Chaleur et air (US2)

**Essai** : chauffage, clim, chauffe-eau, ventilateur, humidité : toutes les variantes, cadrans avec leurs marges.

- [x] T014 [US2] Tester puis écrire le cadran de la grande case, marges de 12 px, simple et à deux consignes
- [x] T015 [US2] Tester puis redessiner les cases et pleins écrans chauffage, clim, chauffe-eau (`sheets/climate.ts`)
- [x] T016 [US2] Tester puis redessiner ventilateur, purificateur et humidité (`sheets/fan.ts`)
- [x] T017 [US2] Textes dans `custom_components/zellige/translations/en.json` et `fr.json`, essai, poids relevé

## Vague 4 - Ouvertures et sécurité (US2)

**Essai** : volets, stores, lames, garage, portail, porte, vannes, serrures, alarmes, sirènes ; aucun sens risqué en un appui.

- [x] T018 [US2] Tester puis redessiner volets et accès (`sheets/cover.ts`), jauges à poignée (FR-012)
- [x] T019 [US2] Tester puis redessiner vannes, serrures, sirènes (`sheets/lock.ts`, `push.ts`)
- [x] T020 [US2] Tester puis redessiner l'alarme et son clavier (`sheets/alarm.ts`, `keypad.ts` ; FR-011)
- [x] T021 [US2] Essai avec un compte sans droits, textes dans `custom_components/zellige/translations/en.json` et `fr.json`, poids relevé

## Vague 5 - Médias, caméra, robots (US2)

**Essai** : enceintes (groupe, bibliothèque), télés, amplis, caméras, aspirateurs (pièces), tondeuses.

- [x] T022 [US2] Vérifier dans la documentation l'association pièces et aspirateur (research R2) : elle arrive déjà par `zellige/rooms/subscribe` (`cleaners`), rien à ajouter à `zellige/device/get` pour elle ; la commande rend en plus les lecteurs avec qui grouper (`players`), avec son test
- [x] T023 [US2] Tester puis redessiner enceinte, télé et ampli (`sheets/media.ts`, `remote.ts`)
- [x] T024 [US2] Tester puis redessiner caméra (sans image dans la case), aspirateur, tondeuse (`sheets/image.ts`, `robot.ts`)
- [x] T025 [US2] Textes dans `custom_components/zellige/translations/en.json` et `fr.json`, essai, poids relevé

## Vague 6 - Temps, listes, météo (US2)

**Essai** : minuteurs, nombres, listes de choix, heures, tâches, agendas, météo et ses prévisions.

- [x] T026 [US2] Tester puis redessiner minuteur, nombre, choix et heure (`sheets/time.ts`, `selector.ts`)
- [x] T027 [US2] Tester puis redessiner tâches, agenda et météo (`sheets/list.ts`)
- [x] T028 [US2] Textes dans `custom_components/zellige/translations/en.json` et `fr.json`, essai, poids relevé

## Vague 7 - Capteurs, détecteurs, compteurs, mises à jour (US7)

**Essai** : on les trouve, on les place, rien ne s'ajoute tout seul.

- [ ] T029 [US7] Faire approuver les maquettes des cases de capteur et de détecteur (bloque cette vague seule)
      Au 2026-12-25 : ces cases n'ont pas été dessinées. La vague les a construites d'après les règles communes des autres cases ; le mainteneur les approuve ou les corrige sur la pull request.
- [x] T030 [US7] Tester puis ajouter les quatre domaines à `domains.json` et aux tableaux de `docs/produit/domaines.md`, avec migration si besoin (FR-029)
- [x] T031 [US7] Tester puis adapter `catalog.py`, `proposal.py`, `home.py`, `suggestions.py` : ajoutés à la main seulement (FR-031)
- [x] T032 [US7] Tester puis adapter la recherche et ses filtres (`frontend/panel/src/search/`), essai avec 500 capteurs inventés (FR-030)
- [x] T033 [US7] Tester puis écrire les cases et pleins écrans : mesure, détecteur, compteur, mise à jour avec son droit d'administrateur (FR-032)
- [x] T034 [US7] Textes dans `custom_components/zellige/translations/en.json` et `fr.json`, essai, poids relevé

## Vague 8 - En-tête choisi et barre de capsules (US4, US5)

**Essai** : minuteur, sonnette, fuite ; ordre changé dans l'éditeur ; trois infos choisies.

- [x] T035 [US4] Tester puis écrire la version 1.5 du document : `Screen.bar.order`, `Screen.bar.events_off`, `Screen.bar.shutoff` de data-model.md, avec migration depuis des données 1.4 (`custom_components/zellige/layout.py`, `storage.py`)
- [x] T036 [US4] Tester puis compléter `zellige/rooms/subscribe` : évènements et personnes (FR-019, FR-020)
- [x] T037 [US4] Tester puis écrire la barre défilante, ses capsules, la liste « +N » et la feuille des personnes (`draw/row.ts` ; FR-018, FR-022)
- [x] T038 [US5] Tester puis écrire dans l'éditeur l'ordre, les évènements, la vanne et le choix des infos d'en-tête (FR-021)
- [x] T039 [US4] Textes dans `custom_components/zellige/translations/en.json` et `fr.json`, essai, poids relevé

## Vague 9 - Énergie (US6)

**Essai** : les dix-huit situations dans les trois vues, puis les pages.

- [x] T040 [US6] Vérifier la forme des réponses Énergie et statistiques dans la documentation ; tester les calculs de flux sur les dix-huit situations (FR-025)
- [x] T041 [US6] Tester puis écrire la sorte de case `Tile.what` (`custom_components/zellige/layout.py`, `frontend/panel/src/`) et `Settings.energy_view` de data-model.md (FR-023, FR-024)
- [x] T042 [US6] Tester puis écrire les vues A, B et C, flèches de A vers le milieu de leur arc
- [x] T043 [US6] Tester puis écrire les pages journée, coût, gaz et eau, batterie, appareils, détail (FR-026)
- [x] T044 [US6] Textes dans `custom_components/zellige/translations/en.json` et `fr.json`, essai, poids relevé

## Vague 10 - Finitions de l'éditeur (US1)

**Essai** : l'éditeur montre les nouvelles cases comme le mur, à tous les formats.

- [x] T045 [US1] Vérifier les aperçus de l'éditeur en carré, portrait, paysage, adaptatif, et le mode tableau de bord ; corriger avec leurs tests
- [x] T046 [US1] Parcourir tous les textes de `custom_components/zellige/translations/en.json` et `fr.json`

## Vague 11 - Vérification et publication (toutes)

**Essai** : la version entière sur la maison d'essai, puis sur un vrai panneau.

- [x] T047 Ouvrir un écran 0.5.0 après la mise à jour : mêmes cases, mêmes places (SC-006)
      Vérifié par `tests/test_storage.py` (un fichier 1.4, celui de la 0.5.0, est repris tel quel) ; pas rejoué avec un fichier sorti d'une vraie installation.
- [x] T048 Lancer la veille Home Assistant et la relecture de code de l'ensemble
      Veille lancée le 2026-12-25 : la documentation a renommé HACS en « Marketplace » ; les règles sont à relire avec `veille-home-assistant`.
      Relecture du code depuis 0.5.0 faite le 2026-12-27. Corrigés, avec leurs tests (`frontend/wall/test/release-review.test.ts`) : la page d'un appareil de l'énergie pouvait montrer la prise de l'appareil vu juste avant, ou une prise parmi plusieurs ; la rangée lançait au premier appui un bouton que seul son nom dit redémarrer ; un mur retiré de la page pouvait garder un minuteur.
- [x] T049 Mettre à jour README, `AGENTS.md`, `docs/produit/`
- [ ] T050 Essai sur un vrai panneau par le mainteneur, puis release avec son accord

## Dépendances

- Vague 0, puis vague 1, avant les vagues 2 à 6.
- Vague 7 : attend l'approbation des maquettes de capteurs.
- Vagues 8 et 9 : après la vague 0 ; la 9 après la 8 (même version du document).
- Vague 11 : après toutes les autres.
