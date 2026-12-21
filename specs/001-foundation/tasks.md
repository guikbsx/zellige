# Tasks: Socle de Zellige Dashboard

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: demandés par la spécification (FR-022, FR-024). Dans chaque parcours, les tests s'écrivent avant le code et échouent d'abord.

**Format** : `[ID] [P?] [Parcours?] Description, avec le chemin du fichier`

- **[P]** : peut se faire en parallèle des autres tâches [P] voisines (fichiers différents, rien à attendre).
- **[US1]** à **[US5]** : le parcours de la spécification que la tâche sert.
- **(mainteneur)** : un réglage de GitHub ou un accord, qu'un agent ne fait pas à sa place.

Avant d'écrire une ligne qui touche une API de Home Assistant, ouvrir la règle citée dans [docs/home-assistant/](../../docs/home-assistant/).

---

## Phase 1: Setup (outillage)

**Purpose**: de quoi installer, construire et vérifier. Les versions exactes sont dans la table « Dépendances » de [plan.md](./plan.md).

- [X] T001 Créer `pyproject.toml` (Python `>=3.14.2`, groupe de développement aux versions du plan, `habluetooth` contraint à 7.2.1, réglages de Ruff, de pytest et de la couverture) et produire `uv.lock`. Pour pytest, suivre A-42
- [X] T002 [P] Créer l'espace de travail npm : `.nvmrc` (Node 24), `frontend/package.json`, `frontend/shared/package.json`, `frontend/panel/package.json`, `frontend/tsconfig.json`, et produire `frontend/package-lock.json`
- [X] T003 Configurer ESLint (avec `eslint-plugin-lit`) et Prettier dans `frontend/eslint.config.js` et `frontend/package.json`
- [X] T004 Configurer la construction dans `frontend/panel/vite.config.ts` : un seul fichier à nom fixe, sans morceau à la demande, cible `chrome67`, `globalThis` remplacé par `window`, sortie dans `custom_components/zellige/static/panel/` (R5, B-09, B-34)
- [X] T005 [P] Compléter `.gitignore` : `custom_components/zellige/static/`, sorties de construction et de couverture. Vérifier que `/config/` y est toujours (FR-030)
- [X] T006 [P] Écrire `script/setup` : installe les paquets Python depuis `uv.lock` et les paquets npm depuis `frontend/package-lock.json`

---

## Phase 2: Foundational (ce que tous les parcours attendent)

**Purpose**: une intégration que Home Assistant reconnaît, une interface qui se construit, un Home Assistant pour la regarder.

**⚠️ CRITICAL**: aucun parcours ne commence avant la fin de cette phase.

- [X] T007 [P] Écrire `custom_components/zellige/manifest.json` avec les clés de R11 ; la version suit `data-model.md`, « Versions.version »
- [X] T008 [P] Écrire `custom_components/zellige/const.py` : le domaine et les noms de [contracts/names.md](./contracts/names.md) (A-08)
- [X] T009 [P] Créer `custom_components/zellige/translations/en.json` et `custom_components/zellige/translations/fr.json` avec les trois sections de [contracts/panel.md](./contracts/panel.md), « Textes ». Clés identiques : `data-model.md`, « Textes » (A-35)
- [X] T010 [P] Écrire `frontend/scripts/compress.mjs` : copies `.gz` et `.br` à côté du fichier construit, avec Node seul (`data-model.md`, « Paquet de l'interface.copies compressées », B-10)
- [X] T011 [P] Décrire la partie de `hass` que le socle utilise dans `frontend/shared/src/hass.ts`, chaque champ pouvant manquer ([contracts/panel.md](./contracts/panel.md), « Ce que l'élément reçoit »)
- [X] T012 Écrire `script/build` : construit l'interface, puis la compresse. Le fichier obtenu suit `data-model.md`, « Paquet de l'interface.fichier d'entrée »
- [X] T013 Écrire `script/develop` : démarre Home Assistant sur `config/`, à l'écoute sur `127.0.0.1` seulement, avec Zellige disponible, le diagnostic chargé et l'intégration `demo` de Home Assistant pour les faux appareils. Vérifier que le démarrage avec `demo` ne réclame aucun paquet absent ; sinon, le dire au mainteneur avant d'en ajouter un (R9, FR-030)
- [X] T014 Créer `tests/conftest.py` : intégrations personnalisées actives, une fausse interface dans un dossier temporaire, une entrée prête à l'emploi. Les tests ne dépendent jamais d'une vraie construction

**Checkpoint**: `script/setup` se termine, `script/develop` démarre, Home Assistant trouve Zellige et montre les appareils de la démo.

---

## Phase 3: User Story 1 - Ajouter Zellige et ouvrir son onglet (Priority: P1) 🎯 MVP

**Goal**: ajouter Zellige en une étape et lire, dans sa langue, qu'il est installé et qu'aucun écran n'existe.

**Independent Test**: [quickstart.md](./quickstart.md), parcours 1 et partie « Interface absente ».

### Tests for User Story 1

- [X] T015 [P] [US1] Tester l'ajout dans `tests/test_config_flow.py` : une étape sans champ, l'entrée créée, la seconde tentative refusée, ni entité ni appareil (FR-001 à FR-003)
- [X] T016 [P] [US1] Tester le service des fichiers dans `tests/test_static_files.py` : contenu servi, cache d'un mois, empreinte conforme, enregistrement unique (A-26 à A-28)
- [X] T017 [P] [US1] Tester l'onglet dans `tests/test_panel.py` : chaque paramètre de [contracts/panel.md](./contracts/panel.md), « Enregistrement du panneau »
- [X] T018 [P] [US1] Tester la mise en place dans `tests/test_init.py` : interface absente, vide, ou apparue après le démarrage. Attendu : l'erreur traduite, aucun onglet (FR-005)
- [X] T019 [P] [US1] Tester les textes dans `frontend/panel/test/strings.test.ts` : chargement par Home Assistant, repli anglais si l'appel manque ou échoue, aucun identifiant brut (FR-009)
- [X] T020 [P] [US1] Tester l'élément dans `frontend/panel/test/zellige-panel.test.ts` : `hass` absent puis reçu, clair et sombre, langue annoncée, bouton de la barre latérale quand `narrow` est vrai, élément défini une seule fois (B-11)

### Implementation for User Story 1

- [X] T021 [US1] Écrire `custom_components/zellige/static_files.py` : chemin statique, présence, calcul de l'empreinte, lectures dans l'exécuteur (`data-model.md`, « Paquet de l'interface.fichier d'entrée » et « Paquet de l'interface.empreinte » ; A-26 à A-28, A-31)
- [X] T022 [P] [US1] Écrire `custom_components/zellige/panel.py` : enregistrer et retirer l'onglet. Seul module qui parle à `panel_custom` et à `frontend` (A-29, B-04, B-06)
- [X] T023 [P] [US1] Écrire `custom_components/zellige/config_flow.py` : une confirmation, avec son `step_id` (A-47). L'entrée suit `data-model.md`, « Entrée de configuration.title », « .data », « .options » et « .version »
- [X] T024 [US1] Écrire `custom_components/zellige/__init__.py` : `CONFIG_SCHEMA` et `async_setup` pour le chemin statique (A-21, A-27), `async_setup_entry` pour vérifier l'interface puis enregistrer l'onglet. Un échec lève `ConfigEntryError`, rien n'est renvoyé (A-15, A-46)
- [X] T025 [P] [US1] Écrire `frontend/shared/src/strings.ts` : `loadBackendTranslation`, avec les textes d'`en.json` inclus à la construction comme repli (R7, B-30)
- [X] T026 [US1] Écrire `frontend/panel/src/zellige-panel.ts` : le titre, la phrase « installé, aucun écran », les deux jeux de couleurs neutres avec un contraste d'au moins 4,5 pour 1, la langue du document, le bouton de la barre latérale (FR-007, FR-011 ; B-02, B-29, B-32)
- [X] T027 [US1] Construire, lancer `script/develop` et suivre le parcours 1 et « Interface absente » de `specs/001-foundation/quickstart.md`. Mesurer le contraste et le temps d'ouverture, vérifier qu'aucune requête ne part vers Internet (SC-001, SC-002, SC-007)

**Checkpoint**: l'onglet s'ouvre dans un vrai Home Assistant.

---

## Phase 4: User Story 2 - Chaque changement est vérifié avant d'entrer (Priority: P1)

**Goal**: six contrôles sur chaque pull request, deux d'entre eux chaque jour.

**Independent Test**: une pull request saine est verte ; une pull request qui casse une seule chose échoue sur le bon contrôle.

### Tests for User Story 2

- [X] T028 [P] [US2] Écrire `tests/test_repository.py` : version minimale identique partout (`data-model.md`, « Versions.version minimale »), clés `en.json` et `fr.json` égales (SC-003), contenu de `hacs.json`, huit images de marque aux bonnes tailles, lues dans l'en-tête PNG (`data-model.md`, « Images de marque.taille »)
- [X] T029 [P] [US2] Écrire `frontend/scripts/check-size.mjs` et son test `frontend/scripts/check-size.test.mjs` : le budget de [contracts/checks.md](./contracts/checks.md) (`data-model.md`, « Paquet de l'interface.poids »), un message qui donne le poids, la limite et les fichiers les plus lourds (FR-025)

### Implementation for User Story 2

- [X] T030 [P] [US2] Écrire `hacs.json` : nom, version minimale (`data-model.md`, « Versions.version minimale »), `zip_release` et `filename` (C-03, C-04, C-21)
- [X] T031 [P] [US2] Dessiner les huit images provisoires dans `custom_components/zellige/brand/` : un carreau simple aux couleurs de Citron (`data-model.md`, « Images de marque.taille » ; R12, C-12, C-13). Le programme qui les produit n'ajoute aucune dépendance et n'entre pas dans le dépôt
- [X] T032 [P] [US2] Compléter `README.md` : usage, version minimale, comment contribuer, étapes d'installation entre les marqueurs de la Marketplace (C-36). Il dit toujours que rien n'est encore installable
- [X] T033 [P] [US2] Ajouter la relecture du fichier construit (syntaxe ES2019, aucun `globalThis`) dans `frontend/eslint.config.js` et `frontend/package.json` (B-34)
- [X] T034 [US2] Écrire `script/check` : un argument par contrôle, tous sans argument, les deux seuils de couverture, et un verdict qui ne se dit pas vert si Docker manque ([contracts/checks.md](./contracts/checks.md), FR-024, FR-029, SC-006)
- [X] T035 [US2] Écrire `.github/workflows/ci.yml` : `ruff`, `tests`, `frontend`, `workflows`, chacun par `script/check` (C-24, C-25)
- [X] T036 [P] [US2] Écrire `.github/workflows/validate.yml` : `hassfest` et `hacs`, sur chaque changement, chaque jour et à la main, sans contrôle ignoré (C-16 à C-18, FR-023)
- [X] T037 [P] [US2] Écrire `.github/dependabot.yml` selon [contracts/checks.md](./contracts/checks.md), « Dependabot »
- [X] T038 [US2] (mainteneur) Ajouter des mots-clés au dépôt GitHub, avant la première exécution de `.github/workflows/validate.yml` : sans eux, `hacs` échoue (C-09)
- [X] T039 [US2] Pousser la branche, ouvrir la pull request et amener au vert les six contrôles de `.github/workflows/ci.yml` et `.github/workflows/validate.yml`, en moins de 10 minutes (SC-005)
- [X] T040 [US2] (mainteneur) Protéger `main` et y rendre obligatoires les six contrôles nommés dans `specs/001-foundation/contracts/checks.md` (FR-026)
- [X] T041 [US2] Sur des branches jetables, casser une chose à la fois selon `specs/001-foundation/quickstart.md`, « Les contrôles attrapent bien les défauts ». Vérifier le message et le refus de fusion, puis fermer ces pull requests et supprimer leurs branches

**Checkpoint**: plus rien n'entre dans `main` sans les six contrôles.

---

## Phase 5: User Story 3 - Retirer ou recharger Zellige sans laisser de trace (Priority: P2)

**Goal**: l'onglet suit l'état de l'entrée, et une suppression ne laisse rien.

**Independent Test**: [quickstart.md](./quickstart.md), « Retirer et recharger ».

### Tests for User Story 3

- [X] T042 [US3] Compléter `tests/test_init.py` : dix rechargements, désactivation, dix cycles d'ajout, de rechargement et de suppression, aucune erreur ni avertissement de Zellige, rien dans le stockage (FR-014 à FR-016, SC-004)

### Implementation for User Story 3

- [X] T043 [US3] Compléter `custom_components/zellige/__init__.py` : retrait de l'onglet inscrit avec `entry.async_on_unload`, `async_unload_entry` sans valeur de retour (A-13, A-46). L'onglet suit `data-model.md`, « Entrée de configuration.États »
- [X] T044 [US3] Suivre « Retirer et recharger » de `specs/001-foundation/quickstart.md`, avec le panneau resté ouvert dans une seconde fenêtre pendant le déchargement (FR-017)

**Checkpoint**: ajouter, recharger, supprimer et rajouter marchent sans redémarrage.

---

## Phase 6: User Story 4 - Se mettre au travail sur le dépôt (Priority: P2)

**Goal**: d'une copie neuve au panneau vide en moins de 15 minutes, avec la seule documentation.

**Independent Test**: suivre `AGENTS.md` sur une copie neuve, puis lancer tous les contrôles.

### Tests for User Story 4

- [X] T045 [US4] Compléter `tests/test_init.py` : en version `0.0.0`, une interface réécrite change l'adresse de l'onglet ; pendant qu'elle est absente, l'onglet reste ; dans une version publiée, aucune surveillance ; tout s'arrête au déchargement (FR-031, R3)

### Implementation for User Story 4

- [X] T046 [US4] Ajouter la surveillance de l'empreinte dans `custom_components/zellige/static_files.py` et la brancher dans `custom_components/zellige/__init__.py`
- [X] T047 [P] [US4] Écrire `.pre-commit-config.yaml` : les contrôles rapides, lancés par `prek` (C-27)
- [X] T048 [P] [US4] Mettre à jour `AGENTS.md` : « Commandes » avec une commande par tâche (FR-028), « Où est quoi », l'arborescence, et la phrase qui dit que le dépôt n'a pas de code
- [X] T049 [US4] Sur une copie neuve, lancer chaque commande documentée dans `AGENTS.md`, chronométrer jusqu'au panneau (SC-008), suivre le parcours 4 de `specs/001-foundation/quickstart.md` et vérifier que git ne voit aucune donnée de Home Assistant

**Checkpoint**: une personne ou un agent qui découvre le dépôt peut travailler sans rien deviner.

---

## Phase 7: User Story 5 - Savoir ce qui tourne (Priority: P3)

**Goal**: lire sur l'écran la version, le navigateur et la place disponible ; télécharger un diagnostic.

**Independent Test**: [quickstart.md](./quickstart.md), parcours 5.

### Tests for User Story 5

- [X] T050 [P] [US5] Tester `tests/test_diagnostics.py` : exactement le contenu de [contracts/panel.md](./contracts/panel.md), « Diagnostic », par l'interface de Home Assistant (FR-018)
- [X] T051 [P] [US5] Tester `frontend/panel/test/browser.test.ts` : Chrome, Safari, Firefox, WebView Android, et la chaîne brute si rien n'est reconnu
- [X] T052 [P] [US5] Compléter `frontend/panel/test/zellige-panel.test.ts` : les trois lignes, les mesures qui suivent un changement de taille, un tiret pour une valeur absente (FR-008)

### Implementation for User Story 5

- [X] T053 [P] [US5] Écrire `custom_components/zellige/diagnostics.py` : la version et l'empreinte, rien d'autre (A-37)
- [X] T054 [P] [US5] Écrire `frontend/panel/src/browser.ts` : nom et version tirés de `navigator.userAgent`
- [X] T055 [US5] Compléter `frontend/panel/src/zellige-panel.ts` : la version lue dans `panel.config`, le navigateur, la taille par `ResizeObserver`, libéré quand l'élément quitte la page (B-19). Ajouter les textes dans `custom_components/zellige/translations/en.json` et `custom_components/zellige/translations/fr.json`
- [X] T056 [US5] Suivre le parcours 5 de `specs/001-foundation/quickstart.md`, puis changer la version du manifeste, redémarrer et vérifier qu'un simple rechargement montre la nouvelle (FR-012, SC-009)

**Checkpoint**: le panneau est prêt pour l'essai sur un vrai panneau mural.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T057 Relire `specs/001-foundation/contracts/names.md` face au code : mêmes noms, aucun nom définitif en plus (FR-021)
- [X] T058 Dérouler `specs/001-foundation/quickstart.md` en entier, une dernière fois, et noter dans la pull request ce qui a été vu et ce qui ne l'a pas été
- [ ] T059 (mainteneur) Essai sur un vrai panneau mural, dès qu'il y en a un : `specs/001-foundation/quickstart.md`, « L'essai sur un vrai panneau mural ». Il ne bloque pas la fin du socle, mais trois décisions d'`AGENTS.md` l'attendent

---

## Dependencies & Execution Order

### Entre les phases

```text
Phase 1 → Phase 2 → US1 ┬→ US2
                        ├→ US3
                        ├→ US4
                        └→ US5
                    tous → Phase 8
```

- **US1** n'attend que la phase 2.
- **US2, US3, US4 et US5** partent du code de US1. Elles ne s'attendent pas entre elles, à une exception près : T049 lance tous les contrôles, donc il lui faut T034.
- **US3, US4 et US5** se vérifient mieux après US2, sous les contrôles.

### À l'intérieur

- T003 et T004 attendent T002. T012 attend T004 et T010.
- T024 attend T021 et T022. T026 attend T011 et T025.
- T034 attend T028, T029 et T033. T035 attend T034.
- T039 attend T038 ; T040 attend T039, car GitHub ne propose un contrôle qu'une fois qu'il a tourné ; T041 attend T040.
- T042, T043, T045 et T046 touchent `tests/test_init.py` ou `__init__.py` : jamais deux à la fois.

### Exemples de travail en parallèle

- **Phase 2** : T007 à T011.
- **US1** : les tests T015 à T020 ; puis T022, T023 et T025.
- **US2** : T028 et T029 ; puis T030 à T033 ; T036 et T037 à côté de T035.
- **US3** : rien, ses tâches se suivent.
- **US4** : T047 et T048.
- **US5** : T050 à T052 ; puis T053 et T054.

---

## Implementation Strategy

Deux pull requests, pour que le socle entre lui-même sous ses contrôles :

1. **L'onglet et les contrôles** : phases 1 à 4, avec T042 et T043 en plus. Le retrait de l'onglet entre avec l'onglet, car un rechargement échouerait sans lui. T040 et T041 suivent la fusion. **Premier résultat à regarder** : la fin de US1, l'onglet ouvert dans un vrai Home Assistant.
2. **Le reste** : T044, phases 6 à 8, sous une branche `main` protégée.

Un commit par tâche ou par petit groupe de tâches liées. S'arrêter à chaque point de contrôle pour regarder le résultat.

## Où chaque exigence est tenue

| Exigences | Tâches |
| --- | --- |
| FR-001 à FR-003 | T007, T015, T023 |
| FR-004, FR-010, FR-013 | T004, T016, T021, T027 |
| FR-005 | T018, T024 |
| FR-006, FR-007 | T017, T020, T022, T026 |
| FR-008 | T051, T052, T054, T055 |
| FR-009 | T009, T019, T025, T028 |
| FR-011 | T020, T026, T027 |
| FR-012 | T016, T021, T056 |
| FR-014 à FR-016 | T042, T043, T044 |
| FR-017 | T044 |
| FR-018 | T050, T053 |
| FR-019, FR-020 | T007, T028, T030, T031, T032 |
| FR-021 | T008, T057 |
| FR-022, FR-023 | T034 à T036, T039 |
| FR-024 | T015, T034 |
| FR-025 | T029 |
| FR-026 | T040, T041 |
| FR-027 | T035, T036 |
| FR-028, FR-029 | T006, T012, T013, T034, T048, T049 |
| FR-030 | T005, T013, T049 |
| FR-031 | T045, T046, T049 |
