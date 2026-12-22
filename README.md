# Zellige Dashboard

Des tableaux de bord en carreaux pour les écrans muraux Home Assistant.

> **En construction.** Rien n'est encore installable.

Zellige est une intégration personnalisée pour [Home Assistant](https://www.home-assistant.io/). Elle remplace les cartes libres par une grille fixe de carreaux, pensée pour les petits écrans tactiles posés au mur. Chaque carreau a une taille, et sa taille décide de ce qu'on peut y faire : un appui, un état, une jauge.

## Usage

Zellige ajoute un onglet « Zellige » dans la barre latérale de Home Assistant, réservé aux administrateurs. Pour l'instant il dit seulement que Zellige est installé et qu'aucun écran n'existe : l'éditeur vient ensuite.

L'affichage mural est une page de Home Assistant à l'adresse `/zellige_wall`, absente de la barre latérale et ouverte à tous les comptes : une tablette au mur ou un interrupteur à écran l'ouvre avec un compte sans droits d'administrateur, par l'application compagnon ou un navigateur en mode kiosque. Au premier affichage, le panneau propose les écrans et se souvient de son choix. Les écrans s'enregistrent pour l'instant par la commande `zellige/layout/save` (c'est ce que fait `script/examples`), en attendant l'éditeur.

Version minimale : Home Assistant 2026.12.3.

<!-- ha-marketplace:exclude-start -->
## Installation

Aucune version n'est encore publiée. À la première :

1. Dans la Marketplace de Home Assistant, ajouter `https://github.com/guikbsx/zellige` comme dépôt personnalisé, de type intégration.
2. Installer « Zellige Dashboard », puis redémarrer Home Assistant.
3. [Ajouter l'intégration](https://my.home-assistant.io/redirect/config_flow_start/?domain=zellige) : **Paramètres**, **Appareils et services**, **Ajouter une intégration**, puis « Zellige Dashboard ».

Pour la retirer, la supprimer dans **Appareils et services**, puis dans la Marketplace.

L'interface est livrée dans l'archive de chaque version : copier le dossier du dépôt à la main ne la donne pas.
<!-- ha-marketplace:exclude-end -->

## Contribuer

Il faut [uv](https://docs.astral.sh/uv/) et Node 24. Docker ne sert qu'au contrôle `hassfest`.

| Commande | Ce qu'elle fait |
| --- | --- |
| `script/setup` | Installe les paquets Python et npm aux versions fixées. |
| `script/build` | Construit l'interface dans `custom_components/zellige/static/`. |
| `script/develop` | Lance un Home Assistant d'essai sur `http://127.0.0.1:8123`, visible de cet ordinateur seulement. Au premier lancement, il télécharge depuis PyPI les paquets de ses composants. Toutes les copies de travail du dépôt partagent le même, avec son compte et ses réglages. |
| `script/check` | Lance les contrôles de l'intégration continue. |
| `script/archive [étiquette]` | Construit l'interface et fabrique `zellige.zip` comme une release le fera, puis en vérifie le contenu. Sans rien publier. |

Une branche par changement, une pull request vers `main`. La documentation et les spécifications sont en français ; le code, les commits et les titres de pull request en anglais.

## Où en est le projet

Les maquettes sont dessinées, le socle est fait et l'affichage mural est codé, en attente d'un essai sur un vrai panneau. Le travail est piloté par des spécifications ([Spec Kit](https://github.com/github/spec-kit)).

- [`AGENTS.md`](AGENTS.md) : l'architecture, les règles à ne pas enfreindre et les conventions du dépôt.
- [`docs/produit/`](docs/produit/) : ce qu'est Zellige, décision par décision, et la forme du carreau de chaque domaine d'entité.
- [`docs/home-assistant/`](docs/home-assistant/) : 120 règles de développement tirées de la documentation de Home Assistant, de HACS et de Spook, chacune avec un lien vers sa source.
- [`docs/architecture/questions-ouvertes.md`](docs/architecture/questions-ouvertes.md) : ce qui n'est pas encore tranché.
- [`.specify/memory/constitution.md`](.specify/memory/constitution.md) : les principes qu'aucune spécification ne peut enfreindre.

Zellige est un projet communautaire. Il ne fait pas partie du projet Home Assistant, qui ne le produit pas et ne le soutient pas.

## Licence

[MIT](LICENSE)
