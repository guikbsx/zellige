# Tasks: Affichage mural

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests** : demandés par la constitution (principe V). Dans chaque phase, les tests s'écrivent avant le code et échouent d'abord. Le backend se teste par les interfaces de Home Assistant (commandes WebSocket, flux, états), jamais en appelant ses fonctions internes.

**Format** : `[ID] [P?] [Histoire?] Description, avec le chemin du fichier`

- **[P]** : peut se faire en parallèle des tâches [P] voisines (fichiers différents, rien à attendre).
- **[US1]** à **[US9]** : l'histoire de la spécification que la tâche sert.
- **(mainteneur)** : un accord ou un geste qu'un agent ne fait pas à sa place.

Avant d'écrire une ligne qui touche une API de Home Assistant, ouvrir la règle citée dans [docs/home-assistant/](../../docs/home-assistant/) et vérifier l'API dans le code installé. Pour la forme d'un carreau, partir de sa ligne dans [domaines.md](../../docs/produit/domaines.md).

---

## Phase 1: Setup

**Purpose** : le second paquet de l'interface et ses contrôles.

- [X] T001 Créer le paquet `frontend/wall` avec un élément encore vide (`package.json`, `vite.config.ts` : un seul fichier `wall/zellige-wall.js`, cible `chrome67`, `globalThis` remplacé) et l'ajouter à `frontend/package.json` (espaces de travail, script `build`), `frontend/tsconfig.json` et `frontend/eslint.config.js` (B-09, B-34)
- [X] T002 [P] Faire entrer les icônes au trait et leur correspondance dans `frontend/shared/icons/` (297 SVG et `mapping.json`), sans chemin ni donnée personnelle
- [X] T003 [P] Appliquer le budget de poids par surface dans `frontend/scripts/check-size.mjs` : `panel/` et `wall/` séparément, 200 ko au total et 100 ko de code, copies `.gz` et fichiers non compressés compris (research.md, R15 ; FR-038)
- [X] T004 [P] Refuser les API que Chrome 67 n'a pas : règles ESLint dans `frontend/eslint.config.js`, et `frontend/wall/test/setup.ts` qui les retire avant chaque test (research.md, R12 ; FR-039)

---

## Phase 2: Foundational

**Purpose** : les écrans enregistrés, envoyés au mur, et un mur vide qui les reçoit.

**⚠️ CRITICAL** : aucune histoire ne commence avant la fin de cette phase.

### Backend

- [X] T005 [P] Tester la table des domaines dans `tests/test_domains.py` : 33 domaines, 14 gabarits, et pour chacun les tailles des tableaux de `docs/produit/domaines.md`
- [X] T006 [P] Écrire `custom_components/zellige/domains.json` et `custom_components/zellige/domains.py` (lecture hors de la boucle, A-31) (research.md, R7)
- [X] T007 Tester l'écriture et la lecture des écrans dans `tests/test_websocket_layout.py` : abonnement d'un compte sans droits, envoi à chaque changement, écriture réservée aux administrateurs, chaque règle de `data-model.md` refusée avec `invalid_layout`, `not_loaded` après déchargement ([contracts/websocket.md](./contracts/websocket.md) ; FR-029)
- [X] T008 [P] Tester le stockage dans `tests/test_storage.py` : survit au rechargement, efface à la suppression, carreau abîmé écarté et noté, document abîmé en erreur traduite (A-14, A-15 ; FR-028)
- [X] T009 Écrire `custom_components/zellige/layout.py` : le schéma Probatio et ses valeurs par défaut pour `data-model.md`, « Écran.id », « Écran.name », « Écran.area_id », « Écran.mode », « Écran.sleep_after », « Écran.header », « Écran.pages », « Page « Maison ».tiles », « Page « Maison ».weather », « Réglages communs.color », « Réglages communs.icons » (A-20, A-39)
- [X] T010 Ajouter à `custom_components/zellige/layout.py` les règles d'un carreau : `data-model.md`, « Carreau.col », « Carreau.row », « Carreau.size », « Carreau.kind », « Carreau.entity_id », « Carreau.screen_id », « Carreau.name », « Carreau.icon », et les vérifications croisées (grille, recouvrement, tailles du domaine)
- [X] T011 Écrire `custom_components/zellige/storage.py` : `Store` `zellige.layout` version 1.1, chargé une fois sous une `HassKey`, abonnés prévenus à chaque écriture (A-17 à A-20)
- [X] T012 Écrire `custom_components/zellige/websocket/__init__.py`, `websocket/layout_subscribe.py` et `websocket/layout_save.py`, les déclarer dans `async_setup`, et effacer le stockage dans `async_remove_entry` de `custom_components/zellige/__init__.py` (A-14, A-21 à A-24)
- [X] T013 [P] Tester les pièces dans `tests/test_websocket_rooms.py` : noms, lumières à éteindre, ouvertures, sécurité, alarmes, personnes, météos ; pièce héritée de l'appareil ; mise à jour quand un registre ou une entité change (FR-015, FR-018)
- [X] T014 Écrire `custom_components/zellige/rooms.py` et `custom_components/zellige/websocket/rooms_subscribe.py` : le bloc « Les pièces » de `data-model.md` (A-34 ; research.md, R4)
- [X] T015 Tester le second panneau dans `tests/test_panel.py` et `tests/test_init.py` : les paramètres de [contracts/wall.md](./contracts/wall.md), aucun titre de barre latérale, ouvert à tous, retiré au déchargement, rechargé quand le script du mur change ; compléter la fausse interface de `tests/conftest.py`
- [X] T016 Enregistrer le mur dans `custom_components/zellige/panel.py`, `const.py`, `static_files.py` (empreintes et surveillance des deux scripts) et `__init__.py` (`runtime_data`) (A-12, A-28, A-29, B-06 ; FR-025)
- [X] T017 [P] Ajouter aux diagnostics de `custom_components/zellige/diagnostics.py` le nombre d'écrans, la version du stockage et l'empreinte du mur, sans noms ni entités, avec `tests/test_diagnostics.py` (A-37)

### Mur

- [X] T018 [P] Étendre `frontend/shared/src/hass.ts` aux champs de [contracts/wall.md](./contracts/wall.md), et décrire le document dans `frontend/shared/src/layout.ts`
- [X] T019 [P] Écrire les jumeaux des commandes dans `frontend/shared/src/websocket/layout-subscribe.ts`, `layout-save.ts` et `rooms-subscribe.ts` (B-16, B-17)
- [X] T020 Tester puis écrire les abonnements dans `frontend/shared/src/subscription.ts` : désabonnement au départ de la page, reprise après une coupure, nouvel essai sur `not_loaded` et `unknown_command` (B-18, B-19 ; research.md, R5)
- [X] T021 [P] Écrire le thème Citron dans `frontend/shared/src/theme/citron.ts` : jetons clairs et sombres tirés des maquettes, couleur par jetons, mode `light`, `dark` ou `auto` d'après `sun.sun` (FR-032)
- [X] T022 [P] Tester puis écrire `frontend/shared/src/icons.ts` : icône d'un domaine et d'une classe d'appareil d'après `frontend/shared/icons/mapping.json`, jamais de trou (research.md, R9)
- [X] T023 [P] Donner la table des domaines au mur dans `frontend/shared/src/domains.ts`, en important `custom_components/zellige/domains.json` (research.md, R7)
- [X] T024 Tester puis écrire les gestes dans `frontend/wall/src/gestures.ts` : appui, appui long, glissé vertical ou horizontal, doigt qui bouge, clavier (FR-006, FR-010 ; research.md, R13)
- [X] T025 [P] Écrire les ressorts dans `frontend/wall/src/motion.ts`, immobiles sous `prefers-reduced-motion` (FR-035 ; B-35)
- [X] T026 Tester puis écrire l'élément dans `frontend/wall/src/zellige-wall.ts` et `frontend/wall/test/zellige-wall.test.ts` : `hass` absent puis reçu, écrans et pièces abonnés, page 480 × 480 mise à l'échelle, grille 4 × 3, élément défini une seule fois, textes par `frontend/shared/src/strings.ts` avec les clés `wall_` de `custom_components/zellige/translations/` (FR-001, FR-002 ; B-11, B-14, B-30)

**Checkpoint** : `script/develop` sert `/zellige_wall`, et un écran enregistré par la commande arrive à l'élément.

---

## Phase 3: User Story 1 - Voir un écran et agir d'un appui (Priority: P1) 🎯 MVP

**Goal** : voir l'écran d'une pièce, commander lumières et prises, doser une lumière, suivre ce qui change ailleurs.

**Independent Test** : [quickstart.md](./quickstart.md), lignes « 1 », avec un compte sans droits d'administrateur.

### Tests

- [X] T027 [P] [US1] Tester les gabarits lumière, prise et chauffage dans `frontend/wall/test/templates.test.ts` : nom, mot d'état, chiffre, jauge, appui, rond (FR-005, FR-007, FR-014)
- [X] T028 [P] [US1] Tester le carreau dans `frontend/wall/test/tile.test.ts` : trois tailles, ne se redessine que si son entité change, doigt déplacé sans effet, jauge envoyée au relâcher seulement (FR-004, FR-008, FR-010 ; B-13)
- [X] T029 [P] [US1] Tester les commandes dans `frontend/wall/test/commands.test.ts` : état demandé affiché tout de suite, deux appuis rapprochés (la dernière volonté l'emporte), retour après 5 s
- [X] T030 [P] [US1] Tester l'en-tête dans `frontend/wall/test/header.test.ts` : nom, « n lumières allumées » ou « Tout est éteint », heure (FR-016)
- [X] T031 [P] [US1] Tester dans `frontend/wall/test/safety.test.ts` qu'aucun appui, pour aucun domaine ni aucun état, n'appelle une action risquée (SC-005 ; FR-011)

### Implementation

- [X] T032 [US1] Écrire `frontend/wall/src/commands.ts` : `hass.callService` sans message de Home Assistant, attente par entité, retour après 5 s (B-15 ; research.md, R6)
- [X] T033 [US1] Écrire `frontend/wall/src/templates/types.ts`, `light.ts`, `switch.ts`, `climate.ts` et `fallback.ts` (les domaines pas encore faits montrent leur nom et leur état, et n'agissent pas ; tant que les sous-écrans n'existent pas, un geste qui doit en ouvrir un ne fait rien)
- [X] T034 [US1] Écrire `frontend/wall/src/tile.ts` et `frontend/wall/src/styles.ts` : petit, moyen, grand, rond d'icône d'au moins 44 px, jauge à poignée toujours visible, chiffre à la même distance du bas que le rond l'est du haut, nom coupé proprement, nom et état lisibles par un lecteur d'écran (FR-002, FR-003, FR-008, FR-009, FR-040)
- [X] T035 [US1] Écrire `frontend/wall/src/header.ts` : nom de l'écran, phrase d'état, horloge (R17 ; B-31, B-32)
- [X] T036 [US1] Assembler dans `frontend/wall/src/zellige-wall.ts` : le premier écran (ou celui que le panneau retient), sa première page, les places libres vides (FR-001)
- [X] T037 [US1] Écrire les écrans d'exemple `script/example_screens.json` et `script/examples` (qui lance `script/load_examples.py` : comptes d'essai, Zellige ajouté, pièces, `zellige/layout/save`), mots de passe dans `config/` hors git, avec `tests/test_examples.py` qui vérifie que les exemples sont acceptés (FR-030 ; research.md, R16)
- [ ] T038 [US1] Essayer dans `script/develop` avec le compte sans droits, à 480 × 480, selon [quickstart.md](./quickstart.md), et montrer le résultat à la personne avant de continuer, et regarder si elle allume et dose une lumière sans explication (SC-001 à SC-003, SC-006)

**Checkpoint** : le mur sert à quelque chose.

---

## Phase 4: User Story 2 - Appui long, le plein écran (Priority: P1)

**Goal** : le carreau s'agrandit jusqu'aux bords et montre tout ce que l'appareil sait faire.

**Independent Test** : [quickstart.md](./quickstart.md), ligne « 2 », puis « moins de mouvement ».

- [X] T039 [P] [US2] Tester l'ouverture et la fermeture dans `frontend/wall/test/sheet.test.ts` : appui long, repli sur l'appui sans sous-écran, Fermer, fermeture quand le carreau disparaît, rien d'animé sous « moins de mouvement » (FR-006, FR-035)
- [X] T040 [P] [US2] Tester les sous-écrans lumière et chauffage dans `frontend/wall/test/sheets.test.ts` : seules les fonctions déclarées (FR-013)
- [X] T041 [US2] Écrire `frontend/wall/src/sheets/sheet.ts` : agrandissement depuis le carreau et retour, nom, pièce, état, Fermer (FR-006)
- [X] T042 [P] [US2] Écrire `frontend/wall/src/sheets/light.ts` : intensité, blanc, couleur, selon les modes déclarés, sans curseur horizontal (FR-009)
- [X] T043 [P] [US2] Écrire `frontend/wall/src/sheets/climate.ts` : consigne, modes et préréglages déclarés

**Checkpoint** : chaque carreau des histoires 1 et 2 a son contrôle complet.

---

## Phase 5: User Story 3 - Le sens risqué demande un geste voulu (Priority: P1)

**Goal** : déverrouiller, ouvrir un accès, sonner ou redémarrer demande de pousser une jauge jusqu'en haut.

**Independent Test** : [quickstart.md](./quickstart.md), ligne « 3 ».

- [X] T044 [P] [US3] Tester la jauge de confirmation dans `frontend/wall/test/confirm.test.ts` : relâchée avant le haut, rien ; poussée jusqu'en haut, l'action
- [X] T045 [P] [US3] Tester serrure, sirène, ouvertures, bouton et alarme dans `frontend/wall/test/risky.test.ts`, et compléter `frontend/wall/test/safety.test.ts` avec chaque geste (appui, appui long, rond, frôlement, glissé interrompu) (FR-011, FR-012 ; SC-005)
- [X] T046 [US3] Écrire la jauge à pousser, `frontend/wall/src/sheets/push.ts` (élément `zellige-push`) ; le pavé du code est à côté, `frontend/wall/src/sheets/keypad.ts` (élément `zellige-keypad`)
- [X] T047 [P] [US3] Écrire `frontend/wall/src/templates/lock.ts` (serrure, sirène) et ses sous-écrans
- [X] T048 [P] [US3] Écrire `frontend/wall/src/templates/cover.ts` et `frontend/wall/src/sheets/cover.ts` (volet, garage, portail, vanne), dont le grand carreau fermé poussé jusqu'en haut ; les classes `garage`, `gate` et `door` suivent le sens risqué, les autres sont des volets ; le noter dans `docs/produit/domaines.md`
- [X] T049 [P] [US3] Écrire `frontend/wall/src/templates/action.ts` (scène, action, boutons ; un bouton de classe `restart` demande confirmation)
- [X] T050 [US3] Écrire `frontend/wall/src/templates/alarm.ts` et `frontend/wall/src/sheets/alarm.ts` : modes, pavé numérique, code jamais gardé ni journalisé (FR-012 ; research.md, R18)

**Checkpoint** : aucune porte ne s'ouvre d'un doigt qui frôle.

---

## Phase 6: User Story 4 - Savoir quand ça ne va pas (Priority: P2)

**Goal** : le mur ne ment pas sur l'état réel et se rétablit seul.

**Independent Test** : [quickstart.md](./quickstart.md), ligne « 4 ».

- [X] T051 [P] [US4] Tester dans `frontend/wall/test/failures.test.ts` : injoignable grisé, « Envoi… », « Sans réponse », « Échec », entité disparue, connexion perdue sans commande gardée, reprise (FR-021 à FR-024)
- [X] T052 [US4] Compléter `frontend/wall/src/commands.ts` et `frontend/wall/src/tile.ts` : les mots d'attente et d'échec, l'appareil introuvable, aucun envoi hors connexion
- [X] T053 [US4] Écrire `frontend/wall/src/connection.ts` : dernier état grisé, « Connexion perdue », son heure, Réessayer, retour seul (SC-007 ; research.md, R5). Le code est fait ; l'essai dans `script/develop` (le panneau reste sur `/zellige_wall` pendant un redémarrage de Home Assistant et un rechargement de Zellige) se fait avec T082

---

## Phase 7: User Story 5 - Mettre un panneau en service (Priority: P2)

**Goal** : un panneau apprend son écran sur place et le garde.

**Independent Test** : [quickstart.md](./quickstart.md), ligne « 5 », sur deux navigateurs.

- [X] T054 [P] [US5] Tester dans `frontend/wall/test/choice.test.ts` : écran d'attente, liste, choix retenu, aucun écran, écran supprimé, appui long sur le nom, stockage local indisponible
- [X] T055 [US5] Écrire `frontend/wall/src/memory.ts` (`localStorage`, clé `zellige.wall.screen`) et `frontend/wall/src/waiting.ts`, puis les brancher dans `zellige-wall.ts` et `header.ts` (FR-026, FR-027)

---

## Phase 8: User Story 6 - Pages et pièces (Priority: P2)

**Goal** : feuilleter, ouvrir « Maison », passer à une autre pièce et revenir.

**Independent Test** : [quickstart.md](./quickstart.md), ligne « 6 ».

- [X] T056 [P] [US6] Tester dans `frontend/wall/test/pages.test.ts` : glissé et points, glissé vertical qui ne change pas de page, page « Maison » sans la pièce du panneau, carreaux de pièce, retour, « Tout éteindre » (FR-015, FR-019, FR-020)
- [X] T057 [US6] Écrire `frontend/wall/src/pager.ts` et l'entrée de la page « Maison »
- [X] T058 [P] [US6] Écrire `frontend/wall/src/templates/room.ts` (carreau de pièce) et `frontend/wall/src/templates/lights-off.ts`
- [X] T059 [US6] Compléter `frontend/wall/src/header.ts` pour « Maison » : personnes présentes, météo dehors, ouvertures ; compléter les écrans d'exemple `script/example_screens.json`

---

## Phase 9: User Story 7 - Lire la pièce et être alerté (Priority: P2)

**Goal** : les mesures et les ouvertures dans l'en-tête, l'alerte sur tous les panneaux.

**Independent Test** : [quickstart.md](./quickstart.md), ligne « 7 ».

- [X] T060 [P] [US7] Tester dans `frontend/wall/test/alerts.test.ts` : mesures mises en forme, pastille « n ouvertes », alerte sur tout écran, « J'ai vu », second capteur, alarme déclenchée, geste en cours annulé, nom long (FR-016 à FR-018)
- [X] T061 [US7] Compléter `frontend/wall/src/header.ts` : mesures, pastilles, nom qui rétrécit puis mesures sans rond
- [X] T062 [US7] Écrire `frontend/wall/src/alert.ts` : plein écran devant tout, identique en clair et en sombre (FR-017)

---

## Phase 10: User Story 8 - Tous les appareils (Priority: P3)

**Goal** : les 33 domaines à toutes leurs tailles, avec leurs sous-écrans.

**Independent Test** : [quickstart.md](./quickstart.md), ligne « 8 » ; comparer chaque carreau à sa ligne.

- [X] T063 [P] [US8] Tester dans `frontend/wall/test/domains.test.ts` que chacun des 33 domaines a un gabarit qui répond à chacune de ses tailles (SC-004)
- [X] T064 [P] [US8] Écrire les bascules et les mediums : `frontend/wall/src/templates/switch.ts` (interrupteur virtuel, automatisation, télécommande), `media.ts` et `sheets/media.ts`
- [X] T065 [P] [US8] Ajouter ventilateur, humidificateur et chauffe-eau dans `frontend/wall/src/templates/light.ts`, `climate.ts` et leurs sous-écrans
- [X] T066 [P] [US8] Écrire `frontend/wall/src/templates/selector.ts`, `value.ts`, `time.ts` et leurs sous-écrans (six options par écran, double jauge heures et minutes)
- [X] T067 [P] [US8] Écrire `frontend/wall/src/templates/robot.ts` et son sous-écran, « Cette pièce » compris : d'abord compléter `custom_components/zellige/rooms.py` et `tests/test_websocket_rooms.py` (research.md, R18)
- [X] T068 [P] [US8] Écrire `frontend/wall/src/templates/image.ts` et son sous-écran : image fixe rafraîchie, aucune vignette (research.md, R18)
- [X] T069 [P] [US8] Écrire `frontend/wall/src/templates/list.ts` et ses sous-écrans : liste à cocher, agenda du jour, prévisions (research.md, R18)
- [X] T070 [US8] Étendre `script/example_screens.json` et `script/load_examples.py` aux 33 domaines (entités de démonstration et aides créées), et vérifier la couverture dans `tests/test_examples.py` (FR-030)

---

## Phase 11: User Story 9 - La veille et l'apparence (Priority: P3)

**Goal** : veille, couleur, styles d'icônes, grands écrans, police.

**Independent Test** : [quickstart.md](./quickstart.md), ligne « 9 », sur 480 × 480, 720 × 720, 1280 × 800 et 480 × 854.

- [X] T071 [P] [US9] Tester dans `frontend/wall/test/sleep.test.ts` : délai, jamais, réveil sans action, retour à la première page de l'écran du panneau, rechargement d'une ancienne version (FR-031)
- [X] T072 [US9] Écrire `frontend/wall/src/sleep.ts` et `frontend/wall/src/parent.ts`, seul module qui touche à la fenêtre qui l'entoure (B-24 ; FR-031)
- [X] T073 [P] [US9] Tester puis écrire `frontend/shared/src/theme/accent.ts` : texte noir ou blanc, contraste d'au moins 4,5 pour 1, rayures et halos dérivés (FR-033)
- [X] T074 [P] [US9] Tester les icônes de Home Assistant dans `tests/test_websocket_icons.py` (dont le paquet installé), puis écrire `custom_components/zellige/mdi.py`, `websocket/icons_get.py` et `frontend/shared/src/websocket/icons-get.ts` (research.md, R10 ; FR-034, FR-038)
- [X] T075 [US9] Brancher les deux styles d'icônes dans `frontend/shared/src/icons.ts` et le mur, avec repli sur Zellige
- [X] T076 [US9] Disposer deux pages sur un paysage ou un portrait assez grand, centrer une page seule, dans `frontend/wall/src/zellige-wall.ts`
- [X] T077 [US9] (mainteneur, accepté le 2026-12-21) Accepter le téléchargement de la police Onest (WOFF2 latin et latin étendu, et `OFL.txt`) depuis Google Fonts
- [X] T078 [US9] Livrer la police dans `frontend/wall/` avec sa licence, chargée par le mur, comptée dans le budget (FR-037 ; research.md, R11)

---

## Phase 12: Polish

- [ ] T079 [P] Vérifier que les deux langues ont les mêmes clés et qu'aucune n'est brute à l'écran (`tests/test_repository.py`, `frontend/shared/`) (FR-036 ; SC-009)
- [ ] T080 [P] Mesurer le poids, l'absence de requête vers Internet et le temps d'ouverture ; noter les chiffres dans `specs/002-wall-display/quickstart.md` (SC-001, SC-008)
- [ ] T081 [P] Mettre à jour `AGENTS.md` (arborescence, ce qui est fait) et `README.md` (l'adresse du mur)
- [ ] T082 Dérouler tout [quickstart.md](./quickstart.md) en clair et en sombre
- [ ] T083 (mainteneur) Essayer sur un vrai panneau : entourage, navigateur, ressorts, ouverture d'un carreau

---

## Dependencies

- Phase 1 puis Phase 2 bloquent tout.
- T001 avant T015 et T016 : Zellige ne démarre pas si le script d'un de ses panneaux manque.
- US1 (Phase 3) d'abord, seule, montrée à la personne.
- US2 avant US3 (les confirmations sont des sous-écrans), US2 et US3 avant US8.
- US4, US5 et US7 ne dépendent que de US1. US6 dépend de US5 (le panneau connaît sa pièce).
- US9 en dernier ; son retour à la première page complète US6.

## Parallel examples

- Phase 2 : T005 et T006 (table), T013 (tests des pièces), T018, T019, T021, T022 (interface) avancent sans s'attendre.
- US1 : les tests T027 à T031 sont des fichiers différents.
- US8 : T064 à T069 touchent chacun leurs gabarits.

## Implementation strategy

Le MVP est **US1** : voir un écran et commander lumières, prises et le rond du radiateur, avec un compte sans droits. Il est montré dans un Home Assistant d'essai avant la suite. Ensuite, une histoire par pull request, dans l'ordre des phases ; chaque tranche laisse un mur qui marche.

| Tranche | Tâches |
| --- | --- |
| 1. Plan et tâches | ces documents |
| 2. Backend, et la page du mur encore vide | T001, T003, T005 à T017 |
| 3. Fondations du mur et US1 | T002, T004, T018 à T038 |
| 4 et suivantes | une histoire à la fois, puis Polish |
