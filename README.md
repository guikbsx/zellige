# Zellige Dashboard

Des tableaux de bord en carreaux pour les écrans muraux Home Assistant.

> **Version 0.1.** La première version installable. L'éditeur et le mur ont été essayés dans un Home Assistant de développement, pas encore sur un vrai panneau mural.

Zellige est une intégration personnalisée pour [Home Assistant](https://www.home-assistant.io/). Elle remplace les cartes libres par une grille fixe de carreaux, pensée pour les petits écrans tactiles posés au mur. Chaque carreau a une taille, et sa taille décide de ce qu'on peut y faire : un appui, un état, une jauge.

## Usage

Zellige ajoute un onglet « Zellige » dans la barre latérale de Home Assistant, réservé aux administrateurs. C'est l'éditeur : on y voit la liste des écrans muraux, on crée un écran depuis une pièce (Zellige place les appareils de la pièce et propose une taille à chacun d'après l'usage des trente derniers jours) ou on part d'un écran vide, puis on retouche : taille, nom et icône de chaque cellule, ordre des pages, page « Maison », mode clair, sombre ou automatique, veille, capteurs de l'en-tête. L'éditeur propose aussi des suggestions quand un appareil rejoint ou quitte une pièce, sans jamais changer un écran de lui-même, et montre quels panneaux sont branchés. Il s'enregistre à chaque geste et fonctionne aussi sur un téléphone.

L'éditeur demande un navigateur récent : Chrome 100, Safari 15.4 ou Firefox 98 et plus. Le mur, lui, s'ouvre sur les navigateurs embarqués de 2018 (Chrome 67).

L'affichage mural est une page de Home Assistant à l'adresse `/zellige_wall`, absente de la barre latérale et ouverte à tous les comptes : une tablette au mur ou un interrupteur à écran l'ouvre avec un compte sans droits d'administrateur, par l'application compagnon ou un navigateur en mode kiosque. Au premier affichage, le panneau propose les écrans et se souvient de son choix ; on peut aussi le brancher depuis l'éditeur (« Brancher un panneau »). `/zellige_wall/<identifiant de l'écran>` (ou `/zellige_wall?screen=<identifiant de l'écran>`) ouvre un écran précis sans rien enregistrer : c'est ce que fait « Voir sur le panneau ». Les écrans d'exemple de `script/examples` servent à essayer le tout dans le Home Assistant de développement.

Les écrans sont enregistrés dans le dossier `.storage` de Home Assistant, dans un format qui change avec l'éditeur. **Revenir à une version de Zellige sans l'éditeur n'est pas pris en charge** : la version ancienne refuse ce qu'elle ne connaît pas. Pour y revenir, il faut restaurer une sauvegarde de Home Assistant faite avant la mise à jour.

Version minimale : Home Assistant 2026.12.3.

<!-- ha-marketplace:exclude-start -->
## Installation

Zellige n'est pas encore dans le catalogue de la Marketplace (HACS) : il s'ajoute comme dépôt personnalisé. La Marketplace est dans les **Paramètres** de Home Assistant, et demande de connecter un compte GitHub pour ajouter un dépôt personnalisé.

[![Ouvrir Zellige dans la Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=guikbsx&repository=zellige&category=integration)

Sans ce bouton :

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

Les maquettes sont dessinées, le socle est fait, l'affichage mural et l'éditeur sont codés et essayés dans un Home Assistant de développement. Il reste l'essai sur un vrai panneau mural et sur un vrai téléphone. Le travail est piloté par des spécifications ([Spec Kit](https://github.com/github/spec-kit)).

- [`AGENTS.md`](AGENTS.md) : l'architecture, les règles à ne pas enfreindre et les conventions du dépôt.
- [`docs/produit/`](docs/produit/) : ce qu'est Zellige, décision par décision, et la forme du carreau de chaque domaine d'entité.
- [`docs/home-assistant/`](docs/home-assistant/) : 120 règles de développement tirées de la documentation de Home Assistant, de HACS et de Spook, chacune avec un lien vers sa source.
- [`docs/architecture/questions-ouvertes.md`](docs/architecture/questions-ouvertes.md) : ce qui n'est pas encore tranché.
- [`.specify/memory/constitution.md`](.specify/memory/constitution.md) : les principes qu'aucune spécification ne peut enfreindre.

Zellige est un projet communautaire. Il ne fait pas partie du projet Home Assistant, qui ne le produit pas et ne le soutient pas.

## Licence

[MIT](LICENSE)
