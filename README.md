# Zellige Dashboard

Des tableaux de bord en carreaux pour les écrans muraux Home Assistant.

> **En construction.** Rien n'est encore installable.

Zellige est une intégration personnalisée pour [Home Assistant](https://www.home-assistant.io/). Elle remplace les cartes libres par une grille fixe de carreaux, pensée pour les petits écrans tactiles posés au mur. Chaque carreau a une taille, et sa taille décide de ce qu'on peut y faire : un appui, un état, une jauge.

## Où en est le projet

Les maquettes sont dessinées. Le développement démarre, piloté par des spécifications ([Spec Kit](https://github.com/github/spec-kit)).

- [`AGENTS.md`](AGENTS.md) : l'architecture, les règles à ne pas enfreindre et les conventions du dépôt.
- [`docs/produit/`](docs/produit/) : ce qu'est Zellige, décision par décision, et la forme du carreau de chaque domaine d'entité.
- [`docs/home-assistant/`](docs/home-assistant/) : 120 règles de développement tirées de la documentation de Home Assistant, de HACS et de Spook, chacune avec un lien vers sa source.
- [`docs/architecture/questions-ouvertes.md`](docs/architecture/questions-ouvertes.md) : ce qui n'est pas encore tranché.
- [`.specify/memory/constitution.md`](.specify/memory/constitution.md) : les principes qu'aucune spécification ne peut enfreindre.

Zellige est un projet communautaire. Il ne fait pas partie du projet Home Assistant, qui ne le produit pas et ne le soutient pas.

## Licence

[MIT](LICENSE)
