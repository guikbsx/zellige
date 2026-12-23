# Quickstart

Prérequis : `script/setup`.

```sh
script/check            # tout : Ruff, tests, interface (poids compris), workflows, hassfest
script/build && script/develop
script/examples --rich  # quatorze pièces, dans un autre terminal
```

## Recherche (lots 1 à 3)

Dans le Home Assistant de développement, donner d'abord des étages à quelques pièces, deux étiquettes avec couleur, et masquer une entité. Puis suivre les scénarios 1 à 7 de l'histoire 1, à l'ordinateur et à 360 px de large, en clair et en sombre. Vérifier les noms de classes d'appareil et les couleurs d'étiquettes contre ceux que Home Assistant affiche.

## « Déplacer vers… » (lot 4)

Scénarios de l'histoire 2.

## Tableau de bord (lots 5 et 6)

1. Recharger la page de Home Assistant, ajouter un tableau « Zellige » depuis Paramètres, Tableaux de bord.
2. Créer depuis Zellige pour un écran adaptatif et un carré ; ouvrir avec le compte sans droits d'administrateur de `config/test-accounts.txt` ; appui, appui long, Échap, retour de « Maison ».
3. Vérifier : hauteur sans barre de défilement, pas de veille après une minute, aucun panneau de plus, `/zellige_wall` inchangé.
4. Ajouter une carte à la main dans un tableau, supprimer l'écran : ce tableau est gardé.
5. Recharger l'intégration, puis la désactiver : voir ce que montre le tableau.
6. Recommencer avec une vieille version du navigateur si l'on en a une.

## Navigation (lots 7 et 8)

Scénarios de l'histoire 4, dans un Chrome récent, un Safari, au téléphone, puis avec « moins de mouvement » et dans un navigateur sans transitions.

## Poids

`script/check frontend` à chaque lot : noter les poids des trois surfaces.
