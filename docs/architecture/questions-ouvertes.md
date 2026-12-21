# Questions d'architecture ouvertes

Ce que les sources ne tranchent pas, ou ce qui dépend d'un essai sur un vrai panneau mural. Tant qu'une question est ici, personne ne la tranche en passant dans du code : on la pose au mainteneur, puis on note la décision dans [AGENTS.md](../../AGENTS.md) et on retire la question de cette page.

Chaque question donne les options, ce que disent les sources (numéros de règles de [backend](../home-assistant/backend.md), [frontend](../home-assistant/frontend.md) et [dépôt](../home-assistant/depot.md)), et un avis. L'avis est une proposition, pas une décision.

## À trancher avant le plan du socle

Plus rien. Les questions 1 à 7 ont été tranchées le 2026-12-21 et sont notées dans la table du cadre technique d'[AGENTS.md](../../AGENTS.md) : la question 1 (« Affichage mural »), la question 2 (« Module ou iframe »), la question 3 (« Bibliothèque de l'interface »), la question 4 (« Navigateurs visés »), la question 5 (« Livraison du paquet construit »), la question 6 (« Version minimale de Home Assistant ») et la question 7 (« Comptes et adresses »). La question 15 l'a été le même jour (« Outils Python », « Contrôles en intégration continue », « Version du manifeste » et « Robot de dépendances »), ainsi que la question 16 (« Catégorie de l'intégration ») et les images de marque de la question 17 (« Images de marque »). Les questions 9 à 13 l'ont été avec la spécification de l'affichage mural (« Écrans », « Pièces, appareils, entités », « Données en direct », « Gestes » et « Clair ou sombre sur le mur »). Les questions qui restent gardent leur numéro.

Il reste un essai à faire sur un vrai panneau mural, dès qu'il y en a un : ouvrir un panneau vide sur un écran de 480 px de large, regarder ce qui s'affiche autour (barre latérale, marges) et relever la version du navigateur embarqué. Trois décisions en dépendent et pourront être revues d'après ce qu'il montre : « Affichage mural », « Module ou iframe » et « Navigateurs visés ». Au 2026-12-21, aucun panneau de test n'est disponible.

## À trancher dans la spécification concernée

### 8. Une entrée de configuration, ou plusieurs

Une seule entrée (`single_config_entry`, A-05), plusieurs (une par panneau mural), ou une entrée avec des sous-entrées. **Avis :** une seule. Les écrans sont des données de l'éditeur, pas des entrées de configuration.

### 14. Les composants de Home Assistant dans l'éditeur

Les sources déconseillent de construire sur les composants de l'interface (B-22, B-23). L'éditeur aimerait pourtant un sélecteur d'entité ou d'icône. Accepter le risque de casse à chaque version pour ces deux-là, ou les refaire.

### 17. Le reste

- **Fichiers de l'utilisateur.** Si Zellige stocke un jour des images, les ranger hors du dossier de l'intégration ou déclarer `persistent_directory` dans `hacs.json`.
- **Politique sur l'IA.** Celle de Home Assistant ne s'impose pas à ce dépôt (C-32). La reprendre ou non est un choix du mainteneur.
