# Questions d'architecture ouvertes

Ce que les sources ne tranchent pas, ou ce qui dépend d'un essai sur un vrai panneau mural. Tant qu'une question est ici, personne ne la tranche en passant dans du code : on la pose au mainteneur, puis on note la décision dans [AGENTS.md](../../AGENTS.md) et on retire la question de cette page.

Chaque question donne les options, ce que disent les sources (numéros de règles de [backend](../home-assistant/backend.md), [frontend](../home-assistant/frontend.md) et [dépôt](../home-assistant/depot.md)), et un avis. L'avis est une proposition, pas une décision.

## À trancher avant la première spécification

### 1. Afficher un écran sur le mur, sans la barre latérale de Home Assistant

- **Ce que disent les sources.** Un panneau s'affiche dans le cadre de Home Assistant, et aucune option documentée ne masque la barre latérale (B-26). Le mode kiosque documenté appartient aux applications compagnon (B-27). Rien d'officiel pour une page autonome servie par une intégration. D'après Spook, la propriété `narrow` signale que la barre latérale est repliée, et un panneau peut exister à une adresse sans figurer dans la barre latérale.
- **Options.** (a) Un panneau Zellige, ouvert sur le mur par l'application compagnon Android ou un navigateur kiosque ; sur un écran étroit, la barre latérale devrait être repliée. (b) Une page autonome servie par l'intégration, avec sa propre connexion et sa propre authentification : plein écran maîtrisé, mais tout est à refaire et rien n'est documenté. (c) Un tableau de bord généré par une stratégie personnalisée (possible depuis Home Assistant 2026.5), avec l'en-tête des tableaux de bord.
- **Avis.** Commencer par (a), parce que Home Assistant fournit alors la connexion, les droits et les états. C'est un essai qui décide : ouvrir un panneau vide sur un écran de 480 px de large et regarder ce qui reste autour.
- **Pour trancher.** Un panneau mural réel : son modèle, la version de son navigateur embarqué, l'application qui affiche Home Assistant.

### 2. Module ou iframe

- **Ce que disent les sources.** L'iframe isole le panneau et permet n'importe quel framework, mais coupe l'accès aux éléments et aux dialogues de Home Assistant, et demande des contournements non documentés pour naviguer (B-04, B-24). Le module vit dans le document de Home Assistant et exclut React (B-05). Spook charge son panneau en iframe.
- **Options.** Iframe pour tout ; module pour tout ; module pour le mur et iframe pour l'éditeur.
- **Avis.** Le mur n'a besoin de rien de Home Assistant autour de lui : l'iframe lui convient et le protège des changements de l'interface. À confirmer avec l'essai de la question 1, car les marges de zone sûre et la barre latérale se comportent différemment.

### 3. La pile du frontend

- **Ce que disent les sources.** Le panneau doit être un élément personnalisé écrit en vraies classes (B-01, B-03). Home Assistant exige de rester fluide sur du matériel modeste (B-33). Spook : Lit pour ses cartes, Vue et Nuxt UI pour son panneau, dans un espace de travail npm à trois paquets, construit avec Vite et testé avec Vitest.
- **Options.** Lit partout ; Lit pour le mur et un framework plus riche pour l'éditeur ; des éléments personnalisés sans bibliothèque.
- **Avis.** Lit pour le mur, pour le poids. Décider l'éditeur à sa propre spécification. Dans tous les cas, un seul espace de travail npm avec un paquet partagé (types de `hass`, commandes, thèmes, table des domaines).

### 4. La cible de compilation

- **Ce que disent les sources.** Jamais en dessous des classes ES2015 (B-03). Spook vise ES2020 et note que les navigateurs antérieurs à Chrome 80 ne lisent pas cette syntaxe (B-34).
- **Pour trancher.** La version du navigateur embarqué des panneaux visés. Sans cette information, viser plus bas que Spook est la position prudente.

### 5. Le paquet construit : dans git ou dans l'archive de release

- **Ce que disent les sources.** La seule voie documentée par HACS pour livrer un paquet construit est l'archive de release (`zip_release` et `filename`, C-21). Spook ne versionne rien de construit et vérifie l'archive en intégration continue (C-22, C-23). Rien n'interdit de versionner le paquet.
- **Options.** Archive de release, comme Spook : dépôt propre, mais installer depuis la branche par défaut ne donne pas d'interface. Paquet versionné : fonctionne sans release, mais demande un contrôle « le paquet versionné correspond au source ».
- **Avis.** Archive de release.

### 6. La version minimale de Home Assistant

- **Ce que disent les sources.** Elle doit être la même dans `hacs.json`, dans les dépendances de développement et dans le README (C-04). Planchers relevés : 2026.3 pour les images de marque locales, 2026.8 pour les zones sûres, 2026.9 pour Probatio et `config_entry_id`, 2026.10 pour les motifs d'interruption traduits, 2026.11 pour la Marketplace.
- **Avis.** Zellige n'a aucun utilisateur à ménager : partir de la version stable du jour de la première release, et ne pas viser en dessous de 2026.11.

### 7. Le compte de la tablette murale

- **Ce que disent les sources.** Un panneau peut être réservé aux administrateurs, et chaque commande WebSocket doit dire si elle l'est (A-23). Spook réserve tout aux administrateurs.
- **Options.** Un seul panneau ouvert à tous, où seules les commandes d'écriture sont réservées aux administrateurs. Ou deux adresses : l'éditeur pour les administrateurs, l'affichage mural pour tous et hors de la barre latérale.
- **Avis.** Deux adresses : une tablette au mur ne devrait pas tourner avec un compte administrateur.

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
