# Décisions de produit

État au 2026-12-21. Ce fichier rassemble ce qui a été arrêté avant la première ligne de code. Les spécifications en partent ; elles ne le redécident pas.

Chaque point porte un statut :

- **Décidé** : arrêté par le porteur du projet.
- **Hypothèse** : posée en dessinant les maquettes, jamais confirmée. Une spécification qui s'appuie sur une hypothèse la fait valider avant de la figer.

## Ce qu'est Zellige

| Point | Statut |
|---|---|
| Une intégration personnalisée pour Home Assistant, distribuée par HACS. | Décidé |
| Elle sert à dessiner les écrans d'interrupteurs muraux à écran, sur des panneaux Android. | Décidé |
| Elle remplace les cartes libres par une grille fixe de carreaux, pour favoriser les gestes sur un petit écran. | Décidé |
| Elle a son propre onglet dans la barre latérale de Home Assistant, où l'on crée et règle les écrans. | Décidé |
| Le navigateur embarqué d'un panneau est parfois lent : pas de flou en direct, animations sobres. | Décidé |

## La grille

| Point | Statut |
|---|---|
| Une page est une grille de 4 colonnes sur 3 rangées de carreaux carrés. | Décidé |
| Trois tailles de cellule : petit 1×1, moyen 2×1, grand 2×2. | Décidé |
| Sur un écran de 480 × 480 px : carreau de 104 px, gouttière de 10 px, en-tête au-dessus. | Valeurs des maquettes |
| Une page reste un carré de 4 × 3 ; un écran plus grand (720 × 720, portrait, paysage) agrandit la page ou en montre deux. | Hypothèse |

## La règle de geste

La taille de la cellule fixe le niveau de contrôle. **Décidé.**

- Petit 1×1 : un appui.
- Moyen 2×1 : un appui, et l'état affiché.
- Grand 2×2 : une jauge verticale à glisser.
- Appui long : le contrôle en plein écran (le sous-écran).
- Pas de curseur horizontal dans la grille.

Le détail par domaine d'entité, avec le sens sûr et le sens risqué, est dans [domaines.md](domaines.md).

## Navigation

| Point | Statut |
|---|---|
| Un écran s'ouvre sur sa pièce. Une page « Maison » complète les pages de pièce. | Décidé |
| La page « Maison » est commune à tous les écrans par défaut, et chaque panneau y masque sa propre pièce. | Hypothèse |

## Créer un écran

| Point | Statut |
|---|---|
| Un écran est généré depuis une pièce puis retouché, ou part de zéro. | Décidé |
| Une fois généré, il est figé : il ne se réorganise pas tout seul. L'onglet propose des suggestions. | Décidé |
| La génération passe par une proposition à valider. | Hypothèse |
| Les tailles proposées suivent l'usage des 30 derniers jours. | Hypothèse |
| Un déplacement se pose sur une place libre ou échange avec une cellule de même taille, sans réorganisation automatique. | Hypothèse |

## Thèmes

| Point | Statut |
|---|---|
| Deux thèmes : Citron (par défaut) et Lin. Chacun en clair et en sombre. | Décidé |
| Un thème est un module de code livré avec l'intégration. Pas de thème créé par l'utilisateur en v1. | Décidé |
| Le système de thèmes doit permettre d'en ajouter d'autres plus tard. | Décidé |
| Un thème fournit ses jetons clair et sombre et le dessin d'une liste fixe de pièces (voir la fin de [domaines.md](domaines.md)). | Proposé, non contesté |
| La planche « Toutes les cellules » sert de test de conformité d'un thème. | Proposé, non contesté |
| Le mode (clair, sombre, auto) se choisit par écran. | Proposé, non contesté |
| Le mode auto suit le soleil. | Hypothèse |

Constat fait en dessinant : Citron et Lin diffèrent par les couleurs et la typographie, mais aussi par le dessin de la jauge et du signe d'état. Des variables de couleur ne suffisent donc pas à faire un thème.

## États du mur

| Point | Statut |
|---|---|
| Connexion perdue : le mur garde le dernier état, grisé. | Hypothèse |
| Une commande s'affiche tout de suite, puis revient en arrière avec « Sans réponse » après 5 s. | Hypothèse |
| Veille après 1 minute par défaut, sur fond noir. | Hypothèse |
| Un panneau sans écran attribué affiche un écran d'attente. | Hypothèse |

## L'éditeur

Tout ce qui suit vient du premier jet des maquettes. **Hypothèses.**

- Un habillage clair et neutre plutôt qu'une copie de l'interface de Home Assistant.
- L'aperçu de l'écran en taille réelle, 480 × 480, au centre.
- La taille d'une cellule se choisit dans le panneau de droite.
- L'éditeur s'utilise aussi dans une petite fenêtre et au téléphone, et suit le thème sombre de Home Assistant.

## Découpage prévu

Quatre fonctionnalités, à spécifier une par une : l'affichage mural, l'éditeur, le système de thèmes, les suggestions. **Proposé, non contesté.**

## Maquettes

Les maquettes couvrent le mur (pièce, page « Maison », sous-écrans, veille, alerte, connexion perdue, formats), l'éditeur (quinze écrans) et les 33 domaines à cellule dans les deux thèmes et les deux modes. Elles ne sont pas encore dans ce dépôt public.

## Points ouverts

- Mesurer la fluidité sur un vrai panneau avant de figer les animations et la vidéo en direct.
- Regarder sur un vrai panneau ce qui s'affiche autour d'un écran. Le choix est fait depuis le 2026-12-21 : un panneau Zellige, ouvert par l'application compagnon Android ou un navigateur kiosque (voir [AGENTS.md](../../AGENTS.md)). L'essai reste à faire.
- Les hypothèses ci-dessus.
