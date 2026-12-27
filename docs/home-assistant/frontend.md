# Règles Home Assistant : le frontend

Ce que les sources demandent à l'interface de Zellige : chargement du panneau, données en direct, composants de Home Assistant, plein écran, thèmes, langue, matériel modeste, gestes, cartes et stratégies.

Chaque règle renvoie à la ligne de sa source, au commit noté dans [sources.md](sources.md). Une règle qui vient de Spook ou du gabarit communautaire, et pas de la documentation officielle, le dit. Les numéros ne changent plus : une règle retirée garde le sien, marquée « retirée ». Les questions que ces règles laissent ouvertes sont dans [../architecture/questions-ouvertes.md](../architecture/questions-ouvertes.md).

## 1. Chargement du panneau et propriétés reçues

### B-01 Le panneau est un élément personnalisé, quel que soit le framework

- **Règle.** Livrer le panneau (éditeur comme mur) sous la forme d'un élément personnalisé défini avec `customElements.define`. La bibliothèque interne est libre tant qu'elle produit cet élément.
- **Pourquoi.** C'est le seul contrat de chargement que Home Assistant documente pour un panneau.
- **Source.** [doc développeurs · frontend/custom-ui/panel.md, l. 7][b1]

### B-02 Propriétés posées par Home Assistant : `hass`, `narrow`, `route` et `panel`

- **Règle.** Exposer des setters pour `hass`, `narrow`, `route` (`prefix` et `path`, pour des pages à l'intérieur du panneau) et `panel` (configuration dans `panel.config`, à côté d'une clé `_panel_custom` ajoutée par Home Assistant). Les quatre sont documentées.
- **Pourquoi.** Home Assistant passe ses données en posant des propriétés sur l'élément, pas par des attributs ni des événements.
- **Piège.** Ces quatre noms sont à Home Assistant, même quand l'élément n'en lit qu'une partie : ne jamais en réutiliser un pour son propre état. Zellige avait appelé `route` l'endroit où se trouve l'éditeur ; Home Assistant l'a écrasé par `{ prefix, path }` et le panneau restait blanc, ce que ni les tests (qui ne posent pas `route`) ni un faux `hass` ne montraient. Le test de `zellige-panel.test.ts` pose maintenant `route` et `narrow` comme le fait Home Assistant. (Constat du 2026-12-22, dans un vrai Home Assistant de développement.)
- **Sources.** [doc développeurs · frontend/custom-ui/panel.md, l. 81][b2] · [doc développeurs · frontend/custom-ui/panel.md, l. 88][b3] · [doc développeurs · frontend/custom-ui/panel.md, l. 87][b4]

### B-03 Classes JavaScript standard, jamais d'éléments transpilés en ES5

- **Règle.** Définir l'élément avec une vraie classe ES2015 ou plus récente ; ne pas transpiler les éléments personnalisés en ES5.
- **Pourquoi.** Le panneau est chargé à la fois dans la version moderne et dans la version ancienne de l'interface, et les éléments transpilés en fonctions ES5 n'y sont pas pris en charge.
- **Source.** [doc développeurs · frontend/custom-ui/panel.md, l. 94][b5]

### B-04 Mode iframe : isolation, mais coupé du document de Home Assistant

- **Règle.** En mode iframe (`embed_iframe`), Home Assistant crée l'élément dans un iframe et lui passe quand même `hass`. On gagne l'isolation (pas de conflit de composants, frameworks hors Shadow DOM possibles), mais les éléments `ha-*` n'y fonctionnent pas et un lien ordinaire s'ouvre dans l'iframe : passer par la fenêtre parente pour naviguer.
- **Pourquoi.** La doc ne promet que l'isolation. Le reste vient du billet d'origine du mode iframe et de ce que Spook constate en production.
- **Sources.** [doc développeurs · frontend/custom-ui/panel.md, l. 73][b88] · [doc développeurs · blog/2018-06-01-071-custom-panels.md, l. 21][b6] · [Spook · frontend/README.md, l. 223][b7] · [Spook · frontend/README.md, l. 218][b8]

### B-05 Mode module : même document, mêmes contraintes qu'une carte

- **Règle.** En mode module (sans iframe), l'élément vit dans l'arbre et le Shadow DOM de Home Assistant. Toute bibliothèque qui produit un élément personnalisé standard convient ; Lit est le choix conseillé. Livrer sa propre copie de la bibliothèque dans le paquet.
- **Pourquoi.** L'élément partage la page avec ceux de Home Assistant. L'ancienne doc excluait React ; la nouvelle ne cite aucune bibliothèque interdite.
- **Sources.** [doc développeurs · frontend/custom-ui/index.md, l. 33][b9] · [doc développeurs · frontend/custom-ui/index.md, l. 35][b84]

### B-06 Enregistrer le panneau depuis l'intégration, réservé aux administrateurs si besoin

- **Règle.** Enregistrer le panneau depuis le code Python avec `panel_custom.async_register_panel` (options `webcomponent_name`, `module_url`, `embed_iframe`, `require_admin`, `sidebar_title`, `sidebar_icon`), plutôt que de demander à l'utilisateur un bloc YAML `panel_custom`. Le retirer au déchargement avec `frontend.async_remove_panel`.
- **Pourquoi.** C'est la voie documentée pour livrer un panneau dans une intégration, et Spook fait de même.
- **Sources.** [doc développeurs · frontend/custom-ui/panel.md, l. 77][b85] · [doc développeurs · frontend/custom-ui/panel.md, l. 103][b86] · [doc développeurs · frontend/custom-ui/panel.md, l. 72][b87] · [Spook · spook/frontend/panel.py, l. 221][b10]

### B-07 Servir le paquet construit depuis l'intégration, sous `/api/<domaine>/…`

- **Règle.** Servir le frontend construit depuis le dossier de l'intégration avec `hass.http.async_register_static_paths([StaticPathConfig(..., cache_headers=True)])`, sous un chemin `/api/...`, et une seule fois par processus. Ne pas le déposer dans `www/` : `/local` est servi sans authentification.
- **Pourquoi.** Le service worker du frontend ne met rien en cache sous `/api/`, une route ne peut pas être retirée, et `/local` est public.
- **Sources.** [Spook · spook/frontend/static_files.py, l. 34][b11] · [Spook · spook/frontend/static_files.py, l. 43][b12] · [doc développeurs · frontend/custom-ui/resources.md, l. 16][b13]

### B-08 Empreinte du contenu dans l'URL du point d'entrée

- **Règle.** Garder un nom fixe pour le fichier d'entrée et ajouter `?v=<hash du contenu>` à `module_url`, pas le numéro de version. Les autres fichiers portent un hash dans leur nom.
- **Pourquoi.** Les fichiers sont servis avec un mois de cache ; sans changement d'URL, un navigateur garde l'ancienne version.
- **Source.** [Spook · spook/frontend/panel.py, l. 100][b14]

### B-09 Panneau en iframe : un seul fichier de script

- **Règle.** Construire le panneau en un seul script, sans morceaux chargés à la demande, avec une feuille de style à nom fixe que l'élément relie lui-même.
- **Pourquoi.** Home Assistant charge l'entrée avec la version dans la chaîne de requête ; un morceau réimporterait l'entrée sans elle et chargerait une seconde copie de l'application.
- **Source.** [Spook · frontend/panel/vite.config.ts, l. 97][b15]

### B-10 Précompresser les fichiers

- **Règle.** Écrire un `.br` et un `.gz` à côté de chaque script, feuille de style, SVG et JSON au moment de la construction.
- **Pourquoi.** Home Assistant ne compresse rien de ce qu'il sert depuis un chemin statique ; il envoie la version compressée si elle existe.
- **Source.** [Spook · frontend/README.md, l. 40][b16]

### B-11 Définir l'élément une seule fois

- **Règle.** Protéger `customElements.define` par `customElements.get(...)`. Les noms de balises, de commandes et de fichiers d'entrée sont définitifs une fois publiés.
- **Pourquoi.** Le même paquet peut se retrouver deux fois sur une page, et renommer casse les configurations des utilisateurs.
- **Sources.** [Spook · frontend/README.md, l. 98][b17] · [Spook · frontend/README.md, l. 268][b18]

## 2. Données en direct, services, WebSocket

### B-12 Lire les états dans `hass.states`, détecter les changements par identité

- **Règle.** Lire l'état d'une entité dans `hass.states[entity_id]`. Pour décider s'il faut redessiner un carreau, comparer l'objet d'état avec `!==` au lieu d'une comparaison profonde.
- **Pourquoi.** À chaque changement, Home Assistant crée de nouveaux objets pour ce qui a changé seulement.
- **Source.** [doc développeurs · frontend/reference/hass-object.md, l. 10][b19]

### B-13 Ne pas tout redessiner à chaque nouveau `hass`

- **Règle.** À chaque nouveau `hass`, ne mettre à jour que les carreaux dont l'entité a changé (filtrage par entité dans `shouldUpdate` ou équivalent). C'est d'autant plus important sur le mur.
- **Pourquoi.** Recevoir `hass` en propriété déclenche le rendu du composant et de tous ses enfants à chaque changement de n'importe quelle entité.
- **Source.** [doc développeurs · blog/2026-03-25-frontend-lazy-context.md, l. 18][b20]

### B-14 `hass` se reçoit, il ne se va pas chercher

- **Règle.** Ne jamais lire `hass` dans le DOM (`document.querySelector('home-assistant').hass`) ; utiliser uniquement ce que Home Assistant pose sur l'élément.
- **Pourquoi.** La doc réserve cette lecture à l'exploration dans les outils du navigateur.
- **Source.** [doc développeurs · frontend/development/run.md, l. 128][b21]

### B-15 Appeler un service avec `hass.callService` et attendre la promesse

- **Règle.** Piloter les entités avec `hass.callService(domain, service, data)`, attendre la promesse et afficher l'échec sur le carreau. Les méthodes `call*` sont asynchrones.
- **Pourquoi.** C'est l'API documentée pour appeler une action. Par défaut, Home Assistant affiche aussi un message en cas d'échec (`notifyOnError`) : le couper si le carreau montre déjà l'erreur.
- **Source.** [doc développeurs · frontend/reference/hass-object.md, l. 79][b22]

### B-16 Commandes de l'intégration par `hass.callWS`, pas par REST

- **Règle.** Parler au backend Zellige par des commandes WebSocket appelées avec `hass.callWS({ type: "zellige/...", ... })`, pas par `hass.callApi`.
- **Pourquoi.** La doc réserve les nouvelles fonctions aux commandes WebSocket, et dit que les panneaux personnalisés appellent les leurs ainsi.
- **Sources.** [doc développeurs · frontend/reference/hass-object.md, l. 95][b23] · [doc développeurs · frontend/extending/websocket-api.md, l. 130][b24]

### B-17 Une commande = deux fichiers jumeaux, nommés `domaine/zone/verbe`

- **Règle.** Pour chaque commande, un fichier Python côté intégration et un fichier TypeScript côté frontend (forme de la réponse et fonction d'appel). Noms en minuscules `zellige/<zone>/<verbe>`.
- **Pourquoi.** C'est la convention de Spook, qui garde les deux côtés alignés.
- **Sources.** [Spook · frontend/README.md, l. 236][b25] · [Spook · frontend/README.md, l. 290][b26]

### B-18 Prévoir l'intégration en cours de rechargement

- **Règle.** Traiter un code d'erreur dédié (`not_loaded`) renvoyé quand l'intégration se recharge, et réessayer plus tard au lieu d'afficher une panne.
- **Pourquoi.** Une commande appelée pendant un rechargement échoue alors que rien n'est cassé.
- **Source.** [Spook · frontend/README.md, l. 249][b27]

### B-19 Abonnements : toujours se désabonner

- **Règle.** Les données hors `hass` (configuration des écrans, mises à jour poussées par Zellige) passent par un abonnement WebSocket (`hass.connection.subscribeMessage`). Garder la fonction de désabonnement et l'appeler dans `disconnectedCallback`.
- **Pourquoi.** Les abonnements gardent les données synchronisées et doivent être libérés quand l'élément quitte la page.
- **Sources.** [doc développeurs · frontend/architecture/index.md, l. 51][b28] · [doc développeurs · frontend/architecture/data.md, l. 64][b29]

### B-20 Contextes Lit : pour les cartes, pas un contrat de panneau

- **Règle.** Les contextes (`statesContext`, `internationalizationContext`, etc., événement `context-request` pour le JavaScript simple) sont la voie recommandée pour les cartes. Ils sont exportés depuis le code interne du frontend, `@transform` y est réservé, et plusieurs contextes sont déjà dépréciés : ne pas en faire la base d'un panneau, surtout en iframe où l'arbre de Home Assistant n'existe pas.
- **Pourquoi.** La doc les décrit pour les composants du frontend et les cartes ; rien ne les garantit à un panneau.
- **Sources.** [doc développeurs · frontend/custom-ui/card.md, l. 120][b30] · [doc développeurs · blog/2026-03-25-frontend-lazy-context.md, l. 60][b31] · [doc développeurs · blog/2026-05-04-frontend-context-groups-decorators.md, l. 50][b32]

### B-21 Typer `hass` à la main, au plus juste

- **Règle.** Écrire soi-même les types des seuls champs de `hass` utilisés, et les compléter au fur et à mesure.
- **Pourquoi.** Home Assistant ne publie pas de types pour `hass`, et une copie de ceux du frontend vieillirait sans qu'on s'en aperçoive.
- **Source.** [Spook · frontend/shared/src/hass.ts, l. 5][b33]

## 3. Composants de Home Assistant

### B-22 Ne pas construire sur les composants `ha-*`

- **Règle.** Ne pas réutiliser `ha-button`, `ha-switch`, `ha-slider`, `ha-form`, etc. dans les carreaux ni dans l'éditeur. Ils changent d'API à chaque version (passage à Web Awesome, renommages, suppressions) et n'existent pas dans un iframe.
- **Pourquoi.** La doc dit qu'il n'existe pas de bibliothèque de composants publique : rien n'est promis, tout peut changer à chaque version.
- **Sources.** [doc développeurs · frontend/custom-ui/index.md, l. 37][b89] · [doc développeurs · blog/2026-03-25-frontend-component-updates-2026.4.md, l. 12][b34] · [doc développeurs · blog/2026-07-31-frontend-component-updates-2026.8.md, l. 17][b35]

### B-23 Ne pas dépendre des variables CSS `--ha-*` ni `--mdc-*`

- **Règle.** Les thèmes Zellige définissent leurs propres variables et ne lisent pas les jetons du frontend de Home Assistant, qui sont retirés ou renommés d'une version à l'autre.
- **Pourquoi.** Les billets de 2026 suppriment plusieurs jetons (interrupteur, ombres, `--mdc-*`, dont toute la typographie en 2026.11).
- **Sources.** [doc développeurs · blog/2026-10-28-frontend-component-updates-2026.11.md, l. 49][b90] · [doc développeurs · blog/2026-05-04-frontend-component-updates-2026.5.md, l. 116][b36] · [doc développeurs · blog/2026-05-27-frontend-component-updates-2026.6.md, l. 47][b37]

### B-24 Navigation et dialogues de Home Assistant depuis un iframe : non documenté

- **Règle.** Pour ouvrir une page de Home Assistant ou la fiche d'une entité depuis l'iframe, Spook passe par `window.parent.customPanel` (`navigate`, événement `hass-more-info`). C'est interne et non documenté : l'isoler dans un seul module et prévoir un repli.
- **Pourquoi.** La seule référence est le code de Spook.
- **Sources.** [Spook · frontend/panel/src/hass.ts, l. 8][b38] · [Spook · frontend/panel/src/hass.ts, l. 89][b39]

### B-25 Actions standard : l'événement `hass-action` existe pour les cartes

- **Règle.** Pour un carreau qui doit faire ce que font les cartes natives (plus d'infos, naviguer, confirmation), on peut émettre `hass-action` avec `{ config, action: "tap" | "hold" }`. C'est documenté pour les cartes, pas pour les panneaux, et sans effet dans un iframe.
- **Pourquoi.** Home Assistant applique alors l'action avec ses propres textes et retours.
- **Source.** [doc développeurs · blog/2023-07-07-action-event-custom-cards.md, l. 11][b40]

## 4. Plein écran, mode kiosque

### B-26 Un panneau est plein écran, mais garde la barre latérale de Home Assistant

- **Règle.** Partir du principe qu'un panneau s'affiche dans le cadre de Home Assistant (barre latérale, éventuellement repliée quand `narrow` vaut vrai). Aucune option documentée ne masque la barre latérale pour un panneau. Le panneau est responsable de toute sa page : sur un écran étroit, il fournit lui-même un en-tête et un moyen d'ouvrir la barre latérale.
- **Pourquoi.** La doc place le panneau à côté de la barre latérale et lui laisse le reste.
- **Par l'utilisateur.** La personne peut la masquer sur un appareil donné : profil, « This browser » (« This mobile app » dans l'application compagnon), « Always hide the sidebar ». C'est un réglage, pas une option du panneau : Zellige ne le pose pas. La doc renvoie ensuite au bouton en haut à gauche, qu'un panneau doit fournir lui-même ; l'application compagnon a aussi un geste « Show sidebar ».
- **Sources.** [doc développeurs · frontend/custom-ui/panel.md, l. 90][b91] · [doc développeurs · frontend/custom-ui/panel.md, l. 7][b41] · [Spook · frontend/panel/src/main.ts, l. 41][b42] · [doc utilisateur · dashboards/customizing-the-sidebar, l. 92][b98] · [doc application · integrations/gestures.md, l. 26][b99]

### B-27 Le mode kiosque documenté appartient aux applications compagnon

- **Règle.** Ne pas compter sur `kiosk_mode/set` ni `?external_auth=1` pour le mur. Ce sont des messages du « bus externe » entre une application native qui embarque le frontend (Android, iOS) et le frontend.
- **Pourquoi.** Ces messages vont de l'application vers le frontend et exigent un pont JavaScript natif.
- **Sources.** [doc développeurs · frontend/reference/external-bus.md, l. 7][b43] · [doc développeurs · frontend/reference/external-bus.md, l. 272][b44] · [doc développeurs · frontend/reference/external-auth.md, l. 11][b45]

### B-28 Zones sûres : gérées par défaut depuis 2026.8

- **Règle.** Laisser Home Assistant ajouter les marges de zone sûre, ou déclarer `handle_safe_area: true` et les gérer soi-même avec `--safe-area-inset-*` (transmises dans l'iframe).
- **Pourquoi.** Les panneaux personnalisés reçoivent ces marges par défaut depuis 2026.8.
- **Sources.** [doc développeurs · blog/2026-07-31-frontend-component-updates-2026.8.md, l. 149][b46] · [doc développeurs · blog/2026-07-31-frontend-component-updates-2026.8.md, l. 160][b47] · [doc développeurs · frontend/custom-ui/panel.md, l. 75][b92]

## 5. Thèmes

### B-29 Suivre le mode sombre de Home Assistant, pas celui du navigateur

- **Règle.** Choisir entre la variante claire et la variante sombre d'un thème Zellige selon `hass.themes.darkMode === true` (clair tant que la valeur n'est pas `true`), et non selon `prefers-color-scheme`. Désactiver le mode couleur automatique des bibliothèques.
- **Pourquoi.** On peut avoir Home Assistant en sombre sur un système clair ; juste après le chargement, `darkMode` peut ne pas être encore connu. Limite connue (Spook) : un thème sans section `modes` est annoncé clair même si ses couleurs sont sombres. Depuis le 2026-12, Spook regarde alors le fond de la page parente.
- **Sources.** [Spook · frontend/panel/src/theme.ts, l. 87][b48] · [Spook · frontend/panel/src/theme.ts, l. 72][b108] · [Spook · frontend/panel/vite.config.ts, l. 60][b49]

## 6. Langue et formats

### B-30 Textes de l'interface dans `translations/<langue>.json`, chargés par `config_panel`

- **Règle.** Mettre les textes de l'interface dans les fichiers de traduction de l'intégration (`translations/en.json`, `translations/fr.json`, complets et plats, sans `strings.json`), sous la section `config_panel`. Les charger avec `hass.loadBackendTranslation("config_panel", "zellige")` et les lire avec `hass.localize("component.zellige.config_panel.<clé>")`. `loadBackendTranslation` est documenté. La section `config_panel` est citée pour les intégrations qui apportent leur propre panneau, sans que son format soit décrit : pour cela, suivre Spook.
- **Pourquoi.** Une intégration personnalisée livre elle-même ses fichiers de traduction finis ; Spook sert ses deux frontends par cette section.
- **Sources.** [doc développeurs · frontend/reference/hass-object.md, l. 113][b93] · [doc développeurs · core/integrations/translations.md, l. 50][b94] · [doc développeurs · core/integrations/translations.md, l. 337][b50] · [Spook · frontend/shared/src/localize.ts, l. 46][b51] · [Spook · frontend/shared/src/localize.ts, l. 5][b52]

### B-31 Valeurs d'état mises en forme par Home Assistant

- **Règle.** Afficher les valeurs avec `hass.formatEntityState`, `hass.formatEntityAttributeValue` et `hass.formatEntityName` (ce dernier depuis 2026.4) au lieu de formater soi-même nombres, unités et dates. Pour le reste, lire `hass.language` et `hass.locale`, documentés sans le détail de leurs champs (`time_format` et `time_zone` viennent de Spook).
- **Pourquoi.** Ces fonctions appliquent la langue, le format des nombres, des dates, le fuseau et l'unité choisis dans le profil.
- **Sources.** [doc développeurs · frontend/reference/hass-object.md, l. 117][b53] · [doc développeurs · blog/2026-05-11-format-entity-name-helper.md, l. 11][b54] · [doc développeurs · frontend/reference/hass-object.md, l. 39][b107]

### B-32 Déclarer la langue du document de l'iframe

- **Règle.** En mode iframe, poser `document.documentElement.lang = hass.language` et le tenir à jour.
- **Pourquoi.** Le document de l'iframe ne dit rien de sa langue, et un lecteur d'écran lit alors avec la mauvaise voix.
- **Source.** [Spook · frontend/panel/src/language.ts, l. 4][b55]

## 7. Navigateurs, poids, matériel modeste

### B-33 Viser le matériel modeste

- **Règle.** Budget de poids vérifié en intégration continue, rendu minimal, aucune ressource chargée depuis Internet (polices et icônes livrées dans le paquet).
- **Pourquoi.** Home Assistant veut que son interface soit rapide sur un téléphone d'entrée de gamme et marche encore sur une vieille tablette, et une installation peut être hors ligne.
- **Sources.** [doc développeurs · frontend/index.md, l. 21][b56] · [Spook · frontend/README.md, l. 194][b57] · [Spook · frontend/README.md, l. 84][b58]

### B-34 Cible de compilation : décider pour les vieux navigateurs embarqués

- **Règle.** Fixer explicitement la cible (Spook : ES2020) et la vérifier sur la plus vieille WebView des panneaux muraux. En dessous de Chrome 80, `?.` et `??` ne se lisent pas et l'élément ne s'affiche pas.
- **Pourquoi.** La version ancienne de l'interface de Home Assistant descend jusqu'à Chrome 67 et Safari 15.4 : c'est écrit dans la configuration de son frontend, et Spook dit la même chose. La page de la doc donne encore Chrome 59 et Safari 12, mais elle renvoie à ce fichier, qui fait foi.
- **Sources.** [frontend · .browserslistrc, l. 39][b95] · [Spook · frontend/README.md, l. 307][b59] · [Spook · frontend/README.md, l. 308][b60] · [doc développeurs · frontend/index.md, l. 24][b61]

## 8. Gestes et accessibilité

### B-35 Respecter `prefers-reduced-motion`, garder la structure accessible

- **Règle.** Couper les animations sous `@media (prefers-reduced-motion: reduce)` ; une liste virtualisée garde `aria-setsize` et `aria-posinset`. Rien d'officiel sur l'appui long ni le glisser : voir « Non trouvé ».
- **Pourquoi.** Spook le fait sur ses cartes animées ; le billet 2026.7 montre l'attente d'accessibilité de l'équipe pour ses propres listes.
- **Sources.** [Spook · frontend/dashboard/src/elements/time-set-feature.ts, l. 683][b62] · [doc développeurs · blog/2026-06-23-frontend-component-updates-2026.7.md, l. 44][b63]

## 9. Registres et images

### B-36 Registre des appareils : lire `config_entry_id`

- **Règle.** Si l'éditeur liste des appareils (`config/device_registry/list`), lire `config_entry_id` et `config_subentry_id`, accepter les appareils enfants (`parent_device_id`, champs réduits) et supprimer un appareil avec `config/device_registry/remove`.
- **Pourquoi.** Les anciens champs disparaissent en 2027.8 et `remove_config_entry` en 2027.9.
- **Source.** [doc développeurs · blog/2026-08-19-device-registry-websocket-api-changes.md, l. 35][b64]

### B-37 Icône et logo dans `brand/`

- **Règle.** Livrer `brand/icon.png`, `brand/logo.png` (et les variantes `dark_` et `@2x`) dans l'intégration.
- **Pourquoi.** Depuis 2026.3, une intégration personnalisée fournit ses propres images de marque, prioritaires sur le CDN.
- **Source.** [doc développeurs · blog/2026-02-24-brands-proxy-api.md, l. 11][b65]

## 10. Cartes et stratégies de tableaux de bord

### B-38 Une intégration charge elle-même son script sur toutes les pages

- **Règle.** Pour une carte ou du code livré par l'intégration : servir le fichier par `async_register_static_paths` dans `async_setup`, l'ajouter par `add_extra_js_url` dans `async_setup_entry` et le retirer par `remove_extra_js_url` au déchargement ; `frontend` et `http` sont dans `dependencies`. Aucune ressource de tableau de bord n'est créée à la place de la personne.
- **Pourquoi.** C'est la voie documentée ; le script est chargé au prochain chargement de Home Assistant.
- **Sources.** [doc développeurs · marketplace/guides/integrations.md, l. 104][b100] · [doc développeurs · marketplace/guides/integrations.md, l. 158][b101]

### B-39 Une stratégie est un élément `ll-strategy-dashboard-<nom>`, inscrit dans `window.customStrategies`

- **Règle.** Une méthode statique `generate(config, hass)` rend la configuration du tableau ; `configRequired` et `getConfigElement()` font choisir les réglages avant la création ; `registryDependencies` dit quand recalculer.
- **Pourquoi.** C'est ainsi qu'une stratégie paraît sous « Tableaux de bord communautaires ».
- **Sources.** [doc développeurs · frontend/custom-ui/strategy.md, l. 21][b102] · [doc développeurs · frontend/custom-ui/strategy.md, l. 183][b103] · [doc développeurs · frontend/custom-ui/strategy.md, l. 244][b104]

### B-40 Une carte reçoit `setConfig` puis `hass`

- **Règle.** `setConfig(config)` refuse une configuration incomplète en levant une erreur ; `hass` est posé à chaque changement ; `getCardSize()` dit la hauteur.
- **Pourquoi.** C'est le contrat documenté d'une carte.
- **Sources.** [doc développeurs · frontend/custom-ui/card.md, l. 80][b105] · [doc développeurs · frontend/custom-ui/card.md, l. 81][b106]

## Ce que fait Spook

- Pile technique : un espace de travail npm (`shared`, `dashboard`, `panel`). Cartes en Lit ; panneau en Vue avec Nuxt UI et Tailwind, chargé dans un iframe. ([Spook · frontend/README.md, l. 8][b66])
- Cartes : un seul module ES chargé sur toutes les pages par `add_extra_js_url`. ([Spook · spook/frontend/dashboard_bundle.py, l. 4][b67])
- Construction : Vite, cible `es2020`, sortie dans `custom_components/spook/static/` (hors git, construit à la publication). ([Spook · frontend/README.md, l. 306][b68])
- Tests : Vitest en trois projets, happy-dom pour les cartes ; ESLint et Prettier, vérification de types (`vue-tsc` pour le panneau). ([Spook · frontend/README.md, l. 26][b69])
- Intégration continue : lint, types, tests, construction, budget de poids, puis vérification que l'archive contient le paquet et que le panneau tient en un seul script. ([Spook · .github/workflows/frontend.yaml, l. 163][b70])
- Livraison : servi par l'intégration sous `/api/spook/static/` avec cache d'un mois, hash du contenu dans l'URL. ([Spook · spook/frontend/static_files.py, l. 78][b71])
- Réception de `hass` : `<spook-panel>` reçoit `hass` par un setter et le transmet à l'application Vue sous forme de ref. ([Spook · frontend/README.md, l. 212][b72])
- Enregistrement : `panel_custom.async_register_panel` avec iframe et accès administrateur. ([Spook · spook/frontend/panel.py, l. 3][b73])
- Essai local : un script lance la dernière Home Assistant stable dans Docker avec Spook monté depuis le dépôt. ([Spook · frontend/README.md, l. 319][b74])

## Changements récents

- 2026-02-24 : images de marque locales (`brand/`), servies par une API locale authentifiée, à partir de 2026.3. ([doc développeurs · blog/2026-02-24-brands-proxy-api.md, l. 63][b75])
- 2026-03-25 : contextes paresseux (`LazyContext`), `@transform` réservé au code de Home Assistant. ([doc développeurs · blog/2026-03-25-frontend-lazy-context.md, l. 22][b76])
- 2026-03-25 (2026.4) : `ha-textfield` remplacé par `ha-input`, suppression prévue en 2026.5. ([doc développeurs · blog/2026-03-25-frontend-component-updates-2026.4.md, l. 19][b77])
- 2026-05-04 : groupes de contextes, dix contextes dépréciés (`localizeContext`, `themesContext`…), sans échéance. ([doc développeurs · blog/2026-05-04-frontend-context-groups-decorators.md, l. 48][b78])
- 2026-05-04 (2026.5) : `ha-switch`, `ha-checkbox` passés à Web Awesome, jetons supprimés. ([doc développeurs · blog/2026-05-04-frontend-component-updates-2026.5.md, l. 35][b79])
- 2026-05-27 (2026.6) : `ha-radio` supprimé, barre supérieure réécrite, `@consumeLocalize`. ([doc développeurs · blog/2026-05-27-frontend-component-updates-2026.6.md, l. 42][b80])
- 2026-06-23 (2026.7) : tailles courtes (`s`, `m`), `narrowViewportContext`. ([doc développeurs · blog/2026-06-23-frontend-component-updates-2026.7.md, l. 93][b81])
- 2026-07-31 (2026.8) : zones sûres pour les panneaux personnalisés, option `handle_safe_area`. ([doc développeurs · blog/2026-07-31-frontend-component-updates-2026.8.md, l. 151][b82])
- 2026-08-19 : registre des appareils par WebSocket, anciens champs supprimés en 2027.8, `remove_config_entry` en 2027.9. ([doc développeurs · blog/2026-08-19-device-registry-websocket-api-changes.md, l. 94][b83])
- 2026-10-16 : la documentation des développeurs déménage vers `contributors.home-assistant.io`, et ses pages sont réécrites. Les liens de cette page y mènent depuis le 2026-12-21. Règles corrigées à cette occasion : B-01 à B-06, B-14 à B-16, B-22, B-23, B-26, B-28, B-30, B-31, B-33 et B-34.
- 2026-10-28 (2026.11) : `ha-md-list` et `ha-formfield` supprimés, `--mdc-typography-*` sans effet (voir B-23). ([doc développeurs · blog/2026-10-28-frontend-component-updates-2026.11.md, l. 49][b90])
- 2026-12-27 : relecture de Spook. B-29 note la limite de `darkMode` avec un thème sans section `modes` ([Spook · frontend/panel/src/theme.ts, l. 72][b108]) ; la source « format des valeurs » de B-31, qui menait à la page des gestes par un numéro de lien en double, est corrigée.
- 2026-10-28 (2026.11) : un thème de Home Assistant peut peindre le fond de tous les panneaux. Zellige peint le sien. ([doc développeurs · blog/2026-10-28-frontend-component-updates-2026.11.md, l. 53][b96])
- 2026-11-25 (2026.12) : `ha-list` et ses variantes supprimés, plus aucun composant Material Web dans l'interface (voir B-22). ([doc développeurs · blog/2026-11-25-frontend-component-updates-2026.12.md, l. 15][b97])
- 2026-12-23 : B-38 à B-40 ajoutées pour les tableaux de bord (specs/007-search-dashboards-motion).
- 2026-12-22 : B-26 dit le réglage « Always hide the sidebar », lu dans la documentation des utilisateurs.
- Cas où deux sources se contredisent : la page d'accueil du frontend annonce Chrome 59 et Safari 12 comme planchers, son fichier de configuration dit Chrome 67 et Safari 15.4 (voir B-34).

## Non trouvé

1. Chargement : pas de limites documentées du mode iframe (taille, cookies, `ha-*`), ni de l'option `config_panel_domain`. Les autres options et la propriété `route` sont désormais documentées.
2. Aucun composant « garanti stable » pour un panneau : la doc dit maintenant que cette garantie n'existe pas (B-22).
3. `subscribeEntities` : pas de doc d'usage depuis un panneau. `hass.connection.subscribeMessage` est documenté (B-19).
4. Aucune option officielle pour qu'un panneau masque lui-même la barre latérale ou l'en-tête, aucun mode kiosque côté navigateur, aucune page autonome authentifiée servie par une intégration. Restent le réglage de l'utilisateur (B-26) et le bus externe des applications compagnon (`kiosk_mode/set`). Spook ne fait pas de mode kiosque.
5. Pas de doc officielle des variables de thème de Home Assistant pour un panneau, ni de `hass.themes.darkMode` : la doc cite `hass.themes`, sans ses champs (le détail vient de Spook). Rien sur l'injection de thèmes livrés comme modules de code.
6. Le format de la section de traduction `config_panel` : la doc la cite sans la décrire. Les champs de `hass.locale` non plus.
7. Rien sur l'écart entre la page du frontend et son fichier de configuration à propos des vieux navigateurs (B-34).
8. Rien sur l'appui long, le glisser, les jauges tactiles, les cibles de toucher ou les contrastes. `hold_action` et `hass-action` concernent les cartes ; le retour haptique (`haptic`) passe uniquement par le bus externe des applications compagnon.

[b1]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/custom-ui/panel.md?plain=1#L7
[b2]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/custom-ui/panel.md?plain=1#L81
[b3]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/custom-ui/panel.md?plain=1#L88
[b4]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/custom-ui/panel.md?plain=1#L87
[b5]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/custom-ui/panel.md?plain=1#L94
[b6]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2018-06-01-071-custom-panels.md?plain=1#L21
[b7]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/README.md?plain=1#L223
[b8]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/README.md?plain=1#L218
[b9]: https://github.com/home-assistant/contributors.home-assistant.io/blob/734df15800e735723b1ecfac3ca59291e8a2fdd1/src/content/docs/frontend/custom-ui/index.md?plain=1#L33
[b10]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/panel.py#L221
[b11]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/static_files.py#L34
[b12]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/static_files.py#L43
[b13]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/custom-ui/resources.md?plain=1#L16
[b14]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/panel.py#L100
[b15]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/frontend/panel/vite.config.ts#L97
[b16]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/README.md?plain=1#L40
[b17]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/README.md?plain=1#L98
[b18]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/README.md?plain=1#L268
[b19]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/reference/hass-object.md?plain=1#L10
[b20]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-03-25-frontend-lazy-context.md?plain=1#L18
[b21]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/development/run.md?plain=1#L128
[b22]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/reference/hass-object.md?plain=1#L79
[b23]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/reference/hass-object.md?plain=1#L95
[b24]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/extending/websocket-api.md?plain=1#L130
[b25]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/README.md?plain=1#L236
[b26]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/README.md?plain=1#L290
[b27]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/README.md?plain=1#L249
[b28]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/architecture/index.md?plain=1#L51
[b29]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/architecture/data.md?plain=1#L64
[b30]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/custom-ui/card.md?plain=1#L120
[b31]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-03-25-frontend-lazy-context.md?plain=1#L60
[b32]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-05-04-frontend-context-groups-decorators.md?plain=1#L50
[b33]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/shared/src/hass.ts#L5
[b34]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-03-25-frontend-component-updates-2026.4.md?plain=1#L12
[b35]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-07-31-frontend-component-updates-2026.8.md?plain=1#L17
[b36]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-05-04-frontend-component-updates-2026.5.md?plain=1#L116
[b37]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-05-27-frontend-component-updates-2026.6.md?plain=1#L47
[b38]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/frontend/panel/src/hass.ts#L8
[b39]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/frontend/panel/src/hass.ts#L89
[b40]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2023-07-07-action-event-custom-cards.md?plain=1#L11
[b41]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/custom-ui/panel.md?plain=1#L7
[b42]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/frontend/panel/src/main.ts#L41
[b43]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/reference/external-bus.md?plain=1#L7
[b44]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/reference/external-bus.md?plain=1#L272
[b45]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/reference/external-auth.md?plain=1#L11
[b46]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-07-31-frontend-component-updates-2026.8.md?plain=1#L149
[b47]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-07-31-frontend-component-updates-2026.8.md?plain=1#L160
[b48]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/panel/src/theme.ts#L87
[b49]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/frontend/panel/vite.config.ts#L60
[b50]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/translations.md?plain=1#L337
[b51]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/frontend/shared/src/localize.ts#L46
[b52]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/frontend/shared/src/localize.ts#L5
[b53]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/reference/hass-object.md?plain=1#L117
[b54]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-05-11-format-entity-name-helper.md?plain=1#L11
[b55]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/frontend/panel/src/language.ts#L4
[b56]: https://github.com/home-assistant/contributors.home-assistant.io/blob/734df15800e735723b1ecfac3ca59291e8a2fdd1/src/content/docs/frontend/index.md?plain=1#L21
[b57]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/README.md?plain=1#L194
[b58]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/README.md?plain=1#L84
[b59]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/README.md?plain=1#L307
[b60]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/README.md?plain=1#L308
[b61]: https://github.com/home-assistant/contributors.home-assistant.io/blob/734df15800e735723b1ecfac3ca59291e8a2fdd1/src/content/docs/frontend/index.md?plain=1#L24
[b62]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/frontend/dashboard/src/elements/time-set-feature.ts#L683
[b63]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-06-23-frontend-component-updates-2026.7.md?plain=1#L44
[b64]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-08-19-device-registry-websocket-api-changes.md?plain=1#L35
[b65]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-02-24-brands-proxy-api.md?plain=1#L11
[b66]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/README.md?plain=1#L8
[b67]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/dashboard_bundle.py#L4
[b68]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/README.md?plain=1#L306
[b69]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/README.md?plain=1#L26
[b70]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/.github/workflows/frontend.yaml#L163
[b71]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/static_files.py#L78
[b72]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/README.md?plain=1#L212
[b73]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/panel.py#L3
[b74]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/README.md?plain=1#L319
[b75]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-02-24-brands-proxy-api.md?plain=1#L63
[b76]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-03-25-frontend-lazy-context.md?plain=1#L22
[b77]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-03-25-frontend-component-updates-2026.4.md?plain=1#L19
[b78]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-05-04-frontend-context-groups-decorators.md?plain=1#L48
[b79]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-05-04-frontend-component-updates-2026.5.md?plain=1#L35
[b80]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-05-27-frontend-component-updates-2026.6.md?plain=1#L42
[b81]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-06-23-frontend-component-updates-2026.7.md?plain=1#L93
[b82]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-07-31-frontend-component-updates-2026.8.md?plain=1#L151
[b83]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-08-19-device-registry-websocket-api-changes.md?plain=1#L94
[b84]: https://github.com/home-assistant/contributors.home-assistant.io/blob/734df15800e735723b1ecfac3ca59291e8a2fdd1/src/content/docs/frontend/custom-ui/index.md?plain=1#L35
[b85]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/custom-ui/panel.md?plain=1#L77
[b86]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/custom-ui/panel.md?plain=1#L103
[b87]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/custom-ui/panel.md?plain=1#L72
[b88]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/custom-ui/panel.md?plain=1#L73
[b89]: https://github.com/home-assistant/contributors.home-assistant.io/blob/734df15800e735723b1ecfac3ca59291e8a2fdd1/src/content/docs/frontend/custom-ui/index.md?plain=1#L37
[b90]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-10-28-frontend-component-updates-2026.11.md?plain=1#L49
[b91]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/custom-ui/panel.md?plain=1#L90
[b92]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/custom-ui/panel.md?plain=1#L75
[b93]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/reference/hass-object.md?plain=1#L113
[b94]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/translations.md?plain=1#L50
[b95]: https://github.com/home-assistant/frontend/blob/4e013528e4c9f017d3c61c8e24c30e08359f8fd2/.browserslistrc?plain=1#L39
[b96]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-10-28-frontend-component-updates-2026.11.md?plain=1#L53
[b97]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-11-25-frontend-component-updates-2026.12.md?plain=1#L15
[b98]: https://github.com/home-assistant/home-assistant.io/blob/08fc5a5d5d5e0d9ecaf0efc3299faf8a9bb6dc11/source/dashboards/customizing-the-sidebar.markdown?plain=1#L92
[b99]: https://github.com/home-assistant/companion.home-assistant/blob/85ae84b9e71a9402928fea5768b2c3e6b0ff1790/docs/integrations/gestures.md?plain=1#L26
[b107]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/reference/hass-object.md?plain=1#L39
[b100]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/guides/integrations.md?plain=1#L104
[b101]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/guides/integrations.md?plain=1#L158
[b102]: https://github.com/home-assistant/contributors.home-assistant.io/blob/734df15800e735723b1ecfac3ca59291e8a2fdd1/src/content/docs/frontend/custom-ui/strategy.md?plain=1#L21
[b103]: https://github.com/home-assistant/contributors.home-assistant.io/blob/734df15800e735723b1ecfac3ca59291e8a2fdd1/src/content/docs/frontend/custom-ui/strategy.md?plain=1#L183
[b104]: https://github.com/home-assistant/contributors.home-assistant.io/blob/734df15800e735723b1ecfac3ca59291e8a2fdd1/src/content/docs/frontend/custom-ui/strategy.md?plain=1#L244
[b105]: https://github.com/home-assistant/contributors.home-assistant.io/blob/734df15800e735723b1ecfac3ca59291e8a2fdd1/src/content/docs/frontend/custom-ui/card.md?plain=1#L80
[b106]: https://github.com/home-assistant/contributors.home-assistant.io/blob/734df15800e735723b1ecfac3ca59291e8a2fdd1/src/content/docs/frontend/custom-ui/card.md?plain=1#L81
[b108]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/frontend/panel/src/theme.ts#L72
