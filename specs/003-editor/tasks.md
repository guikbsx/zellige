# Tasks: Éditeur

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests** : demandés par la constitution (principe V). Dans chaque lot, les tests s'écrivent avant le code et échouent d'abord. Le backend se teste par les interfaces de Home Assistant (commandes WebSocket avec `hass_ws_client`, `hass_storage`, `recorder_mock`, flux, états), jamais en appelant ses fonctions internes, sauf les fonctions pures d'un calcul (`place`, `sizing`) qui ont aussi leurs tests directs.

**Format** : `[ID] [P?] [Histoire?] Description, avec le chemin du fichier`

- **[P]** : peut se faire en parallèle des tâches [P] voisines du même lot (fichiers différents, rien à attendre).
- **[US1]** à **[US11]** : l'histoire de la spécification que la tâche sert.
- **(mainteneur)** : un accord ou un geste qu'un agent ne fait pas à sa place.
- **(panneau)** : ce que seul un vrai panneau ou un vrai téléphone peut montrer. La tâche reste ouverte tant que personne ne l'a faite.

**Un lot = une pull request.** Chaque lot garde les six contrôles verts (`script/check`), le budget de poids, ajoute ses tests, met à jour [contracts/names.md](./contracts/names.md) s'il crée un nom, et dit à la fin ce qu'on voit. Avant d'écrire une ligne qui touche une API de Home Assistant, ouvrir la règle citée dans [docs/home-assistant/](../../docs/home-assistant/) et vérifier l'API dans le code installé. Pour la forme d'un carreau, partir de sa ligne dans [domaines.md](../../docs/produit/domaines.md). Pour un écran de l'éditeur, partir de sa maquette, par [maquettes.md](./maquettes.md).

**Aucun code d'application n'est écrit par ce plan.** Les chemins ci-dessous sont ceux où les lots l'écriront.

---

## Ordre, dépendances et travail en parallèle

```text
        ┌─ L1  Dessin partagé, cible, budget ─────────────┐
        │                                                 ├─ L4  Le mur lit le document enrichi ─┐
début ──┼─ L2  Stockage 1.2 et écritures ─────────────────┤                                       │
        │                                                 ├─ L5  Coque et liste ─┬─ L6  Créer ──┐  │
        └─ L3  Catalogue, tailles, proposition ───────────┘                      │              │  │
                                                                                 ├─ L7  Grille ─┴──┴─► ★ L'éditeur est utilisable
                                                                                 ├─ L10 Installation
                                                                                 └─ L12 Panneaux ◄─ L4
                          L7 ─┬─ L8  Pages et « Maison »
                              ├─ L9  Réglages, dupliquer, régénérer, supprimer ◄─ L6
                              ├─ L11 Scènes, actions, appareils d'ailleurs, écran vide
                              └─ L13 Suggestions ◄─ L12
                          L8, L9, L10, L11, L13 ─► L14 Téléphone et accessibilité ─► L15 Vérification et finitions ─► L16 L'écran comme appareil
                          (L16 ne dépend que de L9 et L12 : il peut être préparé plus tôt, mais ne se publie qu'après confirmation)
```

| Lot | Dépend de | Peut avancer en même temps que | Fichiers qui se recoupent avec eux |
| --- | --- | --- | --- |
| 1 | — | 2, 3 | aucun : tout est dans `frontend/` ; 2 et 3 ne touchent que `frontend/shared/src/layout.ts` et `websocket/` (autres fichiers) |
| 2 | — | 1, 3 | `custom_components/zellige/websocket/__init__.py` (une ligne d'enregistrement par commande), `script/load_examples.py` |
| 3 | — | 1, 2 | idem, et `domains.json` |
| 4 | 1, 2 | 5 | aucun : 4 touche `frontend/wall/` et `shared/src/draw/pages.ts`, 5 touche `frontend/panel/` |
| 5 | 1, 2 | 4 | aucun avec 4 ; il prépare les routes et les textes que les lots suivants remplissent |
| 6 | 3, 5 | 7, 10, 12 | `translations/*.json` ; `frontend/panel/src/zellige-panel.ts` (déjà prévu au lot 5) |
| 7 | 4, 5 | 6, 10, 12 | `translations/*.json` ; `frontend/panel/src/create/proposal.ts` (une ligne : le bouton « Retoucher d'abord ») |
| 10 | 5 | 6, 7, 12 | `translations/*.json` |
| 12 | 4, 5 | 6, 7, 10 | `websocket/__init__.py`, `translations/*.json`, `frontend/wall/src/zellige-wall.ts` (une ligne : le démarrage du signal ; le lot 4 est fini), `frontend/panel/src/settings/` (une ligne : l'état du panneau, voir le lot 12) |
| 8 | 7 | 9, 11, 13 | `frontend/panel/src/screen/` (sous-dossiers distincts : `pages/`, `home/`) |
| 9 | 6, 7 | 8, 11, 13 | `frontend/panel/src/settings/` |
| 11 | 7 | 8, 9, 13 | `frontend/panel/src/pickers/` |
| 13 | 7, 12 | 8, 9, 11 | `memory.py` (lot 12), `translations/*.json` |
| 14 | 8, 9, 10, 11, 13 | — | il touche les vues de tous : il passe seul |
| 15 | 1 à 14 | — | seul |
| 16 | 9, 12, confirmation | — | seul, après 15 |

Les conflits de fond sont rares. Quelques fichiers reçoivent une ligne de plusieurs lots et se résolvent mécaniquement par celui qui fusionne en second : la liste d'enregistrement des commandes (`websocket/__init__.py`), les textes (`translations/en.json`, `fr.json`, rangés par préfixe `editor_<zone>_` pour que deux lots ne touchent pas les mêmes lignes), les routes de `zellige-panel.ts` (prévues, vides, au lot 5), la vue d'un écran (`frontend/panel/src/screen/screen-view.ts`, une ligne des lots 8, 9 et 13), la proposition (`create/proposal.ts`, le bouton du lot 7) et les réglages d'un écran (`settings/`, l'état du panneau du lot 12).

**Jalon : l'éditeur est utilisable après le lot 7** (avec 1 à 6). On y crée l'écran d'une pièce, on le retouche, on le voit sur le mur : histoires 1 et 2. Les histoires 3 à 8 viennent ensuite, puis 9 et 10, puis 11.

---

## Lot 1 : Dessin partagé, cible et budget de l'éditeur

**Objectif** : sortir le dessin d'un carreau et d'une page du mur vers le paquet partagé, avec un mode lecture seule ; donner à l'éditeur sa cible de compilation, son filtre de textes et son budget. Aucun comportement du mur ne change.

**Dépend de** : rien. **Histoires** : aucune (préalable de 1 et 2). **Recoupe** : aucun lot.

**Test indépendant** : les 685 tests du mur passent sans y toucher ; un test des 33 domaines montre que le carreau en lecture seule ne reçoit aucun geste et n'appelle jamais `callService`.

**Visible à la fin** : le mur est identique à ce qu'il était, poids à 0,5 ko près. L'onglet « Zellige » montre, à titre provisoire, l'aperçu du premier écran en lecture seule.

- [X] T001 Relever les poids de départ (script du mur, du panneau, polices) dans la description de la pull request, pour comparer à la fin (research.md, R2, R3)
- [X] T002 [P] Tester `haDarkMode(hass)` : vrai, faux, absent → clair, dans `frontend/shared/test/ha-mode.test.ts`, puis l'écrire dans `frontend/shared/src/theme/ha-mode.ts` et la faire lire par `frontend/panel/src/zellige-panel.ts` (B-29 ; research.md, R18)
- [X] T003 [P] Déplacer `frontend/wall/src/parent.ts` vers `frontend/shared/src/parent.ts` (le seul module qui touche à la fenêtre parente, avec un repli) et ajouter son test (B-24)
- [X] T004 Tester le carreau en lecture seule dans `frontend/shared/test/draw/readonly.test.ts` : pour chacun des 33 domaines et chacune de leurs tailles, toucher, appui long, glisser sur la jauge et sur le rond d'icône ne produit aucun appel de `callService`, aucun `Commands.send`, aucun événement d'ouverture de sous-écran (SC-005 ; FR-002)
- [X] T005 Déplacer vers `frontend/shared/src/draw/` : `tile.ts`, `icon-follower.ts`, `fit.ts`, `motion.ts`, `shown.ts`, `styles.ts`, `header.ts`, `pages.ts`, `rooms.ts`, `templates/`, ainsi que ce que le carreau importe (`gestures.ts`, `touch.ts`, `waiting.ts`) et les **types** de `commands.ts` ; l'implémentation de `commands.ts` reste au mur. Corriger les imports du mur ; ses tests passent sans changement (research.md, R2 ; constitution III)
- [X] T006 Écrire l'élément `zellige-page` dans `frontend/shared/src/draw/page.ts` : l'en-tête, la grille de 4 × 3, les points de pages, pris de `frontend/wall/src/zellige-wall.ts` ; le mur l'utilise à la place de son code
- [X] T007 Ajouter la propriété `readonly` au carreau : sans geste, sans commande, sans ouverture de sous-écran ; `shouldUpdate` ne change pas (B-12, B-13 ; constitution IV)
- [X] T008 [P] Écrire le greffon de filtre de textes `frontend/scripts/strings-plugin.mjs` (aucune dépendance) et le brancher dans `frontend/shared/src/strings.ts` : chaque surface ne garde que ses préfixes ; tester que le script du mur ne contient aucune clé `editor_` (research.md, R5)
- [X] T009 [P] Écrire `frontend/scripts/fonts.mjs` (le greffon de police et de licence du mur, sorti de `frontend/wall/vite.config.ts`) et l'utiliser aussi dans `frontend/panel/vite.config.ts`
- [X] T010 Régler `frontend/panel/vite.config.ts` : cibles `chrome100`, `safari15.4`, `firefox98`, un seul fichier, `base` sous `/api/zellige/static/panel/` (B-09 ; research.md, R4)
- [X] T011 Régler `frontend/eslint.config.js` : les règles « pas dans Chrome 67 » s'appliquent à `wall` et `shared` seulement ; le contrôle des fichiers construits lit `static/wall/` en ES2019 sans `globalThis` et `static/panel/` en ES2022
- [X] T012 [P] Séparer les réglages de test : `frontend/panel/test/setup.ts` sans les API retirées, `frontend/wall/test/setup.ts` et `frontend/shared/test/setup.ts` comme avant
- [X] T013 Faire dessiner par `frontend/panel/src/zellige-panel.ts`, à titre provisoire, un `zellige-page` en lecture seule du premier écran reçu de `zellige/layout/subscribe`, pour mesurer le dessin dans le script de l'éditeur ; il sera remplacé au lot 5
- [X] T014 [P] Ajouter à `frontend/scripts/check-size.mjs` un avertissement (sans échec) au-dessus de 90 ko de code par surface, avec le message du poids et des fichiers les plus lourds, et faire tenir le budget de l'éditeur en intégration continue (research.md, R3 ; FR-058)
- [X] T015 [P] Étendre le contrôle des fichiers construits (`npm run check:built`) : aucune adresse `http://` ou `https://` dans `static/panel/` et `static/wall/` hors des espaces de noms XML, et aucune police ni icône chargée de l'extérieur (FR-058 ; SC-012)
- [X] T016 Mesurer et noter dans la pull request : script du mur (attendu ≤ +0,5 ko), script et total de l'éditeur ; si le script de l'éditeur dépasse 70 ko avec ce seul dessin, s'arrêter et en parler au mainteneur (research.md, R3) — mesuré : mur +1,4 ko (au lieu de +0,5 ko, écart expliqué en R26), script de l'éditeur 41,2 ko
- [ ] T017 Dans le Home Assistant de développement, comparer chaque page de l'écran d'exemple au mur, en clair et en sombre, avant et après : aucune différence (quickstart.md, lot 1) — **non fait** : il demande le Home Assistant de développement partagé. Le mur d'avant et d'après a été comparé dans un navigateur, sur une copie construite : mêmes positions, mêmes gestes (voir la pull request) — **T175, 2026-12-22 :** toujours non fait : le mur « d'avant » n'existe plus, il n'y a rien à comparer. Vu : le mur d'un vrai Home Assistant dessine l'écran Salon comme l'aperçu de l'éditeur, en sombre (R150).

---

## Lot 2 : Stockage 1.2 et écritures

**Objectif** : le document des écrans passe à la version 1.2 par une migration testée, chaque objet a une version, et les écritures se font par sujet avec comparaison de version.

**Dépend de** : rien. **Histoires** : socle des histoires 1, 2, 3, 4, 6. **Recoupe** : `websocket/__init__.py`, `script/load_examples.py`.

**Test indépendant** : un fichier 1.1 de référence devient un fichier 1.2 sans rien perdre ; deux écritures concurrentes du même écran : la seconde reçoit `conflict` et rien n'est écrasé.

**Visible à la fin** : rien dans l'interface. `script/examples --legacy` charge un document 1.1 et Zellige le migre.

- [X] T018 Ajouter le fichier 1.1 de référence, tel que la version publiée l'écrit, dans `tests/data/layout_1_1.json` (deux écrans, une page « Maison », des réglages) **avant** de toucher au schéma (constitution VI ; contracts/layout.md)
- [X] T019 Tester la migration dans `tests/test_storage.py` : fichier 1.1 → 1.2 sans perte, `rev` à 1, `remind_lights` à vrai, relecture sans effet, fichier à version majeure plus grande refusé avec une erreur claire, fichier 1.2 chargé sans migration, carreau illisible compté et gardé au fichier jusqu'à la réécriture ; écrans, page « Maison » et réglages retrouvés à l'identique après un rechargement de l'entrée et à la suppression de Zellige ; chaque écran d'exemple de `script/example_screens.json` relu puis réécrit sans qu'un champ change (A-14, A-20 ; contracts/layout.md ; FR-059, SC-008)
- [X] T020 Étendre `custom_components/zellige/layout.py` : `data-model.md`, « Ce qui s'ajoute » (écran `rev`, écran `remind_lights`, écran `home`, `home.rev`, `settings.rev`) avec leurs valeurs par défaut, et « Ce qui ne change pas » (écran `id` tiré du nom, 64 caractères au plus) (A-20, A-39)
- [X] T021 Écrire `LayoutStore` dans `custom_components/zellige/storage.py` : sous-classe de `Store` qui migre (`_async_migrate_func`), `STORAGE_MINOR_VERSION` à 2, nombre de carreaux écartés gardé par écran et pour la page « Maison » commune (research.md, R6, R20)
- [X] T022 Tester les écritures dans `tests/test_websocket_edit.py` : un test par commande et par erreur de [contracts/websocket.md](./contracts/websocket.md) (`unauthorized` pour un compte sans droits, `not_loaded`, `conflict`, `name_taken`, `invalid_screen`, `invalid_home`, `invalid_settings`, `not_found`), le `rev` qui monte de 1, la suppression en cascade des carreaux `screen` de toutes les pages « Maison », l'atomicité d'un geste composé ; les marques de suggestion ne sont pas touchées ici, elles s'oublient au chargement (lot 13) (A-23, A-24 ; FR-004, FR-006, FR-022)
- [X] T023 Écrire `custom_components/zellige/edit.py` : comparaison de `rev`, unicité des noms (sans tenir compte des majuscules, des accents ni des espaces autour ; 1 à 100 caractères), `id` tiré du nom, vérifications d'écriture de [contracts/layout.md](./contracts/layout.md) et `data-model.md`, « Règles que l'écriture ajoute » (FR-014, FR-030)
- [X] T024 [P] Écrire `websocket/screens_create.py`, `websocket/screens_save.py`, `websocket/screens_delete.py`, `websocket/home_save.py`, `websocket/settings_save.py`, chacun réservé aux administrateurs et rendant `not_loaded` hors chargement (A-21 à A-24)
- [X] T025 [P] Écrire `websocket/accounts_summary.py` et son test : vrai seulement pour un compte actif, sans droits d'administrateur, qui n'est pas du système ; rien d'autre ne sort (FR-046)
- [X] T026 Enrichir `websocket/layout_subscribe.py` (le champ `unreadable`) et `websocket/layout_save.py` (les `rev` tenus par le serveur, sans comparer de version) ; tester que les champs de la version 1.1 gardent nom, type et sens dans l'événement (le contrat qui garde un mur ancien lisible, contracts/wall.md)
- [X] T027 Enregistrer les commandes dans `websocket/__init__.py` ; mettre `diagnostics.py` à la version 1.2 sans aucun nom (A-37)
- [X] T028 [P] Écrire les jumeaux TypeScript, un fichier par commande : `frontend/shared/src/websocket/screens-create.ts`, `screens-save.ts`, `screens-delete.ts`, `home-save.ts`, `settings-save.ts`, `accounts-summary.ts`, avec les types de `frontend/shared/src/layout.ts` complétés (B-16, B-17)
- [X] T029 [P] Ajouter `--legacy`, `--unreadable` et `--no-screens` à `script/load_examples.py` et `script/examples` ([quickstart.md](./quickstart.md))
- [X] T030 Ajouter les noms de ce lot à `contracts/names.md` s'il en manque ; vérifier le diagnostic et `script/check`
- [ ] T031 Regarder : charger `--legacy`, redémarrer Zellige, vérifier le fichier migré dans `config/.storage/zellige.layout`, essayer `conflict` depuis une console WebSocket (quickstart.md, lot 2) — **laissée ouverte** : elle demande le Home Assistant de développement partagé (le redémarrage et le fichier de `config/.storage`), qu'aucun lot n'a touché ; la migration 1.1 vers 1.2, le refus d'un fichier trop récent et `conflict` sont testés (`tests/test_storage.py`, `tests/test_websocket_edit.py`), et T175 reprend le redémarrage avec un fichier `--legacy` — **T175, 2026-12-22 :** vu : `conflict` par une console WebSocket (`base_rev` périmé), et le fichier `zellige.layout` resté en 1.2 avec ses `rev` après un redémarrage de Home Assistant ; **non fait** : `--legacy` et `--unreadable`, qui demandent un redémarrage de plus avec un fichier écrit à la main (R150).

---

## Lot 3 : Catalogue, tailles et proposition

**Objectif** : le serveur sait dire quels appareils une pièce propose, à quel niveau, et à quelle taille, et fait la proposition d'un écran depuis une pièce, avec ou sans historique.

**Dépend de** : rien. **Histoires** : socle de 1, 2, 7 et 9. **Recoupe** : `websocket/__init__.py`, `script/load_examples.py`, `domains.json`.

**Test indépendant** : pour une pièce d'exemple de douze appareils, `zellige/proposal/get` rend deux pages en moins de 3 s ; sans historique, avec les tailles de la forme du domaine, et le dit.

**Visible à la fin** : rien dans l'interface. Le Home Assistant d'essai a de vraies pièces, des appareils de niveau 1, 2 et 3, et une pièce de douze appareils.

- [X] T032 [P] Tester la table des domaines enrichie dans `tests/test_domains.py` : `find` et `proposed` pour les 33, `proposed` toujours parmi les tailles du domaine, la table égale à celle de `docs/produit/domaines.md` (constitution III)
- [X] T033 Ajouter `find` et `proposed` à `custom_components/zellige/domains.json` (`data-model.md`, « La table des domaines, enrichie »), les lire dans `domains.py`, et mettre à jour les types de `frontend/shared/src/domains.ts`
- [X] T034 [P] Tester `tests/test_catalog.py` avec les registres de Home Assistant : entité principale d'un appareil (nom vide et `has_entity_name`), repli par ordre des domaines, catégorie « configuration » et « diagnostic », entité masquée, entité désactivée (jamais envoyée), domaine sans carreau, scène et action avec et sans pièce, pièce héritée de l'appareil et de son parent (A-34), date d'arrivée, capteurs de l'en-tête (batterie, signal, problème, énergie cumulée jamais proposés) (R9, R10, R12 ; FR-032, FR-034, FR-042)
- [X] T035 Écrire `custom_components/zellige/catalog.py` : les niveaux de la règle 7, la pièce d'une entité (la fonction de `rooms.py`), les capteurs d'en-tête ; les champs de `data-model.md`, « Le catalogue » (`entity_id`, `name`, `area_id`, `device_id`, `device_name`, `level`, `why`, `added`, et `slot` pour l'en-tête)
- [X] T036 [P] Tester `tests/test_sizing.py` : les seuils (8 réglages), `large` seulement s'il est permis, plafond de deux grands par page, ordre par nombre de gestes puis par nom
- [X] T037 [P] Écrire `custom_components/zellige/sizing.py` (les seuils sont des constantes de ce module seul)
- [X] T038 Tester `tests/test_usage.py` : avec `recorder_mock` et un historique de 30 jours fabriqué (réglages, bascules, attributs absents), historique partiel, **sans recorder**, et réponse lente au-delà de 2,5 s → repli (research.md, R11 ; FR-019)
- [X] T039 Écrire `custom_components/zellige/usage.py`, seul module qui touche à `homeassistant.components.recorder.history`, exécuté dans l'exécuteur du recorder (A-31), avec son repli ; ajouter `after_dependencies: ["recorder"]` à `manifest.json` et la ligne « Non documenté » correspondante à `AGENTS.md`
- [X] T040 Tester `tests/test_proposal.py` : douze appareils → deux pages et « 12 appareils, 2 pages » ; soixante-dix → cinq pages et le reste en `unplaced` ; toujours la même proposition pour la même pièce ; appareil injoignable placé ; « Tout éteindre » seulement avec une lumière ; scènes de la pièce après les appareils ; pièce sans appareil → `empty_area` ; pièce inconnue → `not_found` ; une raison par carreau (FR-015, FR-018, FR-019)
- [X] T041 Écrire `custom_components/zellige/proposal.py` : placement en lecture de gauche à droite puis de haut en bas, au plus cinq pages, raisons codées, en-tête réglé sur les capteurs de la pièce ; les champs de `data-model.md`, « La proposition » (`screen`, `unplaced`, `reasons`, `history`, `summary`)
- [X] T042 Écrire `websocket/catalog_subscribe.py` (regroupé sur 1 s, comme `rooms`) et `websocket/proposal_get.py`, réservés aux administrateurs, avec leurs tests de commande ; enregistrer dans `websocket/__init__.py`
- [X] T043 [P] Écrire les jumeaux TypeScript `frontend/shared/src/websocket/catalog-subscribe.ts` et `proposal-get.ts` avec leurs types
- [X] T044 [P] Étendre `script/load_examples.py` : des pièces avec et sans écran, des appareils de niveau 2 et 3, deux entités pour un appareil, des scènes avec et sans pièce, une pièce de douze appareils, `--large-room` (soixante-dix) (FR-060)
- [X] T045 Mesurer la durée de `zellige/proposal/get` sur un historique de 30 jours de 12 appareils réglés souvent ; la noter dans la pull request (SC-002)
- [X] T046 Regarder : appeler `zellige/catalog/subscribe` et `zellige/proposal/get` depuis une console WebSocket de l'essai, avec et sans enregistreur (quickstart.md, lot 3) — **Vu dans le Home Assistant de développement (T175, 2026-12-22) :** `zellige/catalog/subscribe` répond en 2 ms ; `zellige/proposal/get` en 9 à 18 ms pour des pièces de 8 à 23 appareils, avec `history: "complete"`, et `"partial"` pour la chambre de Sam (des appareils sans historique) ; `empty_area` pour la cave (une scène seule, aucun appareil) et `not_found` pour une pièce inconnue. Réserve : « sans enregistreur » n'a pas été essayé (il faut redémarrer sans lui) ; il reste testé dans `tests/test_websocket_proposal.py`.

---

## Lot 4 : Le mur lit le document enrichi

**Objectif** : le mur montre la page « Maison » propre à un écran, respecte « rappeler les lumières », s'ouvre sur l'écran d'une adresse sans rien retenir.

**Dépend de** : 1, 2. **Histoires** : 4 (page « Maison » propre), 5 (rappel), 1 (« Voir sur le panneau »). **Recoupe** : aucun (`frontend/wall/`, `frontend/shared/src/draw/pages.ts`).

**Test indépendant** : un document 1.1 de référence donne au mur le même dessin qu'avant ; un écran avec `home` propre montre sa page ; `/zellige_wall/<id>` n'écrit rien dans `localStorage`.

**Visible à la fin** : dans le Home Assistant d'essai, l'écran d'exemple à page « Maison » propre la montre ; une adresse `/zellige_wall/<id>` ouvre cet écran.

- [X] T047 [P] [US4] Tester `pagesOf` dans `frontend/shared/test/draw/pages.test.ts` : `home` propre, repli sur la page commune, météo propre, pièce de l'écran masquée sur l'une et l'autre, carreau d'un écran supprimé écarté — **écart sur le dernier cas** : le test dit que le carreau d'un écran absent du document **reste** (le mur le dessine « Pièce introuvable », comme avant), voir R30
- [X] T048 [US4] Brancher `pagesOf` sur `screen.home ?? layout.home` dans `frontend/shared/src/draw/pages.ts` (contracts/wall.md, 1)
- [X] T049 [P] [US5] Tester dans `frontend/wall/test/sleep.test.ts` : `remind_lights` à faux → ni point de couleur ni nombre ; absent ou vrai → comme avant (contracts/wall.md, 2)
- [X] T050 [US5] Respecter `remind_lights` dans `frontend/wall/src/sleep.ts`
- [X] T051 [P] [US1] Tester dans `frontend/wall/test/route.test.ts` : `route.path` d'un écran qui existe l'ouvre ; `localStorage` n'est pas écrit ; pas de liste d'écrans à toucher ; `<id>` inconnu → écran d'attente ; sans `route`, comme avant
- [X] T052 [US1] Lire `route.path` dans `frontend/wall/src/zellige-wall.ts` (B-02) et passer le mur en « ouvert par adresse » (contracts/wall.md, 3)
- [X] T053 [P] Tester qu'un document 1.1 de référence (`tests/data/layout_1_1.json` converti) donne le même dessin qu'avant sur tous les écrans d'exemple : test d'instantané du mur dans `frontend/wall/test/legacy-layout.test.ts` (research.md, R16)
- [X] T054 Dans le Home Assistant d'essai, **vérifier que Home Assistant transmet `/zellige_wall/<id>` en `route.path`** et que `window.open` depuis l'iframe vise la bonne origine ; sinon, passer au repli `?screen=<id>` lu par `shared/src/parent.ts` et mettre à jour [contracts/wall.md](./contracts/wall.md) et [contracts/names.md](./contracts/names.md) (research.md, R15) — **Vu dans le Home Assistant de développement (T175, 2026-12-22) :** Home Assistant transmet `/zellige_wall/<id>` en `route = { prefix: "/zellige_wall", path: "/<id>" }` (2026.12.3) ; `?screen=<id>` marche aussi ; `window.open` depuis « Voir sur le panneau » ouvre `http://localhost:8123/zellige_wall/<id>` à la bonne origine. `frontend/wall/src/address.ts` et la lecture de `?screen=` peuvent donc être retirés : décision du mainteneur, rien n'est retiré ici (R150).
- [ ] T055 Regarder (quickstart.md, lot 4) : page « Maison » propre, rappel coupé, adresse d'un écran, adresse inconnue, mur sans `route` — **laissée ouverte** (même raison) ; ce qui a pu être vu dans un navigateur sur le mur construit, sans Home Assistant, est dit en R30 — **T175, 2026-12-22 :** vu : l'adresse d'un écran (`/zellige_wall/chambre`, sans rien écrire dans `zellige.wall.screen`), l'adresse inconnue (écran d'attente) et le mur sans `route` (il rouvre l'écran retenu, ou « Choisis un écran » la première fois) ; **non vu** : la page « Maison » propre et « rappel des lumières coupé ». Laissée ouverte.

---

## Lot 5 : Coque de l'éditeur et liste des écrans

**Objectif** : l'onglet n'est plus vide : il suit les écrans, dit l'état de la connexion et des écritures, et montre la liste.

**Dépend de** : 1, 2. **Histoires** : 1 (état vide, droits), 3 (la liste). **Recoupe** : aucun avec 4 ; prépare les routes et les textes des lots suivants.

**Test indépendant** : l'onglet montre l'état vide sans écran, la liste avec des écrans d'exemple, un compte sans droits n'a pas l'onglet.

**Visible à la fin** : la liste des écrans, avec aperçus ; l'état vide ; la connexion perdue ; le clair et le sombre.

- [X] T056 Poser dans `frontend/panel/src/zellige-panel.ts` la route et les vues vides prévues : `list`, `create`, `screen`, `settings` (installation), `panels`, `suggestions` ; les lots suivants ne font que remplir leur dossier (plan.md)
- [X] T057 [P] Tester `frontend/panel/test/store.test.ts` : abonnements à `layout`, `rooms`, `catalog` ; reprise de tous les abonnements à la reconnexion ; arrêt de tous quand l'élément quitte la page (B-18, B-19 ; FR-008)
- [X] T058 Écrire `frontend/panel/src/store/` : l'état de la page (écrans, catalogue, pièces, nombre de carreaux illisibles), abonné à `layout`, `rooms` et `catalog` ; `hass.states` lu pour l'aperçu
- [X] T059 [P] Tester `frontend/panel/test/saving.test.ts` : un seul envoi en vol, les gestes pendant ce temps regroupés, `rev` rendu remplace le détenu, `conflict` arrête les envois, hors connexion rien n'est envoyé ni gardé, « Réessayer » rejoue le dernier geste, les cinq états de [data-model.md](./data-model.md) ; l'écran envoyé est celui qui a été lu, avec ses champs que l'éditeur ne montre pas (`mode`, `sleep_after`, `remind_lights`, `header`, `home`) tels quels (research.md, R19 ; FR-003, FR-004, FR-007, FR-008, FR-059)
- [X] T060 Écrire `frontend/panel/src/saving.ts` et l'indicateur à trois états de l'en-tête, le bandeau « Cet écran a changé ailleurs » et le bandeau « Connexion perdue »
- [X] T061 [P] Charger les textes : `loadBackendTranslation('config_panel', 'zellige')`, `lang` de l'iframe de `hass.language`, anglais pour toute autre langue (B-30, B-32 ; FR-057)
- [X] T062 [P] Écrire les jetons de l'éditeur dans `frontend/panel/src/tokens.ts` : Citron clair et sombre d'après `haDarkMode`, la couleur de l'installation, contraste de 4,5 pour 1 vérifié par test sur chaque paire (FR-055 ; constitution III)
- [X] T063 [P] Définir l'interface du brouillon dans `frontend/panel/src/store/draft.ts` : un écran qui n'existe que dans la page, que le lot 7 sait éditer et que le lot 6 envoie à « Valider » ; quitter demande une confirmation (FR-017)
- [X] T064 [P] [US3] Tester `frontend/panel/test/list.test.ts` : la ligne « N écrans muraux », un aperçu par carte dans son mode, le filtre (au lot 13, voir R31), l'état vide avec ses trois étapes et « Créer mon premier écran », « Nouvel écran », « Brancher un panneau », « Réglages » (FR-009 à FR-012 ; maquettes ED-1, ED-11)
- [X] T065 [US3] Écrire `frontend/panel/src/list/` : la liste, ses cartes (aperçu par `zellige-page` en lecture seule, nom, mode, nombre de pages avec la page « Maison », « Modifier »), l'état vide ; le filtre « Avec suggestions » vient avec les suggestions, au lot 13 (R31). Les lignes « état du panneau » et « suggestions » arrivent avec les lots 12 et 13 : elles ne s'affichent pas avant, plutôt que de mentir
- [X] T066 [P] Dire une fois à l'ouverture d'un écran « N carreaux n'ont pas pu être lus », et avant la première écriture qui les retire (research.md, R20)
- [X] T067 [P] Écrire les textes `editor_list_*`, `editor_common_*` et `editor_error_*` dans `custom_components/zellige/translations/en.json` et `fr.json` (rangés par préfixe) et le test que les deux langues ont les mêmes clés
- [X] T068 [P] Tester que le compte sans droits d'administrateur n'a pas l'onglet et que `/zellige` lui est refusé : `tests/test_panel.py` (FR-001, SC-006)
- [X] T069 Ajouter les éléments internes de ce lot à `contracts/names.md` (préfixe `zellige-ed-`) ; mesurer le poids de l'éditeur et le noter
- [ ] T070 Regarder (quickstart.md, lot 5) : état vide, liste, connexion perdue, rechargement de Zellige, compte sans droits, clair et sombre — **laissée ouverte** (elle demande le Home Assistant d'essai partagé pour le rechargement de Zellige et le compte sans droits) ; ce qui a été vu sans Home Assistant (l'éditeur construit, chargé dans une page d'essai avec un faux `hass`) est dit en R31 — **T175, 2026-12-22 :** vu : la liste (clair et sombre), le compte sans droits (pas d'onglet « Zellige », `/zellige` renvoie à l'accueil sans erreur, le mur marche, toutes les commandes d'administration répondent `unauthorized`) et l'éditeur qui revient après le redémarrage de Home Assistant ; **non vu** : l'état vide (`--no-screens`), « Connexion perdue » et le rechargement de Zellige. Laissée ouverte.

---

## Lot 6 : Créer un écran depuis une pièce

**Objectif** : choisir une pièce, voir une proposition, la valider : l'écran existe et le mur peut le montrer.

**Dépend de** : 3, 5. **Histoires** : 1 (scénarios 2 à 7, 10). **Recoupe** : textes, route `create` (prévue au lot 5), `create/proposal.ts` (le bouton « Retoucher d'abord » vient du lot 7).

**Test indépendant** : pièce de douze appareils → proposition en moins de 3 s → « Valider » → l'écran est dans la liste ; « Annuler » ne crée rien.

**Visible à la fin** : le bouton « Nouvel écran » et la proposition.

- [X] T071 [P] [US1] Tester `frontend/panel/test/create.test.ts` : les deux départs, les pièces sans écran avec leur nombre d'appareils, celles qui ont le leur nommées, les trois modes (« automatique » par défaut), ce qui sera placé (« 2 lumières, 1 prise, 1 chauffage »), « Depuis une pièce » grisé sans pièce, pièce à « 0 appareil » non générable, toutes les pièces déjà prises (FR-013 ; maquette ED-2 ; edge cases)
- [X] T072 [US1] Écrire `frontend/panel/src/create/` : la fenêtre « Nouvel écran » et le choix de la pièce, du mode
- [X] T073 [P] [US1] Tester la proposition : pages en aperçu telles que le mur les montrerait, manière dont les tailles sont choisies (avec ou sans historique), une raison par carreau, « 12 appareils, 2 pages », la limite de cinq pages dite, `unplaced` dit (FR-016, FR-018, FR-019 ; maquette ED-8)
- [X] T074 [US1] Écrire `frontend/panel/src/create/proposal.ts` : la vue de la proposition, ses choix « Annuler » et « Valider » (`screens/create`) ; rien n'est envoyé avant « Valider ». Le troisième choix de FR-016, « Retoucher d'abord », est ajouté par le lot 7, qui sait éditer un brouillon (FR-016)
- [X] T075 [P] [US1] Écrire les phrases de raison : un texte par code de [data-model.md](./data-model.md), en français et en anglais (`editor_reason_*`) ; aucun texte ne vient du serveur (FR-057)
- [X] T076 [P] [US1] Tester qu'aucun écran n'est écrit, et qu'aucun panneau ne voit la proposition, avant « Valider » (FR-016, SC-004)
- [X] T077 Mesurer l'affichage de la proposition d'une pièce de douze appareils (SC-002) et le poids de l'éditeur — côté page seulement (de 17 à 99 ms dans Chrome, faux serveur) ; le serveur a été mesuré au lot 3 ; le bout en bout sur un vrai Home Assistant reste à faire (R40)
- [ ] T078 Regarder (quickstart.md, lot 6) : toutes les lignes, avec et sans enregistreur, `--large-room` — **laissée ouverte** (elle demande le Home Assistant d'essai partagé pour le vrai `--large-room`, l'absence réelle d'enregistreur et le mur qui voit l'écran créé) ; ce qui a été vu sans Home Assistant (l'éditeur construit, chargé dans une page d'essai avec un faux `hass`) est dit dans R40 — **T175, 2026-12-22 :** vu : créer depuis une pièce (Cuisine, 17 appareils : la proposition en 57 ms depuis le clic), « Annuler » qui ne crée rien, « Valider » qui crée l'écran et le mur qui le propose, la cave « 0 appareil » avec « Générer » grisé ; **non fait** : `--large-room` et l'absence réelle d'enregistreur. Laissée ouverte.

---

## Lot 7 : Retoucher la grille

**Objectif** : ouvrir un écran, voir les appareils de la pièce, l'aperçu en taille réelle, régler un carreau, ajouter, retirer, déplacer ; tout s'enregistre, le mur suit, deux administrateurs ne s'écrasent pas.

**Dépend de** : 4, 5. **Histoires** : 2. **Recoupe** : textes, `create/proposal.ts` (une ligne).

**Test indépendant** : le scénario de l'histoire 2, de bout en bout, regardé sur le mur.

**Visible à la fin** : l'éditeur est utilisable. Si la pull request dépasse ce qu'on relit en une fois, la couper à la tâche marquée « coupure » : 7a (jusqu'à la sélection, la taille, l'ajout et le retrait), 7b (le glisser, le clavier, le brouillon, « Voir sur le panneau »).

- [X] T079 [P] [US2] Tester `frontend/panel/test/place.test.ts` : les quatre cas de FR-027 (place libre, échange de même taille, refus d'une autre taille ou à cheval, passage à une autre page s'il y reste de la place) sur toutes les tailles et positions ; la grille jamais dépassée, jamais deux carreaux sur une place (SC-007 ; maquette ED-6)
- [X] T080 [US2] Écrire `frontend/panel/src/place.ts`, fonction pure : places libres, première place libre d'une taille, déplacement, échange, tailles permises selon les places voisines et la table des domaines, raison d'une taille grisée (FR-026 à FR-030)
- [X] T081 [P] [US2] Tester l'écran ouvert : trois zones, la liste des appareils (« Sur cette page », « Sur une autre page », « Pas encore placés », leur nombre, la recherche sans accents, le repère « Nouveau » de quatorze jours, une longue liste découpée par tranches de 50), le message « Glisse une cellule pour la déplacer, clique pour la régler » (FR-023 ; maquette ED-3)
- [X] T082 [US2] Écrire `frontend/panel/src/screen/` : la vue d'un écran, la liste de gauche, la recherche (`frontend/shared/src/search.ts`), l'indicateur d'enregistrement, le retour
- [X] T083 [P] [US2] Tester l'aperçu : 480 × 480 px, mis à l'échelle quand la place manque, l'état réel des appareils, l'interrupteur « Clair / Sombre » qui ne change pas le mode de l'écran, « automatique » part sur le mode du moment, un appareil injoignable grisé, les points de pages (FR-024 ; SC-009)
- [X] T084 [US2] Écrire `frontend/panel/src/screen/preview.ts` : `zellige-page` en lecture seule, couche de sélection par-dessus ; toucher une jauge ou un rond d'icône sélectionne et ne commande rien (FR-002, SC-005)
- [X] T085 [P] [US2] Tester les réglages d'un carreau : nom d'appareil, identifiant, nom affiché (vide = nom de Home Assistant), tailles possibles avec ce que chacune fait « dans les mots de son domaine », la phrase de l'appui long qui ne promet pas un plein écran à un domaine qui n'en a pas, « Retirer de la page » (FR-025 ; maquette ED-3)
- [X] T086 [US2] Écrire `frontend/panel/src/screen/tile-settings.ts` et `frontend/panel/src/pickers/size.ts` : le choix de taille, grisé avec la raison quand les places voisines ne sont pas libres, sans rien déplacer (FR-026)
- [X] T087 [P] [US2] Tester le sélecteur d'icône : les icônes du style choisi, la recherche, l'icône de départ indiquée, « Annuler » et « Choisir », une icône choisie qui reste valable si le style change, le repli sur celle de Zellige (FR-031 ; maquette ED-12)
- [X] T088 [US2] Écrire `frontend/panel/src/pickers/icon.ts` d'après `frontend/shared/icons/` et `zellige/icons/get` pour le style de Home Assistant
- [X] T089 [P] [US2] Tester l'ajout : « + » pose à la première place libre dans la taille proposée ; page pleine → la fenêtre « Salon 1 est pleine » et ses trois choix (autre page, réduire un carreau en disant ce qui se perd, nouvelle page) ; un appareil jamais posé deux fois sur les pages d'un écran (FR-028, FR-030 ; maquette ED-7)
- [X] T090 [US2] Écrire l'ajout et la fenêtre « page pleine » dans `frontend/panel/src/screen/add.ts`
- [X] T091 [P] [US2] Tester le retrait : l'appareil retourne dans « Pas encore placés » et l'annulation tient 10 secondes, puis disparaît (FR-029)
- [X] T092 [US2] Écrire le retrait et l'annulation dans `frontend/panel/src/screen/remove.ts`
- [X] T093 [US2] Brancher chaque geste sur `saving.ts` : l'écran entier part d'un bloc (échange, changement de page), l'indicateur dit « Enregistré », le mur suit (FR-003 à FR-005 ; SC-003) ; **coupure possible : fin de 7a**
- [X] T094 [P] [US2] Tester `frontend/panel/test/drag.test.ts` : à la souris, le glissé commence après 4 px ; au doigt, après 450 ms sans bouger de plus de 8 px, avant quoi la page défile ; une fois armé le défilement s'arrête ; Échap annule ; la place visée s'annonce et la règle de droite rappelle les quatre cas (FR-027, FR-056 ; research.md, R17)
- [X] T095 [US2] Écrire `frontend/panel/src/drag.ts` sur les événements « pointer », sans glisser-déposer HTML ni dépendance (research.md, R17, R23)
- [X] T096 [P] [US2] Tester `frontend/panel/test/keys.test.ts` : Tab jusqu'à un carreau, M ou « Déplacer », flèches, Entrée, Échap, annonces `aria-live`, un nom lisible par commande, zones de toucher de 44 px sur téléphone (FR-056)
- [X] T097 [US2] Écrire `frontend/panel/src/keys.ts` et le bouton « Déplacer vers… » du réglage d'un carreau
- [X] T098 [P] [US2] Tester qu'aucun fichier de `frontend/panel/src/` n'appelle `callService` (garde de FR-002) : `frontend/panel/test/no-service.test.ts` lit les sources
- [X] T099 [US2] Écrire le brouillon : ajouter « Retoucher d'abord » à la proposition du lot 6 (`create/proposal.ts`, une ligne ; le bouton se rebase sur celui des lots 6 et 7 qui fusionne en second), qui ouvre l'éditeur sur le brouillon de `store/draft.ts`, rien n'est envoyé, quitter demande une confirmation, « Valider » envoie par `screens/create` (FR-016, FR-017)
- [X] T100 [P] [US2] Écrire « Voir sur le panneau » : `window.open('/zellige_wall/<id>')` à 480 × 480 par `frontend/shared/src/parent.ts` (research.md, R15)
- [X] T101 [P] [US2] Tester qu'ouvrir chaque écran d'exemple de `script/example_screens.json` puis le quitter n'écrit rien, qu'un geste n'envoie que l'écran touché, et que cet écran garde les champs que l'éditeur ne montre pas (FR-059)
- [X] T102 [P] [US2] Tester deux administrateurs : l'un enregistre, l'autre voit le bandeau et n'écrase rien, même avec l'abonnement seul (FR-007)
- [X] T103 [P] [US2] Écrire les textes `editor_screen_*`, `editor_tile_*`, `editor_pickers_*`, `editor_drag_*`
- [X] T104 Mesurer le poids (script de l'éditeur, alerte à 90 ko) et l'enregistrement de bout en bout (SC-003) ; ajouter les éléments internes à `contracts/names.md` — **Vu dans le Home Assistant de développement (T175, 2026-12-22) :** SC-003 de bout en bout, mesuré avec un éditeur dans un onglet et un mur dans un autre, sur la même machine : « Enregistré » revient en 6 à 54 ms (limite 1 s), le mur suit 3 à 6 ms après le clic (limite 2 s) ; les chiffres sont dans « Mesures » de [quickstart.md](./quickstart.md). Le poids avait déjà été mesuré (R50).
- [ ] T105 Regarder (quickstart.md, lot 7) : toutes les lignes, souris et clavier, mur à côté — **Reste ouvert** : l'éditeur construit a été regardé à la souris et au clavier sur 127.0.0.1 avec un faux Home Assistant (R50), mais pas avec le mur d'un vrai Home Assistant à côté : c'est T175 — **T175, 2026-12-22 :** vu, avec le mur d'un vrai Home Assistant à côté : toucher sans que rien ne bouge, changer la taille, glisser sur une place libre, le clavier (M, flèche, Entrée, avec l'annonce), « + » sur un appareil, la fenêtre « page pleine » et ses trois choix, « Retirer de la page » puis « Annuler », vider le nom affiché, deux fenêtres d'administrateur (« Cet écran a changé ailleurs », rien d'écrasé), « Retoucher d'abord », « Voir sur le panneau ». **Non vu** : l'échange et le refus d'un glisser sur un autre carreau, glisser sur l'onglet d'une autre page, `--unreadable`. Laissée ouverte.
- [ ] T106 (panneau) Essayer le glissé d'un carreau au doigt sur un vrai téléphone, page qui défile comprise : à noter à la fin de ce lot, jamais dit « fait » avant

**★ L'éditeur est utilisable ici.** Les histoires 1 et 2 sont faites : une personne crée l'écran d'une pièce, le retouche, le voit sur le mur.

---

## Lot 8 : Pages et page « Maison »

**Objectif** : ajouter, retirer et ordonner les pages d'un écran ; poser des pièces, des scènes et « Tout éteindre » sur la page « Maison », commune ou propre.

**Dépend de** : 7. **Histoires** : 4. **Recoupe** : aucun avec 9, 11, 13 (`frontend/panel/src/screen/pages/` et `.../home/`).

**Test indépendant** : le scénario de l'histoire 4.

**Visible à la fin** : les onglets de pages, l'onglet « Maison » avec ses deux modes.

- [X] T107 [P] [US4] Tester `frontend/panel/test/pages.test.ts` : « + Page » jusqu'à cinq puis grisé avec la raison, suppression avec confirmation donnant le nombre de carreaux, ses appareils retournent dans « Pas encore placés », la dernière page ne se supprime pas, l'ordre par glisser d'onglet et au clavier (FR-036)
- [X] T108 [US4] Écrire `frontend/panel/src/screen/pages/` : onglets, ajout, suppression, ordre
- [X] T109 [P] [US4] Tester la page « Maison » : « Pièces et scènes » (« Sur cette page », « Masquée sur cet écran », « Pas encore placées »), pièces petites ou moyennes seulement, la mention « Une cellule de pièce ouvre la page de cette pièce », une pièce sans écran « Sans écran » non posable avec « Créer son écran », la page pleine refusée avec sa phrase, la météo choisie (FR-037, FR-038 ; maquette ED-9)
- [X] T110 [US4] Écrire `frontend/panel/src/screen/home/` : la liste, la page, la météo, par `screens/save` quand elle est propre et `home/save` quand elle est commune
- [X] T111 [P] [US4] Tester « Commune » et « Propre à cet écran » : la phrase et la liste « Affichée sur » ; le passage à « propre » copie la commune ; le retour demande une confirmation et perd la page propre ; les réglages disent « N autres écrans » (FR-039 ; l'en-tête de la page est celui du mur, R130)
- [X] T112 [US4] Brancher les choix commune/propre, la confirmation et l'en-tête de la page « Maison »
- [X] T113 [P] [US4] Dire dans les réglages d'un carreau « Tout éteindre » ce qu'il éteint : toute la maison sur la page « Maison », la pièce ailleurs (FR-035)
- [X] T114 Mesurer le poids ; mettre à jour `contracts/names.md`
- [ ] T115 Regarder (quickstart.md, lot 8) — **laissée ouverte** (elle demande le Home Assistant d'essai partagé, qu'on ne touche pas) ; ce qui a pu être vu dans un navigateur sur l'éditeur construit, sans Home Assistant, est dit en R80 — **T175, 2026-12-22 :** vu : « + Page » jusqu'à cinq (grisé avec « 5 pages au plus. »), supprimer une page de 9 cellules (confirmation qui dit le nombre), la dernière page qui ne se supprime pas, glisser un onglet (l'ordre des pages change et se rétablit), la page « Maison » (« Sur cette page », « Masquée sur cet écran », « Pas encore placées »), « Maison » pleine qui refuse l'ajout avec la phrase ; **non vu** : « Propre à cet écran » puis « Commune ». Laissée ouverte.

---

## Lot 9 : Réglages d'un écran, dupliquer, régénérer, supprimer

**Objectif** : régler le nom, la pièce, le mode, la veille, le rappel des lumières, l'en-tête ; dupliquer, régénérer depuis la pièce, supprimer en disant ce qui se perd.

**Dépend de** : 6, 7. **Histoires** : 3 (scénarios 3 à 7), 5. **Recoupe** : aucun avec 8, 11, 13 (`frontend/panel/src/settings/`).

**Test indépendant** : les scénarios des histoires 3 et 5.

**Visible à la fin** : le panneau « Réglages » d'un écran et ses trois actions.

- [X] T116 [P] [US5] Tester `frontend/panel/test/settings.test.ts` : le mode (clair, sombre, auto, sans choix de thème), la veille (30 s, 1 min, 5 min, « Jamais », « Personnalisé » gardé tel quel), « Rappeler les lumières allumées », l'en-tête (température, humidité, troisième mesure parmi les capteurs de la pièce d'abord, chaque choix peut rester vide, batterie et signal jamais proposés), nom unique de 1 à 100 caractères, changer de pièce ne déplace aucun carreau (FR-040 à FR-042 ; maquette ED-5)
- [X] T117 [US5] Écrire `frontend/panel/src/settings/` : le panneau de réglages, enregistré sans bouton
- [X] T118 [P] [US3] Tester la suppression : la confirmation dit ce qui est perdu et ce qui ne l'est pas, rien n'est supprimé avant « Supprimer l'écran », ses carreaux de la page « Maison » commune et des pages propres sont retirés, un panneau qui le montrait revient à l'écran d'attente (FR-022 ; maquette ED-12) — le retour du panneau est le comportement du mur (lots 2 et 4, `wall/test/route.test.ts`) ; vu en essai avec un faux Home Assistant, il revient au choix d'un écran quand il en reste d'autres (R90)
- [X] T119 [US3] Écrire `frontend/panel/src/settings/delete.ts` (`screens/delete`)
- [X] T120 [P] [US3] Tester « Dupliquer l'écran » : « Salon (copie) » proposé, nom unique, mêmes pages, carreaux, mesures, mode et veille, sans panneau (FR-021)
- [X] T121 [US3] Écrire `frontend/panel/src/settings/duplicate.ts` (`screens/create`)
- [X] T122 [P] [US3] Tester « Régénérer depuis la pièce » : proposition d'abord, validée elle remplace seulement le contenu des pages, nom, pièce, mode, veille, en-tête et page « Maison » inchangés, « Annuler » laisse l'écran tel quel, absent pour un écran sans pièce (FR-020)
- [X] T123 [US3] Écrire `frontend/panel/src/settings/regenerate.ts` : la proposition du lot 6, appliquée par `screens/save`
- [X] T124 [P] [US5] Écrire les textes `editor_settings_*`, `editor_delete_*`, `editor_regenerate_*`
- [ ] T125 Mesurer le poids ; regarder (quickstart.md, lot 9) — **Reste ouvert** : le poids est mesuré (R90) ; le regarder est fait sur une copie construite servie sur 127.0.0.1 avec un faux Home Assistant (R90), mais pas sur le Home Assistant de développement : l'essai « supprimer l'écran, le panneau qui le montrait revient à l'écran d'attente » et la suite des essais sur un vrai mur demandent l'instance partagée — **T175, 2026-12-22 :** vu : dupliquer (« Cuisine (copie) », sans panneau), « Régénérer depuis la pièce » puis « Annuler » (le Salon n'a pas changé), supprimer (la confirmation dit ce qui est perdu, et le panneau qui le montrait revient aussitôt à « Choisis un écran »), le mode et la veille qui suivent sur le mur ; **non vu** : « Régénérer » puis « Valider » et une veille de 90 s (« Personnalisé »). Laissée ouverte.

---

## Lot 10 : Réglages de l'installation

**Objectif** : choisir la couleur de Citron et le style d'icônes pour tout le mur.

**Dépend de** : 5. **Histoires** : 6. **Recoupe** : textes.

**Test indépendant** : le scénario de l'histoire 6, mur à côté.

**Visible à la fin** : la page « Réglages de l'installation », ouverte depuis la liste.

- [ ] T126 (mainteneur) Choisir la liste d'environ huit couleurs. **Valeur par défaut du plan** (à confirmer) : `#FFE14D` (le jaune de départ, en premier), `#FFB020`, `#FF7A59`, `#F2557A`, `#9B6BFF`, `#4C8DFF`, `#2BB5A0`, `#6CC04A`. Le lot 10 a pris cette valeur dans `frontend/shared/src/theme/palette.ts` en attendant : la tâche reste ouverte jusqu'au choix du mainteneur (R60)
- [X] T127 [P] [US6] Tester `frontend/panel/test/installation.test.ts` : la liste (le jaune d'abord) et le choix libre `#RRGGBB`, l'aperçu d'un écran d'exemple clair et sombre, le texte posé dessus noir ou blanc à 4,5 pour 1 au moins, l'avertissement pour une couleur très claire ou très foncée qui reste permise, « revenir à l'origine », le style « Zellige » ou « Home Assistant » avec un exemple, le repli d'une icône sans équivalent (FR-043 à FR-045)
- [X] T128 [US6] Écrire `frontend/panel/src/installation/` : la page, avec la phrase qui dit que ces deux choix valent pour tous les écrans ; l'aperçu est un `zellige-page` en lecture seule avec la couleur choisie, avant enregistrement ; enregistrement par `settings/save`
- [X] T129 [P] [US6] Écrire la liste de couleurs dans `frontend/shared/src/theme/palette.ts` (valeurs seulement ; les noms vont aux textes) et les textes `editor_installation_*`
- [X] T130 Vérifier que tous les murs ouverts suivent sans rechargement (FR-045) ; mesurer le poids ; regarder (quickstart.md, lot 10)
- [ ] T131 (panneau) Regarder la lisibilité du texte sur chaque couleur de la liste, sur un vrai panneau

---

## Lot 11 : Scènes, actions, appareils d'ailleurs, écran vide

**Objectif** : créer un écran vide, ajouter une scène, une action, « Tout éteindre » ou un appareil d'une autre pièce.

**Dépend de** : 7. **Histoires** : 7. **Recoupe** : aucun avec 8, 9, 13 (`frontend/panel/src/pickers/`).

**Test indépendant** : le scénario de l'histoire 7.

**Visible à la fin** : « Écran vide », « Scène ou action », « Appareils d'autres pièces ».

- [X] T132 [P] [US7] Tester `frontend/panel/test/empty-screen.test.ts` : un nom et au besoin une pièce, une page vide, sans pièce « Appareils d'autres pièces » sert de liste (FR-014)
- [X] T133 [US7] Écrire l'écran vide dans `frontend/panel/src/create/empty.ts` (`screens/create`)
- [X] T134 [P] [US7] Tester le choix « Scène ou action » : deux onglets, recherche, nom, pièce, « + », « Déjà sur Salon 1 » marqué et non reposable, « Tout éteindre » seulement avec une pièce ou sur la page « Maison » (FR-033, FR-035 ; maquette ED-12)
- [X] T135 [US7] Écrire `frontend/panel/src/pickers/scene-action.ts`
- [X] T136 [P] [US7] Tester « Appareils d'autres pièces » : niveaux 1 et 2 avec leur pièce, jamais le niveau 3, un domaine sans carreau jamais, un appareil déjà posé → l'éditeur le dit et propose de le montrer (FR-034, FR-030, FR-032)
- [X] T137 [US7] Écrire `frontend/panel/src/pickers/device.ts`
- [X] T138 [P] [US7] Écrire les textes `editor_pick_*`, `editor_empty_*`
- [X] T139 Mesurer le poids ; regarder (quickstart.md, lot 11)

---

## Lot 12 : Panneaux et présence

**Objectif** : le mur se signale ; l'éditeur dit si un panneau est là, et guide pour en brancher un.

**Dépend de** : 4, 5. **Histoires** : 8. **Recoupe** : `websocket/__init__.py`, textes, `frontend/wall/src/zellige-wall.ts` (une ligne).

**Test indépendant** : le scénario de l'histoire 8, avec un second navigateur.

**Visible à la fin** : le guide « Brancher un panneau » ; « En ligne », « Hors ligne », « Aucun panneau » sur la liste et dans les réglages.

- [X] T140 [P] [US8] Tester `tests/test_memory.py` : `zellige.editor` survit au rechargement, s'efface à la suppression de l'entrée (A-13, A-14), écrit en différé (A-19), un panneau muet depuis 90 jours est oublié, les panneaux survivent à un redémarrage (SC-008) ; les marques de suggestion arrivent au lot 13
- [X] T141 [US8] Écrire `custom_components/zellige/memory.py` : le `Store` `zellige.editor`, version 1.1, gardé dans `hass.data` sous une `HassKey` ; l'effacer dans `async_remove_entry` ; les champs de `data-model.md`, « Panneau » (`id` de 16 à 32 caractères `a-z0-9`, `number`, `name` de 1 à 40 caractères ou `null`, `screen_id` ou `null`, `seen_at`), au plus 50 panneaux (research.md, R6)
- [X] T142 [P] [US8] Tester `tests/test_websocket_panels.py` : un compte sans droits peut se signaler, valide la forme de l'identifiant, limite à 50 panneaux (`limit_reached`), ignore un signal de moins de 5 s, range un écran inconnu comme `null`, ne garde que l'identifiant, l'écran et l'heure ; `subscribe`, `rename`, `forget` réservés aux administrateurs ; un panneau oublié qui se signale repart avec un nouveau numéro (research.md, R14)
- [X] T143 [US8] Écrire `websocket/panels_ping.py`, `panels_subscribe.py`, `panels_rename.py`, `panels_forget.py` ; enregistrer ; diagnostic : le nombre de panneaux seulement
- [X] T144 [P] [US8] Écrire les jumeaux TypeScript `frontend/shared/src/websocket/panels-*.ts`
- [X] T145 [P] [US8] Tester `frontend/wall/test/presence.test.ts` : le signal au démarrage, à chaque changement d'écran et toutes les 30 s y compris en veille ; rien sans connexion, rien pour un mur ouvert par adresse, silence sur échec, l'identifiant tiré au hasard et gardé dans `zellige.wall.panel` (contracts/wall.md, 4)
- [X] T146 [US8] Écrire `frontend/wall/src/presence.ts` et le démarrer depuis `zellige-wall.ts`
- [X] T147 [P] [US8] Tester le guide `frontend/panel/test/panels.test.ts` : les quatre étapes, l'étape du compte qui dit s'il existe un compte sans droits (`accounts/summary`) et renvoie vers les personnes de Home Assistant sinon, l'adresse unique du mur avec « Copier », l'attente qui nomme l'écran du panneau sans rechargement, « Plus tard » ; le nom « Panneau 1 » proposé et renommable (FR-046, FR-048 ; maquette ED-10)
- [X] T148 [US8] Écrire `frontend/panel/src/panels/` : le guide, la présence « En ligne · vu il y a 12 s », « Hors ligne depuis 2 h », « Aucun panneau », « 2 panneaux en ligne », calculés avec `now` du serveur (FR-047)
- [X] T149 [US8] Montrer la présence sur la carte de la liste (`frontend/panel/src/list/`) et dans les réglages d'un écran (`frontend/panel/src/settings/`, une ligne ; le lot 9 ou le lot 12, celui qui fusionne en second, l'ajoute) (FR-047) — la carte de la liste dit l'état du panneau (lot 12) ; la ligne des réglages d'un écran est posée par le lot 9 (`zellige-ed-presence` avec `.panels`, `.localize`, `.screenId`, et « Brancher un panneau » dessous : R90)
- [X] T150 [P] [US8] Écrire les textes `editor_panels_*`
- [X] T151 Mesurer le poids ; ajouter les noms à `contracts/names.md` ; regarder (quickstart.md, lot 12) — **Vu dans le Home Assistant de développement (T175, 2026-12-22) :** le guide « Brancher un panneau » en quatre étapes (le compte sans droits est dit, l'étape 4 nomme l'écran du panneau sans rechargement), « Panneau 1 » renommé, « En ligne · vu il y a N s » sur la carte et dans les réglages de l'écran, « 2 panneaux en ligne » avec deux murs sur le même écran, « Hors ligne depuis 2 min » 116 s après le départ du mur, « Oublier » (le panneau revient au signal suivant, sous un autre numéro), un mur ouvert par adresse qui n'envoie jamais de signal. Le nom d'un panneau est écrit avec 60 s de retard (R150).
- [ ] T152 (panneau) Essayer sur une vraie tablette : le signal, la coupure, le rechargement en veille après une mise à jour

---

## Lot 13 : Suggestions

**Objectif** : l'éditeur signale un appareil arrivé, un appareil qui ne répond plus, un appareil parti, et retient « Ignorer » et « Garder » ; aucun écran ne change tout seul.

**Dépend de** : 7, 12. **Histoires** : 9. **Recoupe** : `memory.py` (lot 12), `websocket/__init__.py`, textes.

**Test indépendant** : le scénario de l'histoire 9, en regardant qu'aucun carreau ne bouge.

**Visible à la fin** : la bannière « N suggestions pour cet écran », le panneau de suggestions, le compte sur la liste.

- [X] T153 [P] [US9] Tester `tests/test_suggestions.py` : un appareil arrivé dans la pièce et absent de l'écran ; un carreau injoignable depuis plus de trois jours (début de la panne par l'historique, repli sur `last_changed`) ; un carreau sorti de la pièce ou disparu ; pas de `new_device` pour un écran sans pièce ; une suggestion disparaît quand la situation se résout ; une marque disparaît avec sa situation ; un appareil « gardé » ne revient que s'il répond puis retombe ; une marque d'un écran supprimé est oubliée au chargement ; les marques survivent à un redémarrage (SC-008) ; **aucune suggestion ne change un écran** (FR-006, FR-049 à FR-052, FR-059 ; SC-004)
- [X] T154 [US9] Écrire `custom_components/zellige/suggestions.py` (regroupé sur 2 s, hors de la boucle pour l'historique, A-31)
- [X] T155 [P] [US9] Tester `tests/test_websocket_suggestions.py` : `subscribe`, `ignore`, `restore` (répéter ne change rien), `not_found`, administrateurs seulement, les marques ne montent aucun `rev` (research.md, R6, R13)
- [X] T156 [US9] Écrire `websocket/suggestions_subscribe.py`, `suggestions_ignore.py`, `suggestions_restore.py` et les marques dans `memory.py` (`data-model.md`, « Suggestion retenue » : `kind`, `entity_id`, `marked_at`, `since`) ; enregistrer
- [X] T157 [P] [US9] Écrire les jumeaux TypeScript `frontend/shared/src/websocket/suggestions-*.ts`
- [X] T158 [P] [US9] Tester `frontend/panel/test/suggestions.test.ts` : la bannière et le même compte sur la liste ; les cartes avec « Ajouter », « Autre taille », « Ignorer » et la place visée en pointillés dans l'aperçu ; « Retirer de la page » ou « Garder » ; « N suggestions ignorées » et leur reprise ; « Ajouter » sans place libre ouvre la fenêtre « page pleine » (FR-050 ; maquettes ED-3, ED-4)
- [X] T159 [US9] Écrire `frontend/panel/src/suggestions/` ; montrer le compte, ou « Rien à signaler », sur la carte de la liste (`frontend/panel/src/list/`) et le filtre « Avec suggestions » (FR-009, FR-010, FR-052)
- [X] T160 [P] [US9] Écrire les textes `editor_suggestions_*`
- [ ] T161 Mesurer le poids ; ajouter les noms à `contracts/names.md` ; regarder (quickstart.md, lot 13, avec l'heure du Home Assistant d'essai avancée de trois jours) — **Reste ouvert** : le poids est mesuré (R110), les noms sont ajoutés, et le panneau de suggestions est regardé sur une copie construite servie sur 127.0.0.1 avec un faux Home Assistant ; reste l'essai du quickstart avec le Home Assistant d'essai partagé (avancer l'heure de trois jours, rendre un vrai appareil injoignable), qu'on ne touche pas — **T175, 2026-12-22 :** vu : trois sortes de suggestions (nouveau, injoignable depuis 4 et 6 jours, parti de la pièce), « Ajouter », « Autre taille », « Ignorer », « Garder », « Retirer de la page » puis « Annuler », « Reprendre en compte », les mêmes nombres sur la liste, le bandeau et la barre du téléphone, et aucun `call_service` envoyé par l'éditeur (0 sur 186 messages) ; les marques « Ignorer » et « Garder » ont survécu au redémarrage. **Non fait** : ajouter une vraie lumière à la pièce, avancer l'heure de trois jours, l'appareil ignoré qui revient joignable puis retombe. Laissée ouverte.

---

## Lot 14 : Téléphone, fenêtre étroite, accessibilité

**Objectif** : les mêmes fonctions sur un téléphone, dans une petite fenêtre, en thème sombre, au clavier et au lecteur d'écran.

**Dépend de** : 8, 9, 10, 11, 13 (12 par 13). **Histoires** : 10. **Recoupe** : toutes les vues : ce lot passe seul.

**Test indépendant** : les histoires 1, 2 et 4 à 360 px, 390 px et 800 px, sans défilement horizontal.

**Visible à la fin** : l'éditeur sur téléphone.

- [X] T162 [P] [US10] Tester `frontend/panel/test/phone.test.ts` : cartes empilées, barre du bas (« Page », « Appareils » et son nombre, « Suggestions » et son nombre, « Réglages »), feuille du carreau (nom, taille avec sa phrase, « Retirer »), appui long qui déplace avec les mêmes règles, nom et icône dans la feuille, le compte des suggestions sur la barre, bascule à la disposition du téléphone quand les trois colonnes ne tiennent plus ; les histoires 1, 2 et 4 à 360 px, au doigt, sans défilement horizontal (FR-052, FR-054 ; SC-010 ; maquettes ED-14, ED-15)
- [X] T163 [US10] Écrire `frontend/panel/src/phone/` et les styles adaptatifs des vues
- [X] T164 [P] [US10] Tester le contraste de lecture de 4,5 pour 1 sur toutes les paires de jetons en clair et en sombre, et le thème sombre de Home Assistant ; l'interrupteur de l'aperçu continue de dire le mode de l'écran (FR-055 ; maquette ED-13)
- [X] T165 [P] [US10] Tester sous `prefers-reduced-motion` : rien ne s'anime ; chaque commande a un nom et un état lisibles ; chaque glissé a son alternative ; aucune zone de toucher de moins de 44 px sur téléphone (FR-056, B-35)
- [X] T166 [P] [US10] Tester les 33 domaines dans la liste, l'aperçu et le sélecteur de taille en français et en anglais, en clair et en sombre : aucun texte tronqué, aucune clé brute, aucun message technique (SC-011, SC-012 ; research.md, R24)
- [X] T167 Mesurer le poids de l'éditeur : le script reste sous 160 ko, avec l'alerte à 144 ko (le texte d'origine disait « sous 100 ko » : la limite a été relevée avec le mainteneur, R3) ; sinon s'arrêter et demander. Mesuré : 98 427 → 102 416 octets (+3 989), R120
- [X] T168 Regarder à 390, 360 et 800 px (quickstart.md, lot 14)
- [ ] T169 (panneau) Essayer sur un vrai téléphone : le glissé au doigt, le poids, la lisibilité ; noter les écarts

---

## Lot 15 : Vérification et finitions

**Objectif** : tout dérouler, écrire ce qu'on a mesuré, dire honnêtement ce qui reste à faire, mettre le dépôt à jour.

**Dépend de** : 1 à 14. **Histoires** : toutes. **Recoupe** : aucun.

**Test indépendant** : tout le guide de [quickstart.md](./quickstart.md), en clair et en sombre.

**Visible à la fin** : un éditeur complet pour les histoires 1 à 10.

- [X] T170 [P] Mesurer : poids de l'éditeur et du mur, SC-002, SC-003, SC-012, SC-013 (vingt écrans, cinq cents appareils) ; noter les chiffres et la date dans `specs/003-editor/quickstart.md`, « Mesures » — fait le 2026-12-22 pour tout ce qui se mesure sans Home Assistant ; **SC-003** (le suivi du mur) ne se mesure pas sans un vrai Home Assistant et un mur à côté : il est repris en T175, et « Mesures » dit ce qui n'est pas mesuré
- [X] T171 [P] Vérifier que les deux langues ont les mêmes clés `editor_` et qu'aucune n'est brute à l'écran (`tests/test_repository.py`, `frontend/shared/`) — les trois tests existants couvrent les clés (R130) ; `frontend/panel/test/every-view-text.test.ts` parcourt maintenant toutes les vues dans les deux langues
- [X] T172 [P] Vérifier que les quinze maquettes sont couvertes (SC-014) en relisant [maquettes.md](./maquettes.md) contre ce qui est écrit — fait le 2026-12-22 : « Relecture du lot 15 » de [maquettes.md](./maquettes.md) ; quatre oublis corrigés (ED-3, ED-6, ED-8, ED-9), les décisions et les différences de mots sont écrites
- [X] T173 [P] Mettre à jour `README.md` : l'éditeur, l'adresse du mur, le navigateur qu'il demande (Chrome 100 ou plus), et le retour à une version sans éditeur qui n'est pas pris en charge (la restauration d'une sauvegarde) — fait ; les mentions « En construction », « Aucune version n'est encore publiée » et la version minimale ne sont pas touchées : elles changent avec la première release, sur l'accord du mainteneur (`docs/publier-une-version.md`)
- [X] T174 [P] Mettre à jour `AGENTS.md` : « Où est quoi », « Commandes », ce qui est fait ; passer `specs/003-editor/spec.md` à « Implemented » — fait, avec ses exceptions écrites dans l'état de la spécification : le lot 16 et les essais T175 à T179
- [ ] T175 Dérouler tout [quickstart.md](./quickstart.md) dans le Home Assistant de développement, en clair et en sombre, mur à côté, **avec un redémarrage de Home Assistant** au milieu : chaque écran, chaque réglage et chaque « Ignorer » sont retrouvés à l'identique (SC-008, FR-059) ; **mesurer SC-003** (le mur suit en moins de 2 s) ; reprendre T017, T031, T046, T054, T055, T070, T078, T104, T105, T115, T125, T151 et T161 — **laissée ouverte** : elle demande le Home Assistant de développement partagé, qu'aucun lot n'a touché ; le déroulé et les gestes sont dans le rapport du lot 15 — **T175, 2026-12-22 :** **partielle, non cochée.** Vu avec un redémarrage de Home Assistant au milieu (de `cb123cc` à `9eb2298`) : les cinq écrans que la personne n'a pas modifiés, la page « Maison », les marques « Ignorer » et « Garder », le panneau et son nom, et le fichier en 1.2 sont retrouvés à l'identique ; le mur retrouve seul son écran, après le redémarrage à chaud et après un rechargement à froid (SC-008, FR-059). Pas comparable : le Salon et la couleur de l'installation, modifiés dans l'éditeur par la personne pendant ce temps. SC-003 est mesuré (T104). Non fait : `--legacy` et `--unreadable`, la plupart des lignes « Regarder » des lots non cités ci-dessus, les largeurs de 360 et 390 px en clair, l'essai avec le système en « réduire les animations ». Le détail est en R150 et dans « Mesures » de [quickstart.md](./quickstart.md).
- [ ] T176 (mainteneur) Faire essayer à une personne qui n'a jamais vu l'éditeur : créer l'écran d'une pièce et le voir sur le mur, sans explication, en moins de 3 minutes ; noter le temps et ce qui l'a arrêtée (SC-001)
- [ ] T177 (mainteneur) Relire le texte des libellés des maquettes, la liste de couleurs choisie, et décider de la publication
- [ ] T178 (mainteneur) Installer l'archive d'une release d'essai par HACS dans son propre Home Assistant, y créer ses écrans et reprendre « Regarder » en entier
- [ ] T179 (panneau) Essayer sur un vrai panneau et un vrai téléphone : entourage du mur, glissé au doigt, poids, présence réelle, ressorts ; noter dans `docs/architecture/questions-ouvertes.md` ce qui change les décisions « Navigateurs visés » et « Module ou iframe »

---

## Lot 16 : L'écran comme appareil (histoire 11)

**Objectif** : chaque écran apparaît comme un appareil de Home Assistant, avec trois entités qui disent la vérité sur ce qu'un panneau sait faire.

**Dépend de** : 9, 12, et de la **confirmation du mainteneur**. **Histoires** : 11. **Recoupe** : aucun lot (il passe après le 15) ; **il se publie ou non sans toucher aux autres**.

**Test indépendant** : créer un écran, voir l'appareil et ses trois entités, le renommer, le supprimer ; sans écran, ni appareil ni entité.

**Visible à la fin** : l'appareil « Écran Salon » dans Home Assistant et son bloc dans les réglages de l'écran.

- [x] T180 (mainteneur) Confirmer l'histoire 11 et le contenu des trois entités (research.md, R21) : « Page affichée » et « Veille » en lecture seule d'après le panneau, « Luminosité » comme un niveau d'assombrissement que le mur dessine, pas la luminosité du matériel. **Sans cette confirmation, ce lot n'est pas commencé et rien ne le réclame.** Confirmé le 2026-12-22.
- [x] T181 Modifier `AGENTS.md` : la ligne « Entités propres » passe de « aucune » à « un appareil par écran, trois entités » (Décidé, date du jour), avec les pages de documentation citées ; ajouter la ligne au cadre technique (A-12, A-13) ; **c'est la seule modification d'`AGENTS.md` de ce lot**, dans la même pull request que le code
- [x] T182 [P] Tester `tests/test_devices.py` (FR-053) : un appareil par écran (`identifiers` `{(zellige, <id>)}`, `DeviceEntryType.SERVICE`), trois entités avec `has_entity_name`, identifiant unique par écran et par clé, renommer l'écran renomme l'appareil, supprimer l'écran retire l'appareil et ses entités, aucun écran → aucun appareil, un écran ajouté après la mise en place apparaît sans rechargement (dynamic-devices, stale-devices) ; déchargement des plateformes (research.md, R21)
- [x] T183 Écrire `custom_components/zellige/devices.py`, `sensor.py`, `binary_sensor.py`, `number.py` et brancher `PLATFORMS` dans `__init__.py` (`async_forward_entry_setups`, `async_unload_platforms_or_raise`) ; traductions `entity` et `device` en anglais et en français (A-35)
- [x] T184 [P] Tester le signal enrichi : `page` et `asleep` facultatifs dans `zellige/panels/ping` (un mur ancien qui ne les envoie pas reste valide), « Page affichée » et « Veille » deviennent indisponibles sans panneau en ligne, le plus récent des signaux l'emporte si deux panneaux montrent le même écran
- [x] T185 Étendre `websocket/panels_ping.py` et `frontend/wall/src/presence.ts` ; ajouter les noms à `contracts/names.md`
- [x] T186 [P] Tester « Luminosité » : valeur de 0 à 100 gardée (`RestoreNumber`) hors du document des écrans, envoyée au mur par `zellige/display/subscribe` (tout compte), jamais écrite dans `zellige.layout`, jamais un conflit pour un administrateur qui édite
- [x] T187 Écrire `websocket/display_subscribe.py` (la commande `zellige/display/subscribe`, à ajouter à `contracts/names.md` et à `contracts/websocket.md` dans la même pull request) et `frontend/wall/src/dimming.ts` : le voile noir plus ou moins dense, sans flou, coupé sous `prefers-reduced-motion`, jamais plus sombre que ce qui laisse lire l'heure
- [x] T188 [P] [US11] Écrire dans les réglages d'un écran le bloc « Appareil Home Assistant » : nom de l'appareil, ses trois entités, ce que chacune fait en une phrase, « Ouvrir l'appareil » (FR-053 ; maquette ED-5) ; textes `editor_device_*`
- [X] T189 Regarder (quickstart.md, lot 16) — **Vu dans le Home Assistant de développement (T175, 2026-12-22) :** un appareil « Screen … » par écran avec ses trois entités (Page affichée, Veille, Luminosité) ; indisponibles tant qu'aucun panneau ne montre l'écran, puis la page et la veille qui suivent un mur ouvert avec le compte sans droits (page 1 puis 2 au balayage, veille à la minute, réveil au toucher, `unavailable` quand le mur passe à un autre écran) ; « Luminosité » à 40 donne un voile de 0,21 sur le mur, qui reste lisible sans devenir noir, et le rend à 100 d'un coup ; le bloc « Appareil Home Assistant » des réglages d'un écran, qui dit que ce n'est pas la luminosité du matériel ; « Ouvrir l'appareil » ouvre la page de l'appareil ; l'appareil suit le renommage d'un écran, puis disparaît avec ses trois entités quand l'écran est supprimé. **Non vu** : « Aucun écran » (aucun appareil), le lien « Visiter » de la page de l'appareil (vu, pas suivi), et le retour du niveau de « Luminosité » après un redémarrage (le code est un `RestoreNumber`, testé dans `tests/test_display.py`). **Écart déjà prévu en R140, vu en vrai** : le nom de l'appareil et des entités est en anglais (« Screen Salon », « Brightness ») parce que le Home Assistant d'essai est configuré en anglais et que la personne le lit en français, alors que les réglages disent « Écran Salon » (R150).
- [ ] T190 (panneau) Essayer « Luminosité » sur un vrai panneau : l'effet réel, ce qu'il économise (rien) et ce qu'il épargne (un écran OLED)

---

## Ce qui reste à décider avec le mainteneur

| Question | Valeur par défaut | Où |
| --- | --- | --- |
| Liste des huit couleurs | celle du lot 10, provisoire | lot 10 |
| Histoire 11 : on la fait, et que disent les entités | oui, comme dans R21, en dernier lot | lot 16 |
| Budget de poids de l'éditeur | 160 ko de code, 260 ko en tout (relevé le 2026-12-22 avec le mainteneur) ; s'il ne tient pas, demander | lot 1, alerte à 144 ko |
| Cible de l'éditeur | Chrome 100, Safari 15.4, Firefox 98 | lot 1 |
| Mots des libellés | ceux des maquettes | lot 15 |

## Dependencies

- Les lots 1, 2, 3 d'abord, ensemble.
- 4 et 5 ensuite, ensemble (1 et 2 finis).
- 6 attend 3 et 5 ; 7 attend 4 et 5 ; 10 et 12 attendent 5 (et 4 pour 12). Le jalon est après 7.
- 8, 9, 11 attendent 7 (9 attend aussi 6) ; 13 attend 7 et 12.
- 14 attend 8, 9, 10, 11, 13 ; 15 attend tout ; 16 attend 9, 12 et la confirmation.

## Parallel examples

- Lots 1, 2, 3 : trois agents, chacun dans sa copie, sans fichier commun hors les trois lignes de partage dites plus haut.
- Lots 6, 7, 10, 12 : le frontend de l'éditeur se partage par dossier (`create/`, `screen/`, `installation/`, `panels/`) ; le lot 12 ajoute aussi du backend et une ligne au mur.
- Dans un lot : les tâches [P] écrivent des fichiers différents ; un test et le code qu'il vise ne sont jamais parallèles.

## Implementation strategy

Le premier jalon est **l'éditeur utilisable** : lots 1 à 7. Il est montré à la personne dans le Home Assistant d'essai avant la suite. Ensuite une ou deux pull requests à la fois, dans l'ordre des dépendances, chacune laissant un éditeur qui marche. L'histoire 11 vient en dernier et se décide à part.

| Étape | Lots | Ce qu'on a |
| --- | --- | --- |
| 0 | ce plan | les documents |
| 1 | 1, 2, 3 | rien de visible, tout ce qu'il faut dessous |
| 2 | 4, 5 | la liste des écrans ; le mur lit le nouveau document |
| 3 | 6, 7 | **l'éditeur utilisable** (histoires 1, 2) |
| 4 | 10, 12, 8, 9, 11 | couleur et icônes, panneaux, pages, réglages, scènes (histoires 3 à 8) |
| 5 | 13, 14 | suggestions, téléphone (histoires 9, 10) |
| 6 | 15 | tout vérifié ; il reste ce que seule la personne ou un panneau peut juger |
| 7 | 16 | l'écran comme appareil (histoire 11), si confirmé |
