# Implementation Plan: Socle de Zellige Dashboard

**Branch**: `001-foundation` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

**Input**: la spécification `specs/001-foundation/spec.md`, les décisions du cadre technique d'[AGENTS.md](../../AGENTS.md) et les règles de [docs/home-assistant/](../../docs/home-assistant/).

## Summary

Le socle livre une intégration qu'on ajoute en un clic, un onglet vide réservé aux administrateurs, et les contrôles qui protègent la suite.

- **Backend** : une intégration Python sans dépendance, qui sert un seul fichier d'interface et enregistre un panneau. Elle ne stocke rien.
- **Interface** : un élément personnalisé écrit avec Lit et TypeScript, construit par Vite en un seul fichier, chargé dans un iframe, lisible par Chrome 67.
- **Outillage** : `uv` et `prek` côté Python, npm côté interface, Dependabot, et six contrôles sur chaque pull request.

Le raisonnement et les essais sont dans [research.md](./research.md), les données dans [data-model.md](./data-model.md), les noms et les interfaces dans [contracts/](./contracts/), la vérification pas à pas dans [quickstart.md](./quickstart.md).

## Accepté par le mainteneur

Le mainteneur a accepté ce plan le 2026-12-21, avec les trois points qui demandaient son accord.

1. **Les noms qui deviennent définitifs** à la première publication (FR-021) : [contracts/names.md](./contracts/names.md).
2. **Les dépendances** : la table « Dépendances » plus bas (constitution, principe IV).
3. **Un écart** : la validation HACS ne peut pas tourner sur un ordinateur de développement (« Complexity Tracking »).

## Technical Context

**Language/Version**: Python 3.14 (`>=3.14.2`, exigé par `homeassistant` 2026.12.3) ; TypeScript 6.0 ; Node 24 pour construire l'interface

**Primary Dependencies**: aucune dépendance Python à l'exécution ; Lit 3.3 est la seule bibliothèque livrée dans l'interface

**Storage**: aucun. Le socle n'écrit rien, hors l'entrée de configuration que Home Assistant tient lui-même

**Testing**: `pytest-homeassistant` et `pytest-cov` pour le backend ; Vitest et happy-dom pour l'interface

**Target Platform**: Home Assistant 2026.12.3 pendant le développement, jamais en dessous de 2026.11 ; navigateurs à partir de Chrome 67, Safari 15.4 et Firefox 98

**Project Type**: intégration personnalisée pour Home Assistant, avec un panneau web

**Performance Goals**: panneau affiché en moins de 2 secondes (SC-002) ; verdict des contrôles en moins de 10 minutes (SC-005)

**Constraints**: au plus 200 ko compressés à l'ouverture, dont 100 ko de code (FR-025) ; aucune requête vers Internet ; aucune entrée-sortie bloquante dans la boucle d'événements

**Scale/Scope**: une entrée de configuration, un panneau, une dizaine de textes en deux langues, six contrôles

## Constitution Check

*Revu avant la recherche, puis après la conception. Aucun principe enfreint. Un écart à la spécification, FR-029, est noté dans « Complexity Tracking ».*

| Principe | Verdict | Comment le plan le respecte |
| --- | --- | --- |
| I. Home Assistant d'abord, sources à l'appui | Respecté, avec un préalable | Chaque choix cite sa règle. La veille a été lancée le 2026-12-21, mais la documentation des développeurs a déménagé : les règles sont à remettre à jour avant l'implémentation (« Préalables »). Les API non documentées restent chacune dans un module, avec un repli et un test. |
| II. Grille figée, gestes simples | Sans objet | Le socle n'a ni grille ni carreau. |
| III. Une seule source par sujet | Respecté | Les textes viennent de `translations/`, anglais et français. Aucun composant ni variable de style de Home Assistant. Ni thème ni table des domaines dans le socle. |
| IV. Léger et local | Respecté | Rien ne vient d'Internet. Budget contrôlé à chaque construction. Lectures de fichiers dans l'exécuteur. Aucune animation. Chaque dépendance est justifiée plus bas. |
| V. Vérifié avant fusion | Respecté | Les quatre contrôles exigés, plus l'interface et les workflows. Seuils de couverture : 100 % pour le flux, 95 % pour le reste. Le panneau se regarde dans un vrai Home Assistant ([quickstart.md](./quickstart.md)). |
| VI. Ce qui est publié ne casse pas | Respecté | Noms définitifs listés avant toute publication. Rien n'est stocké, donc rien à migrer. Un test tient la version minimale égale partout. |
| VII. Décider au grand jour | Respecté | Les questions 15 et 16 et les images de marque ont été tranchées par le mainteneur et notées dans `AGENTS.md`. Aucune autre question n'est tranchée ici. |

## Conception

### Backend

| Module | Rôle | Règles |
| --- | --- | --- |
| `__init__.py` | `async_setup` enregistre le chemin statique, une fois par démarrage. `async_setup_entry` vérifie l'interface, puis enregistre le panneau. `async_unload_entry` laisse agir les retraits inscrits avec `entry.async_on_unload`. | A-12, A-13, A-15, A-31 |
| `config_flow.py` | Une étape de confirmation, sans champ. `single_config_entry` dans le manifeste refuse la seconde entrée. | A-05, A-09 |
| `static_files.py` | Chemin statique, empreinte du fichier, contrôle de sa présence. Les lectures se font dans l'exécuteur. | A-26 à A-28, A-31 |
| `panel.py` | Seul module qui parle à `panel_custom` et à `frontend` : enregistrer, retirer. | A-29, B-04, B-06, B-08 |
| `diagnostics.py` | Version de Zellige et empreinte de l'interface servie, rien d'autre. | A-37 |
| `const.py` | Le domaine et les noms de [contracts/names.md](./contracts/names.md). | A-08 |

Trois comportements à ne pas perdre en écrivant le code :

- **Interface absente ou vide.** `async_setup_entry` lève `ConfigEntryError` avec un message traduit qui dit de réinstaller Zellige puis de redémarrer, et n'enregistre aucun panneau. Il en va de même si le dossier est apparu après le démarrage : le chemin statique ne s'enregistre qu'au démarrage, un rechargement ne suffirait pas.
- **Interface reconstruite pendant le développement.** Les fichiers sont servis avec un mois de cache et l'empreinte se calcule à la mise en place. Quand la version est `0.0.0`, et seulement là, l'intégration regarde l'empreinte toutes les 2 secondes et recharge son entrée si elle a changé (FR-031). Une version publiée n'a pas cette surveillance.
- **Rien à effacer.** Le socle ne stocke rien, donc il n'a pas d'`async_remove_entry`. Le test de suppression vérifie que le stockage ne contient plus rien de Zellige (FR-015, A-14). La première fonction qui stocke l'ajoutera.

### Interface

Un espace de travail npm avec deux paquets, comme décidé : `shared` (types de `hass`, textes) et `panel` (l'onglet). L'affichage mural ajoutera le sien.

- **Un seul fichier de script**, à nom fixe, sans morceau chargé à la demande (B-09), plus ses copies `.gz` et `.br` (B-10).
- **Cible Chrome 67.** Vite abaisse la syntaxe à ce niveau et remplace `globalThis`, absent avant Chrome 71. Un contrôle relit le fichier construit comme de l'ES2019 et refuse `globalThis` (B-34).
- **Contenu.** Un titre, la phrase « installé, aucun écran », puis trois lignes : version, navigateur, taille de la zone. Sur un écran étroit, un bouton ouvre la barre latérale : le panneau occupe toute la page et rien d'autre ne le ferait.
- **Version** : lue dans la configuration du panneau, que le backend remplit depuis le manifeste. Elle est donc toujours celle de la page des intégrations (SC-009).
- **Navigateur** : nom et version tirés de `navigator.userAgent`. S'il n'est pas reconnu, la chaîne brute s'affiche.
- **Taille** : un `ResizeObserver` sur l'élément. Les marges de sécurité restent gérées par Home Assistant (A-30, B-28), et la mesure donne la place qui reste vraiment.
- **Textes** : `hass.loadBackendTranslation`, dans un seul module. Si l'appel manque ou échoue, le panneau affiche ses textes anglais, pris dans `translations/en.json` à la construction. Aucun identifiant brut n'apparaît (FR-009).
- **Couleurs** : deux jeux neutres, choisis selon `hass.themes.darkMode`, clair tant que la valeur n'est pas `true` (B-29). Ce ne sont pas ceux de Citron.
- **Langue du document** : posée depuis `hass.language` (B-32).

### Contrôles

Six contrôles sur chaque pull request et sur `main`. Le détail et les commandes locales sont dans [contracts/checks.md](./contracts/checks.md).

| Contrôle | Ce qu'il refuse |
| --- | --- |
| `hassfest` | un manifeste ou des traductions invalides |
| `hacs` | un dépôt que HACS n'accepterait pas ; aucun contrôle ignoré |
| `ruff` | un style ou une mise en forme à corriger |
| `tests` | un test en échec, une couverture sous le seuil, un texte absent en français, des versions minimales différentes, une image de marque absente |
| `frontend` | style, types, tests, construction, syntaxe trop récente, dépassement du budget |
| `workflows` | une automatisation mal protégée (zizmor) |

`hassfest` et `hacs` tournent aussi chaque jour. Un échec envoie la notification habituelle de GitHub.

### Où chaque exigence est tenue

| Exigences | Où |
| --- | --- |
| FR-001 à FR-003 | `config_flow.py`, `manifest.json` ; `test_config_flow.py` |
| FR-004, FR-010, FR-013 | `static_files.py`, la construction en un seul fichier ; le parcours réseau de `quickstart.md` |
| FR-005 | `__init__.py`, `exceptions.frontend_missing` ; `test_init.py` |
| FR-006 à FR-009, FR-011 | `panel.py`, le paquet `panel`, `translations/` ; `test_panel.py` et les tests de l'interface |
| FR-012, FR-031 | `static_files.py` et `panel.py` : l'empreinte dans l'adresse, sa surveillance en version `0.0.0` |
| FR-014 à FR-017 | `__init__.py` ; `test_init.py`, et `quickstart.md` pour le panneau resté ouvert |
| FR-018 | `diagnostics.py` ; `test_diagnostics.py` |
| FR-019, FR-020 | `manifest.json`, `hacs.json`, `brand/`, README ; `test_repository.py` |
| FR-021 | `contracts/names.md` |
| FR-022 à FR-027 | `.github/workflows/`, `contracts/checks.md` ; FR-026 dépend du réglage de `main` |
| FR-028 à FR-030 | `script/`, la section « Commandes » d'`AGENTS.md`, `.gitignore` |

### Dépendances

Toutes servent au développement, sauf Lit. Les versions sont celles du 2026-12-21, épinglées dans `uv.lock` et `package-lock.json`.

| Dépendance | Sert à | Pourquoi elle |
| --- | --- | --- |
| `lit` 3.3.3 | l'élément du panneau | Décidé. Seule bibliothèque livrée : le panneau d'essai pèse 6,6 ko compressé, Lit compris. |
| `pytest-homeassistant` 2026.12.3 | tests du backend | Décidé. Harnais officiel ; il apporte `homeassistant` à la même version. |
| `pytest-cov` 7.1.0 | couverture | Les seuils de FR-024. |
| `home-assistant-frontend` 20261125.7 | Home Assistant de développement et tests du panneau | L'interface de Home Assistant, à la version que 2026.12.3 demande. |
| `ruff` 0.17.8 | style du Python | Imposé par la constitution. |
| `prek` 0.6.2 | lancer les contrôles rapides avant un commit | Décidé. |
| `zizmor` 1.33.1 | analyse des workflows | Décidé. |
| `vite` 8.4.5 | construction de l'interface | Un fichier unique, abaissé pour Chrome 67, sans extension. |
| `typescript` 6.0.3 | types | Imposé par la constitution. La 7.1 existe, mais `typescript-eslint` ne la prend pas encore. |
| `vitest` 5.1.2 et `happy-dom` 21.0.4 | tests de l'interface | Vitest réutilise la configuration de Vite ; happy-dom fournit une page sans navigateur. |
| `eslint` 10.17.0, `typescript-eslint` 8.76.0, `eslint-plugin-lit` 2.4.0 | style de l'interface, relecture du fichier construit | Le même outil sert aux deux contrôles. |
| `prettier` 3.10.3 | mise en forme de l'interface | L'équivalent de `ruff format`. |

`habluetooth` n'est pas une dépendance de Zellige, mais sa version doit être contrainte à celle de Home Assistant (7.2.1) : sans cela, `uv` prend la 10.0.1 et les tests ne démarrent pas.

La compression `.gz` et `.br` et la mesure du poids s'écrivent avec Node seul. Écartés : mypy, `eslint-plugin-compat`, `eslint-plugin-wc`, Release Drafter et les labels obligatoires, qu'aucune exigence du socle ne demande.

## Project Structure

### Documentation (this feature)

```text
specs/001-foundation/
├── spec.md
├── plan.md              ce fichier
├── research.md          choix, raisons, essais
├── data-model.md        les données et leurs états
├── quickstart.md        vérifier le socle pas à pas
├── contracts/
│   ├── names.md         les noms qui deviennent définitifs
│   ├── panel.md         ce que le backend et l'interface se passent
│   └── checks.md        les contrôles et les commandes
├── checklists/
└── tasks.md             les tâches, dans l'ordre
```

### Source Code (repository root)

```text
custom_components/zellige/
├── __init__.py
├── config_flow.py
├── const.py
├── diagnostics.py
├── manifest.json
├── panel.py
├── static_files.py
├── brand/               huit images PNG provisoires
├── translations/        en.json, fr.json
└── static/              interface construite, ignorée par git
frontend/
├── package.json         espace de travail et commandes
├── package-lock.json
├── eslint.config.js
├── tsconfig.json
├── scripts/             compression, poids, syntaxe
├── shared/src/          types de hass, textes
└── panel/
    ├── vite.config.ts
    ├── src/             élément, navigateur, taille
    └── test/
tests/
├── conftest.py
├── test_config_flow.py
├── test_diagnostics.py
├── test_init.py         mise en place, rechargement, retrait, interface absente
├── test_panel.py
├── test_repository.py   versions, traductions, images de marque
└── test_static_files.py
script/
├── setup                installer ce qu'il faut
├── check                lancer les contrôles
├── build                construire l'interface
├── develop              démarrer un Home Assistant de développement
└── watch_home_assistant.py
.github/
├── dependabot.yml
└── workflows/
    ├── ci.yml           ruff, tests, frontend, workflows
    └── validate.yml     hassfest, hacs
.nvmrc
.pre-commit-config.yaml
hacs.json
pyproject.toml
uv.lock
```

**Structure Decision**: la structure visée d'`AGENTS.md`, réduite à ce que le socle utilise. `storage.py` et `websocket/` arrivent avec la première fonction qui en a besoin. L'implémentation met `AGENTS.md` à jour : « Où est quoi », « Commandes » et l'arborescence.

## Préalables

À faire avant `/speckit-implement`, hors du code du socle :

| Quoi | Qui | Pourquoi |
| --- | --- | --- |
| Remettre les règles à jour d'après la nouvelle adresse de la documentation des développeurs | fait le 2026-12-21, dans une pull request à part | La source suivie par la veille était gelée depuis octobre 2026 ([research.md](./research.md), R1). |
| Ajouter des mots-clés au dépôt GitHub (`topics`) | le mainteneur | Il n'y en a aucun, et la validation HACS échoue sans eux (C-09). |
| Protéger `main` et y rendre les six contrôles obligatoires | le mainteneur, une fois qu'ils ont tourné une première fois | La branche n'est pas protégée, donc FR-026 n'est pas tenue. |

## Ce que le plan suppose

- **Rien n'a été essayé sur un vrai panneau mural**, ni dans un vrai Chrome 67. La syntaxe a été vérifiée, pas l'affichage.
- **Chrome 67 est le plancher de l'interface de Home Assistant**, écrit dans sa configuration (B-34). Il peut remonter à une prochaine version.
- **La version minimale est 2026.12.3 pendant le développement.** Elle sera remontée à la version stable du jour à la première release.
- **Le comportement de Home Assistant quand le panneau est déchargé sous les yeux de l'utilisateur** (FR-017) se vérifiera dans un vrai Home Assistant. Le panneau n'appelle rien qui puisse échouer à ce moment-là, mais la page autour appartient à Home Assistant.

## Complexity Tracking

| Écart | Pourquoi | Solution plus simple écartée |
| --- | --- | --- |
| FR-029 : la validation HACS ne tourne pas sur un ordinateur de développement | L'action interroge GitHub et lit la branche publiée, pas les fichiers locaux. `tests/test_repository.py` vérifie sur place ce qui peut l'être : `hacs.json`, images, versions. Le verdict de HACS arrive avec la pull request. | Lancer l'image de HACS en local avec un jeton GitHub : elle jugerait la branche publiée, pas le changement en cours, et demanderait un secret à chaque contributeur. |
| Surveillance de l'empreinte quand la version est `0.0.0` | Sans elle, un navigateur garde un mois l'interface d'avant la reconstruction (FR-031). | Servir sans cache en développement : le navigateur peut quand même garder un fichier un certain temps, selon son âge. |
