# Règles Home Assistant : le backend

Ce que les sources demandent à l'intégration Python `zellige` : manifeste, entrée de configuration, stockage des écrans, commandes WebSocket, panneau et fichiers du frontend. Zellige n'a ni entités propres, ni cloud, ni interrogation périodique : les règles qui ne concernent que cela sont laissées de côté.

Chaque règle renvoie à la ligne de sa source, au commit noté dans [sources.md](sources.md). Une règle qui vient de Spook ou du gabarit communautaire, et pas de la documentation officielle, le dit. Les numéros ne changent plus : une règle retirée garde le sien, marquée « retirée ». Les questions que ces règles laissent ouvertes sont dans [../architecture/questions-ouvertes.md](../architecture/questions-ouvertes.md).

## Manifeste et structure

### A-01 Dossier et domaine

- **Règle.** Placer le code dans `custom_components/zellige/`. La clé `domain` du `manifest.json` vaut `zellige`, le nom exact du dossier, et ne change plus jamais.
- **Pourquoi.** Home Assistant trouve l'intégration par le nom de son dossier. Le domaine est définitif.
- **Sources.** [doc développeurs · creating_integration_manifest.md, l. 42][a1] · [doc développeurs · creating_integration_file_structure.md, l. 6][a2]

### A-02 Clé `version` obligatoire

- **Règle.** Mettre dans `manifest.json` une clé `version` que AwesomeVersion sait lire (SemVer ou CalVer), et la monter à chaque publication.
- **Pourquoi.** Elle est obligatoire pour une intégration personnalisée, et hassfest la vérifie.
- **Source.** [doc développeurs · creating_integration_manifest.md, l. 56][a3]

### A-03 `integration_type` explicite

- **Règle.** Déclarer `integration_type` dans le manifeste, sans compter sur la valeur par défaut `hub`. Pour nous, `service` est le plus plausible : un seul service par entrée, et c'est le choix de Spook. Ne pas prendre `system`, qui est réservé.
- **Pourquoi.** La doc recommande de le déclarer, et la valeur par défaut décrit une passerelle vers plusieurs appareils, ce que nous ne sommes pas.
- **Sources.** [doc développeurs · creating_integration_manifest.md, l. 67][a4] · [doc développeurs · creating_integration_manifest.md, l. 77][a5] · [Spook · spook/manifest.json, l. 100][a6]

### A-04 `iot_class` honnête

- **Règle.** Choisir une `iot_class` locale. Nous ne parlons à aucun appareil, donc `calculated` décrit le mieux l'intégration. Spook, qui est dans la même situation, a pris `local_push`. Ne jamais prendre une classe `cloud_*` ni `*_polling`.
- **Pourquoi.** La classe dit comment l'intégration communique. Nous n'avons ni cloud ni interrogation périodique.
- **Sources.** [doc développeurs · creating_integration_manifest.md, l. 438][a7] · [Spook · spook/manifest.json, l. 101][a8]

### A-05 `config_flow: true` et `single_config_entry`

- **Règle.** Déclarer `"config_flow": true` avec un fichier `config_flow.py`. Si une seule instance a du sens, ajouter `"single_config_entry": true` et ne pas coder la vérification d'unicité dans le flux.
- **Pourquoi.** Home Assistant refuse alors lui-même d'ouvrir un second flux. Une vérification faite à la main doit être remplacée par cette option.
- **Sources.** [doc développeurs · creating_integration_manifest.md, l. 115][a9] · [doc développeurs · blog/2024-02-26-single-instance-only-manifest-option.md, l. 14][a10]

### A-06 Dépendances et exigences

- **Règle.** Lister dans `dependencies` les intégrations qui doivent être chargées avant nous : `http` et `frontend` (Spook les déclare pour son panneau). `websocket_api` n'en a pas besoin. Ne déclarer aucune bibliothèque `requirements` déjà fournie par le cœur. L'objectif est de n'en avoir aucune.
- **Pourquoi.** Une dépendance garantit que l'autre intégration est chargée avant nous. La doc dit que l'API WebSocket n'est pas une dépendance à déclarer.
- **Sources.** [doc développeurs · creating_integration_manifest.md, l. 99][a11] · [doc développeurs · frontend/extending/websocket-api.md, l. 9][a12] · [doc développeurs · creating_integration_manifest.md, l. 177][a13]

### A-07 `codeowners`, `documentation`, `issue_tracker`, images de marque

- **Règle.** Renseigner `codeowners` (au moins notre compte GitHub), `documentation` et `issue_tracker` vers le dépôt public. Fournir `brand/icon.png` et `brand/logo.png` (plus les variantes `dark_` et `@2x`) dans le dossier de l'intégration.
- **Pourquoi.** `issue_tracker` est le lien de signalement d'une intégration hors cœur. Depuis 2026.3, une intégration personnalisée porte ses propres images, qui passent avant celles du CDN.
- **Sources.** [doc développeurs · creating_integration_manifest.md, l. 111][a14] · [doc développeurs · creating_integration_file_structure.md, l. 41][a15]

### A-08 Constantes et modules communs

- **Règle.** Mettre `DOMAIN` et les constantes partagées dans `const.py`. Une constante utilisée par un seul module reste dans ce module. Ne jamais importer une constante d'un module de plateforme dans un autre.
- **Pourquoi.** C'est la convention du cœur, et elle évite des imports croisés fragiles.
- **Source.** [cœur · AGENTS.md, l. 71][a16]

## Entrée de configuration et cycle de vie

### A-09 Configuration par l'interface, rien en YAML

- **Règle.** Faire toute la configuration par le flux `async_step_user`. Ranger dans `ConfigEntry.data` ce qui est nécessaire au fonctionnement, dans `ConfigEntry.options` les réglages modifiables. Ne pas lire de bloc `zellige:` dans `configuration.yaml`.
- **Pourquoi.** Le flux de configuration est la manière standard de mettre en place une intégration. Les règles bronze l'exigent.
- **Source.** [doc développeurs · core/integration-quality-scale/rules/config-flow.md, l. 24][a17]

### A-10 Ne jamais modifier une ConfigEntry à la main

- **Règle.** Ne jamais écrire dans `entry.data` ni dans `entry.options`. Passer par `hass.config_entries.async_update_entry(...)`, depuis la boucle d'événements.
- **Pourquoi.** La doc l'interdit. Aucune version synchrone n'existe.
- **Sources.** [doc développeurs · config_entries_index.md, l. 90][a18] · [doc développeurs · asyncio_thread_safety.md, l. 77][a19]

### A-11 Flux d'options : `OptionsFlowWithReload`, sans écouteur

- **Règle.** Si un changement d'option doit recharger l'intégration, hériter de `OptionsFlowWithReload`. Ne pas ajouter en plus `entry.add_update_listener` pour recharger. Regrouper les réglages secondaires en `section(...)` et ne jamais s'appuyer sur `show_advanced_options`.
- **Pourquoi.** Un écouteur combiné à une méthode de rechargement est déprécié depuis 2026.6 et devient une erreur en 2026.12. Le mode avancé est supprimé en 2027.6.
- **Sources.** [doc développeurs · core/integration/options_flow.md, l. 53][a20] · [doc développeurs · blog/2026-05-07-config-entry-listener-together-with-reloading-methods.md, l. 9][a21] · [doc développeurs · blog/2026-05-26-advanced-mode-config-flow-deprecation.md, l. 14][a22]

### A-12 `runtime_data` typé

- **Règle.** Garder l'état vivant (gestionnaire du stockage, fonctions de désabonnement) dans `entry.runtime_data`, typé par un alias `type ZelligeConfigEntry = ConfigEntry[ZelligeData]` utilisé partout. Ne pas utiliser `hass.data[DOMAIN]` pour cela. Pour ce qui doit survivre à un rechargement (voir A-17, A-19 et A-21), utiliser une clé typée `HassKey`.
- **Pourquoi.** C'est une règle bronze. Avec un typage strict, l'alias typé est obligatoire. `HassKey` permet de typer `hass.data`.
- **Sources.** [doc développeurs · core/integration-quality-scale/rules/runtime-data.md, l. 15][a23] · [doc développeurs · core/integration-quality-scale/rules/strict-typing.md, l. 23][a24] · [doc développeurs · blog/2024-05-01-improved-hass-data-typing.md, l. 15][a25]

### A-13 Déchargement complet

- **Règle.** Écrire `async_unload_entry`. Inscrire chaque nettoyage avec `entry.async_on_unload(...)` : panneau, désabonnements, minuteries. Le déchargement doit enlever le panneau de la barre latérale.
- **Pourquoi.** C'est une règle argent. `async_on_unload` seul ne suffit pas.
- **Sources.** [doc développeurs · core/integration-quality-scale/rules/config-entry-unloading.md, l. 38][a26] · [Spook · spook/__init__.py, l. 380][a27]

### A-14 Suppression : effacer nos fichiers `.storage`

- **Règle.** Écrire `async_remove_entry` et y appeler `Store(...).async_remove()` pour chaque fichier que nous avons créé. Chaque étape est isolée, pour qu'un échec n'empêche pas les autres.
- **Pourquoi.** L'entrée est déjà retirée de `hass.config_entries` quand la fonction est appelée. Si nous n'effaçons pas nos fichiers à ce moment-là, ils restent orphelins.
- **Sources.** [doc développeurs · config_entries_index.md, l. 72][a28] · [Spook · spook/frontend/sidebar_shortcuts.py, l. 608][a29]

### A-15 Échecs de mise en place

- **Règle.** Dans `async_setup_entry`, lever `ConfigEntryNotReady` pour une cause passagère et `ConfigEntryError` pour une cause durable, par exemple un fichier de stockage illisible. Ne rien journaliser au-dessus du niveau debug pour une nouvelle tentative.
- **Pourquoi.** Home Assistant relance tout seul et affiche le message dans l'interface. Des journaux en plus inondent les logs.
- **Sources.** [doc développeurs · integration_setup_failures.md, l. 33][a30] · [doc développeurs · core/integration-quality-scale/rules/test-before-setup.md, l. 30][a31]

### A-16 Versions de l'entrée et migration

- **Règle.** Déclarer `VERSION` et `MINOR_VERSION` sur la classe du flux. Dès que le format de `data` ou `options` change, écrire `async_migrate_entry` dans `__init__.py`. En cas d'échec, lever `ConfigEntryNotReady` ou `ConfigEntryError` (traduisibles) plutôt que de renvoyer `False`.
- **Pourquoi.** Sans migration, un changement de version majeure empêche le chargement. L'état `migration_error` ne se répare que par une réparation suivie de `async_retry_migration`.
- **Sources.** [doc développeurs · config_entries_index.md, l. 81][a32] · [doc développeurs · core/integration/config_flow.md, l. 252][a33]

## Stockage des écrans

### A-17 `Store` typé, clé préfixée par le domaine

- **Règle.** Stocker les écrans avec `homeassistant.helpers.storage.Store`, typé (`Store[ZelligeStorage]`, avec un `TypedDict`). Nommer la clé `f"{DOMAIN}.<sujet>"` et déclarer une constante `STORAGE_VERSION`. Le fichier atterrit dans `.storage/`. Ne jamais l'ouvrir avec `open()`.
- **Pourquoi.** Le blog recommande de typer les données du `Store`. Spook nomme ses clés ainsi.
- **Sources.** [doc développeurs · blog/2022-07-08-generic-store.md, l. 7][a34] · [Spook · spook/frontend/sidebar_shortcuts.py, l. 52][a35]

### A-18 Sérialisation : rester dans la boucle par défaut

- **Règle.** Garder `serialize_in_event_loop=True`, la valeur par défaut. Si on le passe à `False`, la fonction donnée à `async_delay_save` doit être sûre entre threads et ne doit pas toucher à `hass`.
- **Pourquoi.** Depuis fin 2025, ce comportement est un choix explicite. L'ancien fonctionnement en thread séparé n'était pas sûr.
- **Source.** [doc développeurs · blog/2025-11-25-storage-helper-opt-in-serialize-in-executor.md, l. 15][a36]

### A-19 Charger une fois, écrire en différé, garder à travers les rechargements

- **Règle.** Charger le `Store` une seule fois et garder l'objet dans `hass.data` sous une `HassKey`. Écrire avec `async_delay_save` pour les modifications de l'éditeur, et avec `async_save` quand l'écriture doit être immédiate. Ne pas relire le disque à chaque rechargement de l'entrée.
- **Pourquoi.** C'est le motif de Spook. Une relecture pendant la fenêtre d'écriture différée perdrait la dernière modification.
- **Source.** [Spook · spook/frontend/sidebar_shortcuts.py, l. 580][a37]

### A-20 Valider les données stockées au chargement aussi

- **Règle.** Valider le contenu du `Store` à la lecture, pas seulement avant l'écriture, avec le même schéma. Une donnée invalide devient une erreur claire (A-15) ou une réparation (A-36), jamais un plantage plus tard.
- **Pourquoi.** Depuis 2026.9, le moteur de validation est plus strict. Des données mal formées, qu'on ne validait qu'en écriture, ont cassé des mises en place.
- **Source.** [doc développeurs · blog/2026-09-30-probatio-validation-engine.md, l. 31][a38]

## Commandes WebSocket

### A-21 Déclaration et enregistrement

- **Règle.** Déclarer chaque commande avec `@websocket_api.websocket_command({...})`. Ajouter `@websocket_api.async_response` dès qu'elle attend quelque chose, une écriture du `Store` par exemple. L'enregistrer avec `websocket_api.async_register_command(hass, handler)` une seule fois par processus. Une commande ne se désenregistre pas : si l'entrée n'est pas chargée, elle répond par une erreur plutôt que d'utiliser des objets périmés.
- **Pourquoi.** La doc enregistre les commandes dans la mise en place. D'après Spook, une commande enregistrée ne se retire plus, et la réenregistrer remplace silencieusement la précédente.
- **Sources.** [doc développeurs · frontend/extending/websocket-api.md, l. 35][a39] · [Spook · spook/base/websocket.py, l. 15][a40]

### A-22 Nommage des commandes

- **Règle.** Nommer les commandes `zellige/<zone>/<verbe>`, en snake_case, par exemple `zellige/screens/list` ou `zellige/screens/save`. Considérer un nom publié comme définitif.
- **Pourquoi.** Un frontend déjà déployé, par exemple sur une tablette qui n'a pas rechargé la page, appelle les commandes par leur nom.
- **Source.** [Spook · spook/base/websocket.py, l. 6][a41]

### A-23 Droits : décider pour chaque commande

- **Règle.** Chaque commande déclare si elle est réservée aux administrateurs. Les commandes qui écrivent (créer, modifier ou supprimer un écran) prennent `@websocket_api.require_admin`. Pour les lectures, vérifier `connection.user` au besoin.
- **Pourquoi.** La doc fournit `require_admin` pour cela. Spook impose que chaque commande le déclare, sans valeur par défaut.
- **Sources.** [doc développeurs · auth_permissions.md, l. 252][a42] · [Spook · spook/base/websocket.py, l. 63][a43]

### A-24 Réponses et erreurs

- **Règle.** Répondre par `connection.send_result(msg["id"], ...)` avec un `dict` qui se sérialise en JSON. En cas d'échec, `connection.send_error(msg["id"], code, message)` avec un code stable que le frontend peut tester, par exemple `not_found` ou `not_loaded`.
- **Pourquoi.** C'est le contrat de l'API WebSocket. Un code d'erreur propre permet au frontend de distinguer les cas.
- **Sources.** [doc développeurs · frontend/extending/websocket-api.md, l. 30][a44] · [Spook · spook/base/websocket.py, l. 55][a45]

### A-25 Agir au nom de l'utilisateur

- **Règle.** Si le backend appelle un service pour le compte d'un utilisateur (depuis une commande WebSocket), passer `context=Context(user_id=connection.user.id)` et vérifier `user.permissions.check_entity(entity_id, POLICY_CONTROL)`. Sinon, lever `Unauthorized`. Le mieux est encore de laisser le frontend appeler `call_service`, qui fait ces vérifications lui-même.
- **Pourquoi.** Le contrôle des droits repose sur le contexte. Une action sans `user_id` échappe aux droits de l'utilisateur.
- **Sources.** [doc développeurs · auth_permissions.md, l. 129][a46] · [doc développeurs · auth_permissions.md, l. 141][a47]

## Panneau et fichiers du frontend

### A-26 Servir les fichiers uniquement par `async_register_static_paths`

- **Règle.** Servir le frontend compilé avec `await hass.http.async_register_static_paths([StaticPathConfig(url, str(path), cache_headers)])`, `StaticPathConfig` venant de `homeassistant.components.http`. Ne jamais monter sa propre route de fichiers. Ne jamais utiliser `register_static_path`, qui est supprimé.
- **Pourquoi.** C'est la seule méthode admise. Toute autre peut causer des bogues ou des failles de sécurité. L'ancienne méthode faisait des entrées-sorties bloquantes.
- **Sources.** [doc développeurs · blog/2021-01-29-custom-integration-changes.md, l. 43][a48] · [doc développeurs · blog/2024-06-18-async_register_static_paths.md, l. 15][a49]

### A-27 Chemin statique sous `/api/`, enregistré une seule fois

- **Règle.** Servir sous `/api/zellige/static`, enregistrer une seule fois par processus (drapeau dans `hass.data`), ne rien faire si `hass.http is None`, et tester l'existence du dossier dans l'exécuteur.
- **Pourquoi.** D'après Spook, le service worker du frontend ne met rien en cache sous `/api/`, et une route ne peut pas être retirée.
- **Sources.** [Spook · spook/frontend/static_files.py, l. 34][a50] · [Spook · spook/frontend/static_files.py, l. 43][a51]

### A-28 Invalidation du cache par empreinte du contenu

- **Règle.** Avec `cache_headers=True`, ajouter à l'URL du module une empreinte du fichier compilé (`?v=<sha256 court>`), calculée dans l'exécuteur au démarrage. Pas le numéro de version.
- **Pourquoi.** Les fichiers sont mis en cache longtemps. Sans changement d'URL, une tablette murale garderait l'ancien frontend.
- **Source.** [Spook · spook/frontend/panel.py, l. 100][a52]

### A-29 Enregistrer le panneau depuis l'intégration

- **Règle.** Enregistrer l'onglet avec `panel_custom.async_register_panel(hass, frontend_url_path=..., webcomponent_name=..., module_url=..., sidebar_title=..., sidebar_icon=..., require_admin=..., config_panel_domain=DOMAIN)`, et l'enlever au déchargement avec `frontend.async_remove_panel(hass, url_path)`. Prendre un chemin d'URL sans trait d'union, par exemple `zellige`. L'élément doit être un custom element.
- **Pourquoi.** La doc officielle ne décrit que le `panel_custom` en YAML. Le reste vient de Spook. Un chemin sans trait d'union ne peut pas entrer en collision avec un tableau de bord.
- **Sources.** [Spook · spook/frontend/panel.py, l. 221][a53] · [Spook · spook/frontend/panel.py, l. 49][a54] · [doc développeurs · frontend/custom-ui/creating-custom-panels.md, l. 12][a55]

### A-30 Zones de sécurité des écrans

- **Règle.** Décider explicitement de `handle_safe_area` pour le panneau. Par défaut, Home Assistant ajoute des marges autour des encoches et barres système. Un affichage mural plein écran voudra sans doute les gérer lui-même.
- **Pourquoi.** C'est un changement de 2026.8 qui touche directement les écrans Android.
- **Source.** [doc développeurs · blog/2026-07-31-frontend-component-updates-2026.8.md, l. 146][a56]

## Asyncio

### A-31 Aucune entrée-sortie bloquante dans la boucle

- **Règle.** Toute lecture de fichier (`open`, `Path.read_bytes`, `is_dir`, `os.listdir`, calcul d'empreinte) passe par `await hass.async_add_executor_job(...)`. Pendant le développement, activer le mode debug d'asyncio.
- **Pourquoi.** Un appel bloquant fige toute l'instance. Home Assistant les détecte et les signale.
- **Sources.** [doc développeurs · asyncio_blocking_operations.md, l. 18][a57] · [doc développeurs · asyncio_blocking_operations.md, l. 100][a58]

### A-32 Préfixe `async_` et `@callback`

- **Règle.** Préfixer par `async_` toute fonction qui doit tourner dans la boucle. Décorer avec `@callback` les fonctions synchrones sans entrée-sortie, comme les écouteurs d'événements ou de registres. Les registres ne se modifient que depuis la boucle.
- **Pourquoi.** Sans `@callback`, un écouteur part dans l'exécuteur et fait des appels qui ne sont pas sûrs entre threads.
- **Sources.** [doc développeurs · asyncio_categorizing_functions.md, l. 7][a59] · [doc développeurs · asyncio_thread_safety.md, l. 27][a60]

### A-33 Imports en tête de module, `TYPE_CHECKING` pour les types

- **Règle.** Importer en tête de module. Mettre les imports servant seulement au typage sous `if TYPE_CHECKING:`. Pas d'import tardif dans la boucle.
- **Pourquoi.** Un import lit le disque. Fait en tête de module, il a lieu avant la boucle ou dans l'exécuteur d'import.
- **Source.** [doc développeurs · asyncio_imports.md, l. 46][a61]

## Pièces, appareils, entités

### A-34 Lire les registres avec les attributs actuels

- **Règle.** Pour la pièce d'un appareil, lire `DeviceEntry.area_id`, jamais `suggested_area`. Pour son entrée, lire `DeviceEntry.config_entry_id`, plus `config_entries` ni `primary_config_entry`. Prévoir les appareils enfants : ils héritent de la pièce de leur parent, sauf s'ils en ont une propre.
- **Pourquoi.** `suggested_area` est déprécié (retiré en 2026.9). Depuis 2026.8, un appareil n'appartient qu'à une seule entrée. Les appareils enfants arrivent en 2026.9.
- **Sources.** [doc développeurs · blog/2025-08-01-suggested-area-removed-from-deviceentry.md, l. 12][a62] · [doc développeurs · blog/2026-09-15-device-entry-config-entries-deprecation.md, l. 11][a63] · [doc développeurs · device_registry_index.md, l. 258][a64]

## Erreurs, traductions, réparations, diagnostics

### A-35 Traductions : `translations/*.json`, jamais `strings.json`

- **Règle.** Écrire à la main `translations/en.json` (et `fr.json`) avec le texte complet de chaque clé : flux de configuration, options, exceptions, réparations. Pas de `strings.json`, pas de références `[%key:...%]`. Les exceptions levées vers l'utilisateur prennent `translation_domain=DOMAIN` et `translation_key`, sans `str(err)` en paramètre.
- **Pourquoi.** Une intégration personnalisée ne passe pas par l'étape de construction des traductions. Avec `strings.json`, l'interface affiche les clés brutes.
- **Sources.** [doc développeurs · internationalization/custom_integration.md, l. 20][a65] · [cœur · AGENTS.md, l. 68][a66]

### A-36 Réparations utiles seulement

- **Règle.** Ne créer une réparation (`ir.async_create_issue`) que si l'utilisateur peut agir : fichier d'écrans illisible, migration bloquée. L'`issue_id` est unique dans le domaine, et la `translation_key` a son texte dans `translations/`.
- **Pourquoi.** Une réparation qui ne propose aucune action n'est que du bruit. Une migration ratée se relance après correction.
- **Sources.** [doc développeurs · core/integration-quality-scale/rules/repair-issues.md, l. 12][a67] · [doc développeurs · core/integration/config_flow.md, l. 257][a68]

### A-37 Diagnostics

- **Règle.** Fournir `diagnostics.py` avec `async_get_config_entry_diagnostics` : nombre d'écrans, version du stockage, version du frontend servi. Passer les données par `async_redact_data` pour retirer tout ce qui est sensible.
- **Pourquoi.** C'est une règle or, et un outil de débogage pour les utilisateurs.
- **Source.** [doc développeurs · core/integration/diagnostics.md, l. 17][a69]

### A-38 Actions de service, si nous en ajoutons

- **Règle.** Enregistrer les actions de service dans `async_setup`, pas dans `async_setup_entry`. Lever `ServiceValidationError` pour une mauvaise entrée, `HomeAssistantError` pour un échec. Enregistrer une action sensible avec `async_register_admin_service`.
- **Pourquoi.** Les automatisations restent validables même si l'entrée n'est pas chargée, et les actions d'administration sont protégées.
- **Sources.** [doc développeurs · core/integration-quality-scale/rules/action-setup.md, l. 16][a70] · [cœur · AGENTS.md, l. 70][a71]

## Validation, style, typage

### A-39 Bibliothèque de validation : Probatio

- **Règle.** Écrire les schémas (flux, commandes WebSocket, contenu du `Store`) avec `probatio`, comme toute la doc actuelle. `import voluptuous as vol` fonctionne encore, mais n'ouvre pas `TypedDictSchema`, `Secret` ni les erreurs structurées.
- **Pourquoi.** Depuis 2026.9, Probatio remplace voluptuous, qui n'est plus installé. L'importer directement exige au moins Home Assistant 2026.9.
- **Sources.** [doc développeurs · blog/2026-09-30-probatio-validation-engine.md, l. 13][a72] · [doc développeurs · blog/2026-09-30-probatio-validation-engine.md, l. 35][a73]

### A-40 Python 3.14, Ruff, journaux

- **Règle.** Cibler Python 3.14. Formater et vérifier avec Ruff. Docstring en tête de chaque fichier. Dans les journaux, formatage `%`, pas de nom d'intégration, pas de point final, aucun secret. `debug` pour tout ce qui ne s'adresse pas à l'utilisateur.
- **Pourquoi.** Ce sont les règles de style du cœur, que la CI applique.
- **Sources.** [cœur · AGENTS.md, l. 35][a74] · [doc développeurs · development_guidelines.md, l. 42][a75]

### A-41 Code sobre

- **Règle.** Garder des blocs `try` minimaux, avec la suite dans le `else`. Utiliser `data["clé"]` quand la validation garantit la présence de la clé. Commentaires courts qui disent pourquoi, sans commentaires de section. Les `assert` qui servent seulement au typage vont sous `if TYPE_CHECKING:`.
- **Pourquoi.** Ce sont les consignes de relecture du cœur. Elles visent les erreurs masquées et le bruit dans le code.
- **Sources.** [cœur · AGENTS.md, l. 66][a76] · [cœur · AGENTS.md, l. 69][a77]

## Tests et validation

### A-42 Tests : structure et couverture

- **Règle.** Tests sous `tests/` avec `conftest.py`, `test_config_flow.py`, `test_init.py` (mise en place, rechargement, déchargement) et `test_websocket.py`. Viser 100 % de couverture sur le flux de configuration et plus de 95 % ailleurs. Passer par les interfaces du cœur (`hass.config_entries.async_setup`, client WebSocket) et non par nos fonctions internes. Annoter le type de chaque paramètre de test. Utiliser `pytest.mark.parametrize` et des instantanés Syrupy `.ambr`.
- **Pourquoi.** Ce sont les règles bronze et argent et les consignes de test du cœur.
- **Sources.** [doc développeurs · creating_integration_tests_file_structure.md, l. 12][a78] · [doc développeurs · core/integration-quality-scale/rules/config-flow-test-coverage.md, l. 19][a79] · [doc développeurs · development_testing.md, l. 108][a80] · [cœur · AGENTS.md, l. 43][a81]

### A-43 Hassfest en CI

- **Règle.** Faire tourner l'action GitHub `home-assistant/actions/hassfest` à chaque push et chaque nuit, pour valider le manifeste et les traductions.
- **Pourquoi.** Hassfest valide aussi les intégrations personnalisées et suit le canal bêta, ce qui prévient les incompatibilités à venir.
- **Source.** [doc développeurs · blog/2020-04-16-hassfest.md, l. 9][a82]

### A-44 L'échelle de qualité comme objectif, pas comme garantie

- **Règle.** Suivre les règles bronze qui nous concernent (`config-flow`, `config-flow-test-coverage`, `runtime-data`, `test-before-setup`, `unique-config-entry` via `single_config_entry`, `common-modules`, `brands`, `dependency-transparency`), les règles argent (`config-entry-unloading`, `integration-owner`, `test-coverage`, `action-exceptions` si nous avons des actions), les règles or (`diagnostics`, `exception-translations`, `repair-issues`) et la règle platine `strict-typing`. Les règles sur les entités, l'interrogation, la découverte et la réauthentification ne s'appliquent pas. Nous pourrons tenir un `quality_scale.yaml`, mais personne ne nous notera.
- **Pourquoi.** Home Assistant ne relit pas les intégrations personnalisées, mais les invite à s'aligner sur l'échelle.
- **Sources.** [doc développeurs · core/integration-quality-scale/index.md, l. 160][a83] · [doc développeurs · core/integration-quality-scale/index.md, l. 162][a84]

### A-45 Contributions en amont et agents

- **Règle.** Dans les dépôts `home-assistant/*`, aucun agent n'ouvre de ticket ni de PR et ne publie de commentaire de lui-même. Un humain relit et sait expliquer chaque modification. Cela vaut pour toute contribution en amont faite depuis Zellige.
- **Pourquoi.** C'est la politique IA de l'Open Home Foundation, publiée le 2026-07-20. Une contribution qui ne la respecte pas est fermée.
- **Source.** [cœur · AGENTS.md, l. 76][a85]

## Changements récents

Billets du blog des développeurs, de 2025-01 à 2026-10, retenus pour leur effet sur une intégration comme la nôtre.

- 2025-02-19 : nouveaux états `UNLOAD_IN_PROGRESS` et `FAILED_UNLOAD`. Quand `async_remove_entry` est appelé, l'entrée a déjà été retirée. ([doc développeurs · blog/2025-02-19-new-config-entry-states.md, l. 31][a86])
- 2025-03-01 : créer une entrée avec un `unique_id` déjà enregistré est déprécié. Il faut interrompre le flux, pas remplacer l'entrée. ([doc développeurs · blog/2025-03-01-config-flow-unique-id.md, l. 9][a87])
- 2025-07-31 : `result` disparaît de `FlowResult`. Cela touche seulement les tests et le typage. ([doc développeurs · blog/2025-07-31-result-removed-from-flowresult.md, l. 7][a88])
- 2025-08-01 : `DeviceEntry.suggested_area` est déprécié, retrait en 2026.9 (voir A-34). ([doc développeurs · blog/2025-08-01-suggested-area-removed-from-deviceentry.md, l. 7][a89])
- 2025-09-22 : l'argument `hass` des helpers de service (`async_extract_entity_ids`, etc.) est retiré en 2026.10. ([doc développeurs · blog/2025-09-22-deprecate-hass-argument-service-helpers.md, l. 19][a90])
- 2025-10-24 : `get_services` ne renvoie plus les traductions des actions. Le frontend doit utiliser `frontend/get_translations`. ([doc développeurs · blog/2025-10-24-service-web-api-changes.md, l. 11][a91])
- 2025-11-25 : `Store` sérialise par défaut dans la boucle d'événements (voir A-18). ([doc développeurs · blog/2025-11-25-storage-helper-opt-in-serialize-in-executor.md, l. 7][a92])
- 2026-01-13 : `prek` remplace `pre-commit` dans le cœur, avec la même configuration. ([doc développeurs · blog/2026-01-13-replace-pre-commit-with-prek.md, l. 8][a93])
- 2026-02-24 (2026.3) : dossier `brand/` dans l'intégration personnalisée (voir A-07). ([doc développeurs · blog/2026-02-24-brands-proxy-api.md, l. 30][a94])
- 2026-04-21 (2026.5) : on peut enregistrer des stratégies de tableau de bord personnalisées. C'est une alternative ou un complément au panneau (voir les questions ouvertes). ([doc développeurs · blog/2026-04-21-registering-custom-dashboard-strategies.md, l. 7][a95])
- 2026-05-07 : un écouteur combiné à un rechargement est déprécié en 2026.6 et devient une erreur en 2026.12 (voir A-11). ([doc développeurs · blog/2026-05-07-config-entry-listener-together-with-reloading-methods.md, l. 18][a96])
- 2026-05-26 : le mode avancé est supprimé des flux, `show_advanced_options` est retiré en 2027.6. Il faut utiliser des sections. ([doc développeurs · blog/2026-05-26-advanced-mode-config-flow-deprecation.md, l. 18][a97])
- 2026-07-20 : politique IA de l'Open Home Foundation (voir A-45). ([doc développeurs · blog/2026-07-20-ai-policy.md, l. 14][a98])
- 2026-07-21 (2026.8) : un appareil n'appartient plus qu'à une seule entrée. Les anciens attributs restent jusqu'en 2027.8, repoussé à 2027.10 pour les intégrations personnalisées. ([doc développeurs · blog/2026-07-21-device-registry-single-config-entry.md, l. 9][a99] · [doc développeurs · blog/2026-09-15-device-entry-config-entries-deprecation.md, l. 11][a63])
- 2026-07-31 (2026.8) : marges de sécurité par défaut sur les panneaux personnalisés, désactivables avec `handle_safe_area` (voir A-30). ([doc développeurs · blog/2026-07-31-frontend-component-updates-2026.8.md, l. 148][a100])
- 2026-08-19 (2026.8 et 2026.9) : `config/device_registry/list` reçoit `config_entry_id` et `config_subentry_id`, et des appareils enfants apparaissent. Les anciens champs sont retirés en 2027.8. Cela concerne notre lecture des appareils. ([doc développeurs · blog/2026-08-19-device-registry-websocket-api-changes.md, l. 14][a101])
- 2026-09-17 : `async_migrate_entry` peut lever les exceptions de config entry. Une réparation permet de relancer la migration (voir A-16). ([doc développeurs · blog/2026-09-17-Use-config-entry-exc-in-migration.md, l. 15][a102])
- 2026-09-28 (2026.10) : `single_instance_allowed` et d'autres motifs d'interruption sont traduits par le domaine `homeassistant`. ([doc développeurs · blog/2026-09-28-central-config-flow-abort-reasons.md, l. 8][a103])
- 2026-09-30 (2026.9) : Probatio remplace voluptuous (voir A-20 et A-39). Probatio est plus récent que ce que la plupart des assistants connaissent : vérifier son API dans sa documentation avant d'écrire un schéma, ne pas l'écrire de mémoire. ([doc développeurs · blog/2026-09-30-probatio-validation-engine.md, l. 89][a104])

Cas où un billet récent l'emporte sur une page de doc plus ancienne :
- `frontend/custom-ui/creating-custom-panels.md` ne parle pas de `handle_safe_area`, qui vient du billet 2026.8.
- `device_registry_index.md` documente déjà `config_entry_id` et les appareils enfants. En revanche, il prévient que la conception des appareils enfants n'est pas encore figée.
- `config_flow.md` montre encore `async_update_reload_and_abort`, qui reste valable. Le billet du 2026-05-07 interdit seulement de le combiner avec un écouteur.
- Les exemples de la doc utilisent `probatio`, alors que le gabarit `integration_blueprint` utilise encore `import voluptuous as vol`. Les deux fonctionnent depuis 2026.9.

## Non trouvé

- Aucune page officielle n'explique comment une intégration enregistre son propre panneau. `panel_custom.async_register_panel`, `frontend.async_register_built_in_panel`, `frontend.async_remove_panel`, les options `embed_iframe`, `require_admin` et `config_panel_domain` : tout vient de Spook. `creating-custom-panels.md` ne documente que le YAML `panel_custom:`.
- Aucune page de doc sur `Store`. Seuls deux billets en parlent (2022 et 2025). Rien sur `minor_version`, la fonction de migration du `Store`, `private=True`, `async_delay_save` en détail, ni sur l'interdiction de modifier `.storage` à la main.
- La doc officielle ne dit nulle part qu'une commande WebSocket ou un chemin statique ne peut pas être désenregistré. Cela vient seulement des commentaires de Spook.
- Rien sur les commandes WebSocket d'abonnement côté intégration : `connection.subscriptions`, envoi d'événements, désabonnement. La page « extending » ne montre que la requête-réponse.
- `area_registry_index.md` liste les attributs d'une pièce mais ne montre aucune API Python pour lire le registre, comme `ar.async_get`. Rien non plus sur la façon dont la pièce d'une entité se déduit de celle de son appareil.
- `pytest-homeassistant-custom-component`, l'outil pour tester une intégration hors du dépôt du cœur, n'est cité dans aucune des sources.
- Rien sur la taille maximale d'un message WebSocket, ni sur l'inclusion des fichiers `.storage` d'une intégration personnalisée dans les sauvegardes.
- Page non lue : `core/integration/system_health.md`.

## Points douteux

- L'ordre des décorateurs diffère d'un exemple à l'autre. `frontend/extending/websocket-api.md` met `@websocket_command` à l'extérieur et `@async_response` à l'intérieur, tandis que `auth_permissions.md` empile `@require_admin @async_response @websocket_command`. Spook applique `require_admin` à l'extérieur du tout.
- Le billet 2021-01-29 contient une faute d'import (`from homeassisant.components.http import StaticPathConfig`). Le bon module est `homeassistant.components.http`.
- `ha-core/AGENTS.md` demande de régénérer `translations/en.json` à partir de `strings.json`. Cela vaut pour le cœur seulement. Pour une intégration personnalisée, la page `internationalization/custom_integration.md` interdit `strings.json`.
- Spook importe `panel_custom` sans le déclarer dans `dependencies`, qui contient `frontend` et `http`. La doc ne dit pas si `panel_custom` doit y figurer.
- Le billet de 2026-09-28 invite à supprimer la clé locale `single_instance_allowed`. Si nous visons une version antérieure à 2026.10, il faut la garder.

[a1]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/creating_integration_manifest.md?plain=1#L42
[a2]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/creating_integration_file_structure.md?plain=1#L6
[a3]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/creating_integration_manifest.md?plain=1#L56
[a4]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/creating_integration_manifest.md?plain=1#L67
[a5]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/creating_integration_manifest.md?plain=1#L77
[a6]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/manifest.json#L100
[a7]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/creating_integration_manifest.md?plain=1#L438
[a8]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/manifest.json#L101
[a9]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/creating_integration_manifest.md?plain=1#L115
[a10]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2024-02-26-single-instance-only-manifest-option.md?plain=1#L14
[a11]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/creating_integration_manifest.md?plain=1#L99
[a12]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/frontend/extending/websocket-api.md?plain=1#L9
[a13]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/creating_integration_manifest.md?plain=1#L177
[a14]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/creating_integration_manifest.md?plain=1#L111
[a15]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/creating_integration_file_structure.md?plain=1#L41
[a16]: https://github.com/home-assistant/core/blob/3d989fe6f0e4c139fadd9b4706711c6e928940bf/AGENTS.md?plain=1#L71
[a17]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/core/integration-quality-scale/rules/config-flow.md?plain=1#L24
[a18]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/config_entries_index.md?plain=1#L90
[a19]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/asyncio_thread_safety.md?plain=1#L77
[a20]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/core/integration/options_flow.md?plain=1#L53
[a21]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2026-05-07-config-entry-listener-together-with-reloading-methods.md?plain=1#L9
[a22]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2026-05-26-advanced-mode-config-flow-deprecation.md?plain=1#L14
[a23]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/core/integration-quality-scale/rules/runtime-data.md?plain=1#L15
[a24]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/core/integration-quality-scale/rules/strict-typing.md?plain=1#L23
[a25]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2024-05-01-improved-hass-data-typing.md?plain=1#L15
[a26]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/core/integration-quality-scale/rules/config-entry-unloading.md?plain=1#L38
[a27]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/__init__.py#L380
[a28]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/config_entries_index.md?plain=1#L72
[a29]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/sidebar_shortcuts.py#L608
[a30]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/integration_setup_failures.md?plain=1#L33
[a31]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/core/integration-quality-scale/rules/test-before-setup.md?plain=1#L30
[a32]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/config_entries_index.md?plain=1#L81
[a33]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/core/integration/config_flow.md?plain=1#L252
[a34]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2022-07-08-generic-store.md?plain=1#L7
[a35]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/sidebar_shortcuts.py#L52
[a36]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2025-11-25-storage-helper-opt-in-serialize-in-executor.md?plain=1#L15
[a37]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/sidebar_shortcuts.py#L580
[a38]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2026-09-30-probatio-validation-engine.md?plain=1#L31
[a39]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/frontend/extending/websocket-api.md?plain=1#L35
[a40]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/base/websocket.py#L15
[a41]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/base/websocket.py#L6
[a42]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/auth_permissions.md?plain=1#L252
[a43]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/base/websocket.py#L63
[a44]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/frontend/extending/websocket-api.md?plain=1#L30
[a45]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/base/websocket.py#L55
[a46]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/auth_permissions.md?plain=1#L129
[a47]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/auth_permissions.md?plain=1#L141
[a48]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2021-01-29-custom-integration-changes.md?plain=1#L43
[a49]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2024-06-18-async_register_static_paths.md?plain=1#L15
[a50]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/static_files.py#L34
[a51]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/static_files.py#L43
[a52]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/panel.py#L100
[a53]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/panel.py#L221
[a54]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/panel.py#L49
[a55]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/frontend/custom-ui/creating-custom-panels.md?plain=1#L12
[a56]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2026-07-31-frontend-component-updates-2026.8.md?plain=1#L146
[a57]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/asyncio_blocking_operations.md?plain=1#L18
[a58]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/asyncio_blocking_operations.md?plain=1#L100
[a59]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/asyncio_categorizing_functions.md?plain=1#L7
[a60]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/asyncio_thread_safety.md?plain=1#L27
[a61]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/asyncio_imports.md?plain=1#L46
[a62]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2025-08-01-suggested-area-removed-from-deviceentry.md?plain=1#L12
[a63]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2026-09-15-device-entry-config-entries-deprecation.md?plain=1#L11
[a64]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/device_registry_index.md?plain=1#L258
[a65]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/internationalization/custom_integration.md?plain=1#L20
[a66]: https://github.com/home-assistant/core/blob/3d989fe6f0e4c139fadd9b4706711c6e928940bf/AGENTS.md?plain=1#L68
[a67]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/core/integration-quality-scale/rules/repair-issues.md?plain=1#L12
[a68]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/core/integration/config_flow.md?plain=1#L257
[a69]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/core/integration/diagnostics.md?plain=1#L17
[a70]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/core/integration-quality-scale/rules/action-setup.md?plain=1#L16
[a71]: https://github.com/home-assistant/core/blob/3d989fe6f0e4c139fadd9b4706711c6e928940bf/AGENTS.md?plain=1#L70
[a72]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2026-09-30-probatio-validation-engine.md?plain=1#L13
[a73]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2026-09-30-probatio-validation-engine.md?plain=1#L35
[a74]: https://github.com/home-assistant/core/blob/3d989fe6f0e4c139fadd9b4706711c6e928940bf/AGENTS.md?plain=1#L35
[a75]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/development_guidelines.md?plain=1#L42
[a76]: https://github.com/home-assistant/core/blob/3d989fe6f0e4c139fadd9b4706711c6e928940bf/AGENTS.md?plain=1#L66
[a77]: https://github.com/home-assistant/core/blob/3d989fe6f0e4c139fadd9b4706711c6e928940bf/AGENTS.md?plain=1#L69
[a78]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/creating_integration_tests_file_structure.md?plain=1#L12
[a79]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/core/integration-quality-scale/rules/config-flow-test-coverage.md?plain=1#L19
[a80]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/development_testing.md?plain=1#L108
[a81]: https://github.com/home-assistant/core/blob/3d989fe6f0e4c139fadd9b4706711c6e928940bf/AGENTS.md?plain=1#L43
[a82]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2020-04-16-hassfest.md?plain=1#L9
[a83]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/core/integration-quality-scale/index.md?plain=1#L160
[a84]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/docs/core/integration-quality-scale/index.md?plain=1#L162
[a85]: https://github.com/home-assistant/core/blob/3d989fe6f0e4c139fadd9b4706711c6e928940bf/AGENTS.md?plain=1#L76
[a86]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2025-02-19-new-config-entry-states.md?plain=1#L31
[a87]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2025-03-01-config-flow-unique-id.md?plain=1#L9
[a88]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2025-07-31-result-removed-from-flowresult.md?plain=1#L7
[a89]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2025-08-01-suggested-area-removed-from-deviceentry.md?plain=1#L7
[a90]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2025-09-22-deprecate-hass-argument-service-helpers.md?plain=1#L19
[a91]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2025-10-24-service-web-api-changes.md?plain=1#L11
[a92]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2025-11-25-storage-helper-opt-in-serialize-in-executor.md?plain=1#L7
[a93]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2026-01-13-replace-pre-commit-with-prek.md?plain=1#L8
[a94]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2026-02-24-brands-proxy-api.md?plain=1#L30
[a95]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2026-04-21-registering-custom-dashboard-strategies.md?plain=1#L7
[a96]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2026-05-07-config-entry-listener-together-with-reloading-methods.md?plain=1#L18
[a97]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2026-05-26-advanced-mode-config-flow-deprecation.md?plain=1#L18
[a98]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2026-07-20-ai-policy.md?plain=1#L14
[a99]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2026-07-21-device-registry-single-config-entry.md?plain=1#L9
[a100]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2026-07-31-frontend-component-updates-2026.8.md?plain=1#L148
[a101]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2026-08-19-device-registry-websocket-api-changes.md?plain=1#L14
[a102]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2026-09-17-Use-config-entry-exc-in-migration.md?plain=1#L15
[a103]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2026-09-28-central-config-flow-abort-reasons.md?plain=1#L8
[a104]: https://github.com/home-assistant/developers.home-assistant/blob/50b518898989b67bb76b69827f227aa6f0acd32a/blog/2026-09-30-probatio-validation-engine.md?plain=1#L89
