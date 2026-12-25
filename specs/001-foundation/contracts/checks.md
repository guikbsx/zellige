# Contrôles et commandes

## Les six contrôles

Ces noms sont ceux que la protection de `main` rend obligatoires. Les changer demande de mettre à jour ce réglage.

| Contrôle | Workflow | Commande locale | Exigences |
| --- | --- | --- | --- |
| `hassfest` | `validate.yml` | `script/check hassfest` (demande Docker) | FR-019, FR-022, FR-023 |
| `hacs` | `validate.yml` | aucune (voir plus bas) | FR-019, FR-022, FR-023 |
| `ruff` | `ci.yml` | `script/check ruff` | FR-022 |
| `tests` | `ci.yml` | `script/check tests` | FR-020, FR-022, FR-024 |
| `frontend` | `ci.yml` | `script/check frontend` | FR-022, FR-025 |
| `workflows` | `ci.yml` | `script/check workflows` | FR-027 |

`script/check` sans argument lance tout ce qui peut tourner sur place. Si Docker est absent, il dit que `hassfest` n'a pas été lancé et ne se déclare pas vert.

L'intégration continue appelle les mêmes scripts : une seule définition par contrôle (FR-029). Seuls `hassfest` et `hacs` passent par leur action officielle.

Le job `archive` de `ci.yml` n'est pas l'un des six : il fabrique et vérifie à chaque pull request l'archive de release (C-22), avec le même script que le workflow `release.yml`. La protection de `main` ne l'exige pas.

## Quand ils tournent

- Sur chaque pull request et chaque changement de `main` : les six.
- Une fois par jour : `hassfest` et `hacs`.
- À la main : tous.

## Règles des workflows

- `permissions: contents: read` partout, rien de plus (C-24).
- Chaque action est épinglée sur un commit, avec sa version en commentaire (C-25). `persist-credentials: false` à chaque récupération du dépôt.
- L'action HACS reçoit `category: integration`, aucun `ignore`, et `comment: false` : elle n'a pas le droit de commenter.

Trois limites connues :

- zizmor a des vérifications qui interrogent GitHub. L'intégration continue lui donne un jeton ; sur un ordinateur, il tourne hors ligne, sauf si `GH_TOKEN` est défini. Un verdict vert sur place ne garantit donc pas le verdict en ligne.
- Les actions hassfest et HACS lancent chacune une image Docker qui suit la dernière version. Les épingler sur un commit ne fige pas cette image. C'est aussi ce qui prévient des nouvelles règles.
- Sur une pull request venue d'une copie du dépôt (fork), l'action HACS juge la copie, qui n'a en général pas de mots-clés. Le contrôle peut échouer sans que le changement soit en cause.

## Budget de poids

Le contrôle `frontend` construit l'interface, puis additionne les copies `.gz` de `custom_components/zellige/static/`. 1 ko vaut 1 000 octets.

Le budget se mesure par surface : le mur, l'éditeur et le chargeur de la carte se téléchargent chacun à part, avec ce qu'ils partagent.

| Mesure | Mur | Éditeur | Chargeur de la carte |
| --- | --- | --- | --- |
| Tous les fichiers | 260 ko | 260 ko | 5 ko |
| Fichiers `.js` | 160 ko | 160 ko | 5 ko |
| Avertissement, sans échec | 144 ko de `.js` | 144 ko de `.js` | 4,5 ko de `.js` |

Le chargeur de la carte (`static/card/`, specs/007) est téléchargé par toutes les pages de Home Assistant, d'où son budget de 5 ko ; il n'importe le mur qu'à la première carte.

Le budget de l'éditeur a été relevé le 2026-12-22 avec le mainteneur (`specs/003-editor/research.md`, R3). Celui du mur, qui était de 200 ko dont 100 ko de code, a été relevé au même niveau le 2026-12-25 pour la 0.6.0 (`specs/008-screens-for-every-device/research.md`, R6) : le mur tourne sur des panneaux lents, ce poids reste à essayer sur un vrai panneau.

En cas de dépassement, le message donne le poids, la limite et les fichiers les plus lourds.

## Seuils de couverture

100 % pour `config_flow.py`, 95 % pour l'ensemble des autres modules.

## Dependabot

Chaque semaine, une proposition groupée par famille : Python, npm, actions GitHub. Il ignore `homeassistant` et ce qui doit suivre sa version : `pytest-homeassistant`, `home-assistant-frontend` et `habluetooth`. Ces quatre-là montent ensemble, à la main.

Il écarte aussi TypeScript 7 et au-delà : `typescript-eslint` ne les accepte pas encore. La règle s'enlève quand une de ses versions les accepte.
