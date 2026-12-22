# Noms définitifs

Ces noms ne changent plus une fois la première version publiée (FR-021, constitution principe VI). Jusque-là, le mainteneur peut encore les changer.

| Nom | Valeur | Qui en dépend |
| --- | --- | --- |
| Domaine | `zellige` | tout Home Assistant ; déjà définitif (A-01) |
| Adresse de l'onglet | `/zellige` | les favoris et les liens vers l'onglet |
| Élément du panneau | `zellige-panel` | une page déjà ouverte qui recharge le panneau (B-11) |
| Racine des fichiers de l'interface | `/api/zellige/static` | une page déjà ouverte (A-27) |
| Fichier d'entrée du panneau | `/api/zellige/static/panel/zellige-panel.js` | une page déjà ouverte (B-08) |
| Archive de chaque version | `zellige.zip` | HACS, par `filename` dans `hacs.json` (C-21) |

Le socle n'a pas produit l'archive : son nom est écrit dans `hacs.json`. `script/archive` la fabrique et la vérifie, appelé par `release.yml` à chaque release et par le contrôle `archive` de `ci.yml` à chaque pull request. Les étapes de publication sont dans [docs/publier-une-version.md](../../../docs/publier-une-version.md).

## Ce que l'adresse `/zellige` engage

`/zellige` est l'onglet de l'administrateur : le panneau vide aujourd'hui, l'éditeur plus tard. L'affichage mural aura une autre adresse, choisie dans sa spécification.

## Ce qui reste libre

Le titre et l'icône de la barre latérale, le nom affiché de l'intégration, les textes et leurs clés, le contenu du diagnostic, les noms de modules et de paquets npm, l'empreinte ajoutée à l'adresse (`?v=…`).

Le socle n'introduit ni commande WebSocket, ni clé de stockage, ni identifiant de thème ou de gabarit.
