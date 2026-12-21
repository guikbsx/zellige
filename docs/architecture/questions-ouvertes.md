# Questions d'architecture ouvertes

Ce que les sources ne tranchent pas, ou ce qui dépend d'un essai sur un vrai panneau mural. Tant qu'une question est ici, personne ne la tranche en passant dans du code : on la pose au mainteneur, puis on note la décision dans [AGENTS.md](../../AGENTS.md) et on retire la question de cette page.

Chaque question donne les options, ce que disent les sources (numéros de règles de [backend](../home-assistant/backend.md), [frontend](../home-assistant/frontend.md) et [dépôt](../home-assistant/depot.md)), et un avis. L'avis est une proposition, pas une décision.

## À trancher avant le plan du socle

Plus rien. Les questions 1 à 7 ont été tranchées le 2026-12-21 et sont notées dans la table du cadre technique d'[AGENTS.md](../../AGENTS.md) : la question 1 (« Affichage mural »), la question 2 (« Module ou iframe »), la question 3 (« Bibliothèque de l'interface »), la question 4 (« Navigateurs visés »), la question 5 (« Livraison du paquet construit »), la question 6 (« Version minimale de Home Assistant ») et la question 7 (« Comptes et adresses »). Les questions qui restent gardent leur numéro.

Il reste un essai à faire sur un vrai panneau mural, dès qu'il y en a un : ouvrir un panneau vide sur un écran de 480 px de large, regarder ce qui s'affiche autour (barre latérale, marges) et relever la version du navigateur embarqué. Trois décisions en dépendent et pourront être revues d'après ce qu'il montre : « Affichage mural », « Module ou iframe » et « Navigateurs visés ». Au 2026-12-21, aucun panneau de test n'est disponible.

## À trancher dans la spécification concernée

### 8. Une entrée de configuration, ou plusieurs

Une seule entrée (`single_config_entry`, A-05), plusieurs (une par panneau mural), ou une entrée avec des sous-entrées. **Avis :** une seule. Les écrans sont des données de l'éditeur, pas des entrées de configuration.

### 9. Le stockage des écrans

Un `Store` s'impose pour des structures modifiées par un éditeur (A-17 à A-20). Reste à choisir : un fichier pour tous les écrans ou un par écran, et la forme de la première version, puisque toute évolution passera par une migration.

### 10. Qui assemble pièces, appareils et entités

Une commande `zellige/…` côté backend, ou les commandes de registre de Home Assistant appelées par le frontend. La seconde voie ne duplique pas les droits, mais oblige le frontend à suivre les changements du registre des appareils (B-36, A-34).

### 11. Les données en direct

L'objet `hass` complet à chaque changement, avec un filtrage par carreau (B-12, B-13), ou un abonnement limité aux entités affichées. Rien d'officiel sur les abonnements côté intégration. À mesurer sur un vrai panneau avant de compliquer.

### 12. Les gestes

Appui, appui long, jauge verticale : aucune source ne les couvre. Une petite bibliothèque maison sur les événements pointeur, avec retour visuel, à essayer sur les navigateurs embarqués les plus anciens.

### 13. Le thème sombre

Côté produit, le mode (clair, sombre, auto) se choisit par écran mural : c'est proposé et non contesté, et le mode auto qui suit le soleil est une hypothèse (voir `docs/produit/decisions.md`). Côté sources, Spook suit le mode sombre de Home Assistant, pas celui du navigateur (B-29) : c'est la bonne règle pour l'éditeur. Reste à écrire comment le mur applique son propre mode sans dépendre du réglage du compte connecté.

### 14. Les composants de Home Assistant dans l'éditeur

Les sources déconseillent de construire sur les composants de l'interface (B-22, B-23). L'éditeur aimerait pourtant un sélecteur d'entité ou d'icône. Accepter le risque de casse à chaque version pour ces deux-là, ou les refaire.

### 15. L'outillage, les tests et l'intégration continue

- **Python.** `uv`, `pyproject.toml` et `prek`, comme Spook et comme le cœur (C-27), ou `pip` et des scripts, comme le gabarit. **Avis :** `uv` et `prek`.
- **Harnais de tests.** `pytest-homeassistant` (Spook) ou `pytest-homeassistant-custom-component` (cité par le gabarit). Les sources ne les départagent pas.
- **Contrôles dès le premier jour.** Le minimum sourcé : action HACS, hassfest, Ruff (C-16, C-18, C-26). Spook y ajoute les tests, le frontend, l'analyse des workflows, les labels de pull request et le brouillon de release.
- **Version du manifeste.** `0.0.0` réécrite depuis le tag à la release, comme Spook, ou tenue à la main.
- **Robot de dépendances.** Renovate ou Dependabot ; dans les deux cas, ne pas le laisser monter `homeassistant` (C-04).

### 16. `integration_type` et `iot_class`

`service` et `calculated` décrivent le mieux une interface sans appareils (A-03, A-04). Spook a pris `service` et `local_push`. La documentation n'a pas de catégorie faite pour ce cas.

### 17. Le reste

- **Images de marque.** À produire tôt (icône et logo, clair et sombre, simple et double densité), sinon l'action HACS échoue (C-12, C-13, C-17).
- **Fichiers de l'utilisateur.** Si Zellige stocke un jour des images, les ranger hors du dossier de l'intégration ou déclarer `persistent_directory` dans `hacs.json`.
- **Politique sur l'IA.** Celle de Home Assistant ne s'impose pas à ce dépôt (C-32). La reprendre ou non est un choix du mainteneur.
