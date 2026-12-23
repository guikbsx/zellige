# Règles Home Assistant : le backend

Ce que les sources demandent à l'intégration Python `zellige` : manifeste, entrée de configuration, stockage des écrans, commandes WebSocket, panneau et fichiers du frontend. Zellige n'a ni cloud ni interrogation périodique, et ses seules entités propres sont les trois d'un écran (voir « Entités propres » dans AGENTS.md) : les règles qui ne concernent que le reste sont laissées de côté.

Chaque règle renvoie à la ligne de sa source, au commit noté dans [sources.md](sources.md). Une règle qui vient de Spook ou du gabarit communautaire, et pas de la documentation officielle, le dit. Les numéros ne changent plus : une règle retirée garde le sien, marquée « retirée ». Les questions que ces règles laissent ouvertes sont dans [../architecture/questions-ouvertes.md](../architecture/questions-ouvertes.md).

## Manifeste et structure

### A-01 Dossier et domaine

- **Règle.** Placer le code dans `custom_components/zellige/`. La clé `domain` du `manifest.json` vaut `zellige`, le nom exact du dossier, et ne change plus jamais.
- **Pourquoi.** Home Assistant trouve l'intégration par le nom de son dossier. Le domaine est définitif.
- **Sources.** [doc développeurs · core/integrations/manifest.md, l. 34][a1] · [doc développeurs · core/integrations/file-structure.md, l. 9][a2]

### A-02 Clé `version` obligatoire

- **Règle.** Mettre dans `manifest.json` une clé `version` que AwesomeVersion sait lire (SemVer ou CalVer), et la monter à chaque publication.
- **Pourquoi.** Elle est obligatoire pour une intégration personnalisée, et hassfest la vérifie.
- **Source.** [doc développeurs · core/integrations/manifest.md, l. 220][a3]

### A-03 `integration_type` explicite

- **Règle.** Déclarer `integration_type` dans le manifeste, sans compter sur la valeur par défaut `hub`. Pour nous, `service` est le plus plausible : un seul service par entrée, et c'est le choix de Spook. Ne pas prendre `system`, qui est réservé.
- **Pourquoi.** La doc recommande de le déclarer, et la valeur par défaut décrit une passerelle vers plusieurs appareils, ce que nous ne sommes pas.
- **Sources.** [doc développeurs · core/integrations/manifest.md, l. 69][a4] · [doc développeurs · core/integrations/manifest.md, l. 75][a5] · [Spook · spook/manifest.json, l. 100][a6]

### A-04 `iot_class` honnête

- **Règle.** Choisir une `iot_class` locale. Nous ne parlons à aucun appareil, donc `calculated` décrit le mieux l'intégration. Spook, qui est dans la même situation, a pris `local_push`. Ne jamais prendre une classe `cloud_*` ni `*_polling`.
- **Pourquoi.** La classe dit comment l'intégration communique. Nous n'avons ni cloud ni interrogation périodique.
- **Sources.** [doc développeurs · core/integrations/manifest.md, l. 63][a7] · [Spook · spook/manifest.json, l. 101][a8]

### A-05 `config_flow: true` et `single_config_entry`

- **Règle.** Déclarer `"config_flow": true` avec un fichier `config_flow.py`. Si une seule instance a du sens, ajouter `"single_config_entry": true` et ne pas coder la vérification d'unicité dans le flux.
- **Pourquoi.** Home Assistant refuse alors lui-même d'ouvrir un second flux. Une vérification faite à la main doit être remplacée par cette option.
- **Sources.** [doc développeurs · core/integrations/manifest.md, l. 139][a9] · [doc développeurs · blog/2024-02-26-single-instance-only-manifest-option.md, l. 17][a10]

### A-06 Dépendances et exigences

- **Règle.** Lister dans `dependencies` les intégrations qui doivent être chargées avant nous : `http` et `frontend` (Spook les déclare pour son panneau). `websocket_api` n'en a pas besoin. Ne déclarer aucune bibliothèque `requirements` déjà fournie par le cœur. L'objectif est de n'en avoir aucune.
- **Pourquoi.** Une dépendance garantit que l'autre intégration est mise en place avant nous. Le guide de publication demande `frontend` et `http` à une intégration qui sert sa propre interface. La doc dit que l'API WebSocket n'est pas une dépendance à déclarer.
- **Sources.** [doc développeurs · core/integrations/manifest.md, l. 178][a11] · [doc développeurs · frontend/extending/websocket-api.md, l. 52][a12] · [doc développeurs · core/integrations/manifest.md, l. 151][a13] · [doc développeurs · marketplace/guides/integrations.md, l. 103][a106]

### A-07 `codeowners`, `documentation`, `issue_tracker`, images de marque

- **Règle.** Renseigner `codeowners` (au moins notre compte GitHub), `documentation` (en `https`) et `issue_tracker` vers le dépôt public. Fournir `brand/icon.png` et `brand/logo.png` (plus les variantes `dark_` et `@2x`) dans le dossier de l'intégration.
- **Pourquoi.** `issue_tracker` est le lien de signalement d'une intégration hors cœur. Depuis 2026.3, une intégration personnalisée porte ses propres images, qui passent avant celles du CDN.
- **Sources.** [doc développeurs · core/integrations/manifest.md, l. 46][a14] · [doc développeurs · core/integrations/file-structure.md, l. 57][a15] · [doc développeurs · core/integrations/manifest.md, l. 50][a105]

### A-08 Constantes et modules communs

- **Règle.** Mettre `DOMAIN` et les constantes partagées dans `const.py`. Une constante utilisée par un seul module reste dans ce module. Ne jamais importer une constante d'un module de plateforme dans un autre.
- **Pourquoi.** C'est la convention du cœur, et elle évite des imports croisés fragiles.
- **Source.** [cœur · AGENTS.md, l. 73][a16]

## Entrée de configuration et cycle de vie

### A-09 Configuration par l'interface, rien en YAML

- **Règle.** Faire toute la configuration par le flux `async_step_user`. Ranger dans `ConfigEntry.data` ce qui est nécessaire au fonctionnement, dans `ConfigEntry.options` les réglages modifiables. Ne pas lire de bloc `zellige:` dans `configuration.yaml`.
- **Pourquoi.** Le flux de configuration est la manière standard de mettre en place une intégration. Les règles bronze l'exigent.
- **Source.** [doc développeurs · core/quality-scale/config-flow.md, l. 13][a17]

### A-10 Ne jamais modifier une ConfigEntry à la main

- **Règle.** Ne jamais écrire dans `entry.data` ni dans `entry.options`. Passer par `hass.config_entries.async_update_entry(...)`, depuis la boucle d'événements.
- **Pourquoi.** La doc l'interdit. Aucune version synchrone n'existe.
- **Sources.** [doc développeurs · core/integrations/config-entries.md, l. 144][a18] · [doc développeurs · core/internals/thread-safety.md, l. 70][a19]

### A-11 Flux d'options : `OptionsFlowWithReload`, sans écouteur

- **Règle.** Si un changement d'option doit recharger l'intégration, hériter de `OptionsFlowWithReload`. Ne pas ajouter en plus `entry.add_update_listener` pour recharger. Regrouper les réglages secondaires en `section(...)` et ne jamais s'appuyer sur `show_advanced_options`.
- **Pourquoi.** `OptionsFlowWithReload` lève une erreur si l'entrée a un écouteur. Combiner un écouteur et les autres méthodes de rechargement est déprécié depuis 2026.6, et l'erreur était annoncée pour 2026.12. Le mode avancé est supprimé en 2027.6.
- **Sources.** [doc développeurs · core/integrations/options-flow.md, l. 68][a20] · [doc développeurs · core/integrations/options-flow.md, l. 88][a126] · [doc développeurs · blog/2026-05-07-config-entry-listener-together-with-reloading-methods.md, l. 11][a21] · [doc développeurs · blog/2026-05-26-advanced-mode-config-flow-deprecation.md, l. 18][a22]

### A-12 `runtime_data` typé

- **Règle.** Garder l'état vivant (gestionnaire du stockage, fonctions de désabonnement) dans `entry.runtime_data`, typé par un alias `type ZelligeConfigEntry = ConfigEntry[ZelligeData]` utilisé partout. Ne pas utiliser `hass.data[DOMAIN]` pour cela. Pour ce qui doit survivre à un rechargement (voir A-17, A-19 et A-21), utiliser une clé typée `HassKey`.
- **Pourquoi.** C'est une règle bronze. Avec un typage strict, l'alias typé est obligatoire. `HassKey` permet de typer `hass.data`.
- **Sources.** [doc développeurs · core/quality-scale/runtime-data.md, l. 11][a23] · [doc développeurs · core/quality-scale/strict-typing.md, l. 34][a24] · [doc développeurs · blog/2024-05-01-improved-hass-data-typing.md, l. 19][a25]

### A-13 Déchargement complet

- **Règle.** Écrire `async_unload_entry`. Inscrire chaque nettoyage avec `entry.async_on_unload(...)` : panneau, désabonnements, minuteries. Le déchargement doit enlever le panneau de la barre latérale.
- **Pourquoi.** C'est une règle argent. `async_on_unload` seul ne suffit pas.
- **Sources.** [doc développeurs · core/quality-scale/config-entry-unloading.md, l. 46][a26] · [Spook · spook/__init__.py, l. 380][a27]

### A-14 Suppression : effacer nos fichiers `.storage`

- **Règle.** Écrire `async_remove_entry` et y appeler `Store(...).async_remove()` pour chaque fichier que nous avons créé. Chaque étape est isolée, pour qu'un échec n'empêche pas les autres.
- **Pourquoi.** L'entrée est déjà retirée de `hass.config_entries` quand la fonction est appelée. Si nous n'effaçons pas nos fichiers à ce moment-là, ils restent orphelins.
- **Sources.** [doc développeurs · core/integrations/config-entries.md, l. 131][a28] · [Spook · spook/frontend/sidebar_shortcuts.py, l. 608][a29]

### A-15 Échecs de mise en place

- **Règle.** Dans `async_setup_entry`, lever `ConfigEntryNotReady` pour une cause passagère et `ConfigEntryError` pour une cause durable, par exemple un fichier de stockage illisible. Ne rien journaliser au-dessus du niveau debug pour une nouvelle tentative.
- **Pourquoi.** Home Assistant relance tout seul et affiche le message dans l'interface. Des journaux en plus inondent les logs.
- **Sources.** [doc développeurs · core/integrations/setup-failures.md, l. 77][a30] · [doc développeurs · core/quality-scale/test-before-setup.md, l. 15][a31]

### A-16 Versions de l'entrée et migration

- **Règle.** Déclarer `VERSION` et `MINOR_VERSION` sur la classe du flux. Dès que le format de `data` ou `options` change, écrire `async_migrate_entry` dans `__init__.py`. En cas d'échec, lever `ConfigEntryNotReady` ou `ConfigEntryError` (traduisibles) plutôt que de renvoyer `False`.
- **Pourquoi.** Sans migration, un changement de version majeure empêche le chargement. `ConfigEntryNotReady` fait réessayer plus tard. Toute autre exception mène à l'état `migration_error`, dont on ne sort que par une réparation suivie de `async_retry_migration`.
- **Sources.** [doc développeurs · core/integrations/config-entries.md, l. 171][a32] · [doc développeurs · core/integrations/config-entries.md, l. 203][a33]

### A-46 Réussir sans valeur de retour, échouer par une exception

- **Règle.** `async_setup_entry`, `async_unload_entry` et `async_migrate_entry` renvoient `None` quand tout va bien. En cas d'échec, elles lèvent une exception de `ConfigEntry*` avec un message traduit, au lieu de renvoyer `False`.
- **Pourquoi.** C'est la forme imposée au cœur depuis 2026.11. Une intégration personnalisée peut encore renvoyer un booléen, sans dépréciation, mais un `False` ne montre à l'utilisateur qu'un message générique. Zellige vise 2026.11 au minimum : rien n'oblige à garder l'ancienne forme.
- **Sources.** [doc développeurs · core/integrations/config-entries.md, l. 70][a107] · [doc développeurs · core/integrations/config-entries.md, l. 211][a108] · [doc développeurs · blog/2026-10-23-config-entry-methods-return-none.md, l. 11][a109]

### A-47 Toujours passer `step_id`

- **Règle.** Dans tous les flux (configuration, options, réparation), donner `step_id` à `async_show_form`, `async_show_menu`, `async_show_progress` et `async_external_step`.
- **Pourquoi.** Sans lui, une intégration personnalisée journalise un avertissement depuis 2026.11, et l'argument devient obligatoire en 2027.5.
- **Source.** [doc développeurs · blog/2026-10-23-flow-results-require-step-id.md, l. 42][a110]

## Stockage des écrans

### A-17 `Store` typé, clé préfixée par le domaine

- **Règle.** Stocker les écrans avec `homeassistant.helpers.storage.Store`, typé (`Store[ZelligeStorage]`, avec un `TypedDict`). Nommer la clé `f"{DOMAIN}.<sujet>"` et déclarer une constante `STORAGE_VERSION`. Le fichier atterrit dans `.storage/`. Ne jamais l'ouvrir avec `open()`.
- **Pourquoi.** Le blog recommande de typer les données du `Store`. Spook nomme ses clés ainsi.
- **Sources.** [doc développeurs · blog/2022-07-08-generic-store.md, l. 11][a34] · [Spook · spook/frontend/sidebar_shortcuts.py, l. 52][a35]

### A-18 Sérialisation : rester dans la boucle par défaut

- **Règle.** Garder `serialize_in_event_loop=True`, la valeur par défaut. Si on le passe à `False`, la fonction donnée à `async_delay_save` doit être sûre entre threads et ne doit pas toucher à `hass`.
- **Pourquoi.** Depuis fin 2025, ce comportement est un choix explicite. L'ancien fonctionnement en thread séparé n'était pas sûr.
- **Source.** [doc développeurs · blog/2025-11-25-storage-helper-opt-in-serialize-in-executor.md, l. 19][a36]

### A-19 Charger une fois, écrire en différé, garder à travers les rechargements

- **Règle.** Charger le `Store` une seule fois et garder l'objet dans `hass.data` sous une `HassKey`. Écrire avec `async_delay_save` pour les modifications de l'éditeur, et avec `async_save` quand l'écriture doit être immédiate. Ne pas relire le disque à chaque rechargement de l'entrée.
- **Pourquoi.** C'est le motif de Spook. Une relecture pendant la fenêtre d'écriture différée perdrait la dernière modification.
- **Source.** [Spook · spook/frontend/sidebar_shortcuts.py, l. 580][a37]

### A-20 Valider les données stockées au chargement aussi

- **Règle.** Valider le contenu du `Store` à la lecture, pas seulement avant l'écriture, avec le même schéma. Une donnée invalide devient une erreur claire (A-15) ou une réparation (A-36), jamais un plantage plus tard.
- **Pourquoi.** Depuis 2026.9, le moteur de validation est plus strict. Des données mal formées, qu'on ne validait qu'en écriture, ont cassé des mises en place.
- **Source.** [doc développeurs · blog/2026-09-30-probatio-validation-engine.md, l. 33][a38]

## Commandes WebSocket

### A-21 Déclaration et enregistrement

- **Règle.** Déclarer chaque commande avec `@websocket_api.websocket_command({...})`. Ajouter `@websocket_api.async_response` dès qu'elle attend quelque chose, une écriture du `Store` par exemple. L'enregistrer avec `websocket_api.async_register_command(hass, handler)` dans `async_setup`, donc une seule fois par processus. Un `async_setup` demande aussi `CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)`, que hassfest exige. Une commande ne se désenregistre pas : si l'entrée n'est pas chargée, elle répond par une erreur plutôt que d'utiliser des objets périmés.
- **Pourquoi.** La doc enregistre les commandes dans `async_setup`. D'après Spook, une commande enregistrée ne se retire plus, et la réenregistrer remplace silencieusement la précédente.
- **Sources.** [doc développeurs · frontend/extending/websocket-api.md, l. 54][a39] · [doc développeurs · core/internals/websocket-api.md, l. 573][a111] · [doc développeurs · core/integrations/yaml.md, l. 21][a112] · [Spook · spook/base/websocket.py, l. 15][a40]

### A-22 Nommage des commandes

- **Règle.** Nommer les commandes `zellige/<zone>/<verbe>`, en snake_case, par exemple `zellige/screens/list` ou `zellige/screens/save`. Considérer un nom publié comme définitif.
- **Pourquoi.** Un frontend déjà déployé, par exemple sur une tablette qui n'a pas rechargé la page, appelle les commandes par leur nom.
- **Source.** [Spook · spook/base/websocket.py, l. 6][a41]

### A-23 Droits : décider pour chaque commande

- **Règle.** Chaque commande déclare si elle est réservée aux administrateurs. Les commandes qui écrivent (créer, modifier ou supprimer un écran) prennent `@websocket_api.require_admin`. Ce décorateur se place au-dessus des autres. Pour les lectures, vérifier `connection.user` au besoin.
- **Pourquoi.** La doc fournit `require_admin` pour cela. Spook impose que chaque commande le déclare, sans valeur par défaut.
- **Sources.** [doc développeurs · core/internals/websocket-api.md, l. 610][a42] · [Spook · spook/base/websocket.py, l. 63][a43]

### A-24 Réponses et erreurs

- **Règle.** Répondre par `connection.send_result(msg["id"], ...)` avec un `dict` qui se sérialise en JSON. En cas d'échec, `connection.send_error(msg["id"], code, message)` avec un code stable que le frontend peut tester, par exemple `not_found` ou `not_loaded`.
- **Pourquoi.** C'est le contrat de l'API WebSocket. Un code d'erreur propre permet au frontend de distinguer les cas.
- **Sources.** [doc développeurs · frontend/extending/websocket-api.md, l. 40][a44] · [Spook · spook/base/websocket.py, l. 55][a45]

### A-25 Agir au nom de l'utilisateur

- **Règle.** Si le backend appelle un service pour le compte d'un utilisateur (depuis une commande WebSocket), passer `context=connection.context(msg)` et vérifier `user.permissions.check_entity(entity_id, POLICY_CONTROL)`. Sinon, lever `Unauthorized`. Le mieux est encore de laisser le frontend appeler `call_service`, qui fait ces vérifications lui-même.
- **Pourquoi.** Le contrôle des droits repose sur le contexte. Une action sans `user_id` échappe aux droits de l'utilisateur.
- **Sources.** [doc développeurs · core/internals/permissions.md, l. 56][a46] · [doc développeurs · core/internals/permissions.md, l. 84][a47]

## Panneau et fichiers du frontend

### A-26 Servir les fichiers uniquement par `async_register_static_paths`

- **Règle.** Servir le frontend compilé avec `await hass.http.async_register_static_paths([StaticPathConfig(url, str(path), cache_headers)])`, `StaticPathConfig` venant de `homeassistant.components.http`. Ne jamais monter sa propre route de fichiers. Ne jamais utiliser `register_static_path`, qui est supprimé.
- **Pourquoi.** C'est la seule méthode admise. Toute autre peut causer des bogues ou des failles de sécurité. L'ancienne méthode faisait des entrées-sorties bloquantes.
- **Sources.** [doc développeurs · blog/2021-01-29-custom-integration-changes.md, l. 45][a48] · [doc développeurs · blog/2024-06-18-async_register_static_paths.md, l. 19][a49]

### A-27 Chemin statique sous `/api/`, enregistré une seule fois

- **Règle.** Servir sous `/api/zellige/static`, enregistrer dans `async_setup`, donc une seule fois par processus, ne rien faire si `hass.http is None`, et tester l'existence du dossier dans l'exécuteur.
- **Pourquoi.** Un chemin statique ne se retire pas : la doc l'enregistre donc dans `async_setup`. D'après Spook, le service worker du frontend ne met rien en cache sous `/api/` ; l'exemple officiel, lui, sert sous `/<domaine>`.
- **Sources.** [doc développeurs · marketplace/guides/integrations.md, l. 133][a113] · [Spook · spook/frontend/static_files.py, l. 34][a50] · [Spook · spook/frontend/static_files.py, l. 43][a51]

### A-28 Invalidation du cache par empreinte du contenu

- **Règle.** Avec `cache_headers=True`, ajouter à l'URL du module une empreinte du fichier compilé (`?v=<sha256 court>`), calculée dans l'exécuteur au démarrage. Pas le numéro de version.
- **Pourquoi.** Les fichiers sont mis en cache longtemps. Sans changement d'URL, une tablette murale garderait l'ancien frontend.
- **Source.** [Spook · spook/frontend/panel.py, l. 100][a52]

### A-29 Enregistrer le panneau depuis l'intégration

- **Règle.** Enregistrer l'onglet avec `panel_custom.async_register_panel(hass, frontend_url_path=..., webcomponent_name=..., module_url=..., sidebar_title=..., sidebar_icon=..., require_admin=..., config_panel_domain=DOMAIN)`, et l'enlever au déchargement avec `frontend.async_remove_panel(hass, url_path)`. Prendre un chemin d'URL sans trait d'union, par exemple `zellige`. L'élément doit être un custom element.
- **Pourquoi.** La doc décrit l'enregistrement et le retrait depuis une intégration, avec les mêmes options que la forme YAML. `config_panel_domain` et le chemin sans trait d'union viennent de Spook. Un chemin sans trait d'union ne peut pas entrer en collision avec un tableau de bord.
- **Sources.** [Spook · spook/frontend/panel.py, l. 221][a53] · [Spook · spook/frontend/panel.py, l. 49][a54] · [doc développeurs · frontend/custom-ui/panel.md, l. 103][a55] · [doc développeurs · frontend/custom-ui/panel.md, l. 77][a114]

### A-30 Zones de sécurité des écrans

- **Règle.** Décider explicitement de `handle_safe_area` pour le panneau. Par défaut, Home Assistant ajoute des marges autour des encoches et barres système. Un affichage mural plein écran voudra sans doute les gérer lui-même.
- **Pourquoi.** C'est un changement de 2026.8 qui touche directement les écrans Android.
- **Sources.** [doc développeurs · blog/2026-07-31-frontend-component-updates-2026.8.md, l. 149][a56] · [doc développeurs · frontend/custom-ui/panel.md, l. 75][a115]

## Asyncio

### A-31 Aucune entrée-sortie bloquante dans la boucle

- **Règle.** Toute lecture de fichier (`open`, `Path.read_bytes`, `is_dir`, `os.listdir`, calcul d'empreinte) passe par `await hass.async_add_executor_job(...)`. Pendant le développement, activer le mode debug d'asyncio.
- **Pourquoi.** Un appel bloquant fige toute l'instance. Home Assistant les détecte et les signale.
- **Sources.** [doc développeurs · core/internals/blocking-operations.md, l. 14][a57] · [doc développeurs · core/internals/blocking-operations.md, l. 37][a58]

### A-32 Préfixe `async_` et `@callback`

- **Règle.** Préfixer par `async_` toute fonction qui doit tourner dans la boucle. Décorer avec `@callback` les fonctions synchrones sans entrée-sortie, comme les écouteurs d'événements ou de registres. Les registres ne se modifient que depuis la boucle.
- **Pourquoi.** Sans `@callback`, un écouteur part dans l'exécuteur et fait des appels qui ne sont pas sûrs entre threads.
- **Sources.** [doc développeurs · core/internals/asyncio.md, l. 17][a59] · [doc développeurs · core/internals/thread-safety.md, l. 51][a60]

### A-33 Imports en tête de module, `TYPE_CHECKING` pour les types

- **Règle.** Importer en tête de module. Mettre les imports servant seulement au typage sous `if TYPE_CHECKING:`. Pas d'import tardif dans la boucle.
- **Pourquoi.** Un import lit le disque. Fait en tête de module, il a lieu avant la boucle ou dans l'exécuteur d'import.
- **Source.** [doc développeurs · core/internals/blocking-operations.md, l. 92][a61]

## Pièces, appareils, entités

### A-34 Lire les registres avec les attributs actuels

- **Règle.** Pour la pièce d'un appareil, lire `DeviceEntry.area_id`, jamais `suggested_area`. Pour son entrée, lire `DeviceEntry.config_entry_id`, plus `config_entries` ni `primary_config_entry`. Prévoir les appareils enfants : ils héritent de la pièce de leur parent, sauf s'ils en ont une propre.
- **Pourquoi.** `suggested_area` est déprécié (retiré en 2026.9). Depuis 2026.8, un appareil n'appartient qu'à une seule entrée. Les appareils enfants arrivent en 2026.9.
- **Sources.** [doc développeurs · blog/2025-08-01-suggested-area-removed-from-deviceentry.md, l. 16][a62] · [doc développeurs · blog/2026-09-15-device-entry-config-entries-deprecation.md, l. 15][a63] · [doc développeurs · core/integrations/device-registry.md, l. 133][a64]

## Erreurs, traductions, réparations, diagnostics

### A-35 Traductions : `translations/*.json`, jamais `strings.json`

- **Règle.** Écrire à la main `translations/en.json` (et `fr.json`) avec le texte complet de chaque clé : flux de configuration, options, exceptions, réparations. Pas de `strings.json`, pas de références `[%key:...%]`. Les exceptions levées vers l'utilisateur prennent `translation_domain=DOMAIN` et `translation_key`, sans `str(err)` en paramètre.
- **Pourquoi.** Une intégration personnalisée ne passe pas par l'étape de construction des traductions. Avec `strings.json`, l'interface affiche les clés brutes.
- **Sources.** [doc développeurs · core/integrations/translations.md, l. 337][a65] · [cœur · AGENTS.md, l. 70][a66]

### A-36 Réparations utiles seulement

- **Règle.** Ne créer une réparation (`ir.async_create_issue`) que si l'utilisateur peut agir : fichier d'écrans illisible, migration bloquée. L'`issue_id` est unique dans le domaine, et la `translation_key` a son texte dans `translations/`. Une réparation qui concerne l'entrée de configuration passe `config_entry_id` : Home Assistant l'efface alors avec l'entrée. Ne pas l'effacer au déchargement.
- **Pourquoi.** Une réparation qui ne propose aucune action n'est que du bruit. Une migration ratée se relance après correction.
- **Sources.** [doc développeurs · core/quality-scale/repair-issues.md, l. 13][a67] · [doc développeurs · core/integrations/config-entries.md, l. 207][a68] · [doc développeurs · core/integrations/repairs.md, l. 100][a116]

### A-37 Diagnostics

- **Règle.** Fournir `diagnostics.py` avec `async_get_config_entry_diagnostics` : nombre d'écrans, version du stockage, version du frontend servi. Passer les données par `async_redact_data` pour retirer tout ce qui est sensible. Les réparations de l'intégration partent aussi dans le fichier : si l'une d'elles porte une donnée sensible, lister ses clés dans `ISSUE_KEYS_TO_REDACT` (à partir de 2027.1).
- **Pourquoi.** C'est une règle or, et un outil de débogage pour les utilisateurs.
- **Sources.** [doc développeurs · core/integrations/diagnostics.md, l. 58][a69] · [doc développeurs · core/integrations/diagnostics.md, l. 64][a117] · [doc développeurs · blog/2026-12-04-diagnostics-issues-to-redact.md, l. 13][a118]

### A-38 Actions de service, si nous en ajoutons

- **Règle.** Enregistrer les actions de service dans `async_setup`, pas dans `async_setup_entry`. Lever `ServiceValidationError` pour une mauvaise entrée, `HomeAssistantError` pour un échec. Enregistrer une action sensible avec `async_register_admin_service`.
- **Pourquoi.** Les automatisations restent validables même si l'entrée n'est pas chargée, et les actions d'administration sont protégées.
- **Sources.** [doc développeurs · core/quality-scale/action-setup.md, l. 11][a70] · [cœur · AGENTS.md, l. 72][a71]

## Validation, style, typage

### A-39 Bibliothèque de validation : Probatio

- **Règle.** Écrire les schémas (flux, commandes WebSocket, contenu du `Store`) avec `probatio`, comme toute la doc actuelle. `import voluptuous as vol` fonctionne encore, mais n'ouvre pas `TypedDictSchema`, `Secret` ni les erreurs structurées.
- **Pourquoi.** Depuis 2026.9, Probatio remplace voluptuous, qui n'est plus installé. L'importer directement exige au moins Home Assistant 2026.9.
- **Sources.** [doc développeurs · blog/2026-09-30-probatio-validation-engine.md, l. 15][a72] · [doc développeurs · blog/2026-09-30-probatio-validation-engine.md, l. 37][a73]

### A-40 Python 3.14, Ruff, journaux

- **Règle.** Cibler Python 3.14. Formater et vérifier avec Ruff. Docstring en tête de chaque fichier. Dans les journaux, formatage `%`, pas de nom d'intégration, pas de point final, aucun secret. `debug` pour tout ce qui ne s'adresse pas à l'utilisateur.
- **Pourquoi.** Ce sont les règles de style du cœur, que la CI applique.
- **Sources.** [cœur · AGENTS.md, l. 36][a74] · [doc développeurs · core/development/style.md, l. 64][a75]

### A-41 Code sobre

- **Règle.** Garder des blocs `try` minimaux, avec la suite dans le `else`. Utiliser `data["clé"]` quand la validation garantit la présence de la clé. Commentaires courts qui disent pourquoi, sans commentaires de section. Les `assert` qui servent seulement au typage vont sous `if TYPE_CHECKING:`.
- **Pourquoi.** Ce sont les consignes de relecture du cœur. Elles visent les erreurs masquées et le bruit dans le code.
- **Sources.** [cœur · AGENTS.md, l. 68][a76] · [cœur · AGENTS.md, l. 71][a77]

## Tests et validation

### A-42 Tests : structure et couverture

- **Règle.** Utiliser le harnais officiel `pytest-homeassistant`, à la version exacte de Home Assistant que l'on teste, et jamais avec `pytest-homeassistant-custom-component`. Tests sous `tests/` avec `conftest.py`, `test_config_flow.py`, `test_init.py` (mise en place, rechargement, déchargement) et `test_websocket.py`. Viser 100 % de couverture sur le flux de configuration et plus de 95 % ailleurs. Passer par les interfaces du cœur (`hass.config_entries.async_setup`, client WebSocket) et non par nos fonctions internes. Annoter le type de chaque paramètre de test. Utiliser `pytest.mark.parametrize` et des instantanés Syrupy `.ambr`. Ne jamais écrire `# pragma: no cover` : retirer le code qui ne peut pas être atteint, comme la garde d'une entrée que le schéma d'une action valide déjà, et tester celui qui peut l'être, gestionnaire d'erreur inattendue compris.
- **Pourquoi.** Ce sont les règles bronze et argent et les consignes de test du cœur. Une ligne retirée de la mesure reste dans le code sans jamais être essayée.
- **Sources.** [doc développeurs · core/development/tests.md, l. 39][a78] · [doc développeurs · core/quality-scale/config-flow-test-coverage.md, l. 11][a79] · [doc développeurs · core/development/tests.md, l. 48][a80] · [doc développeurs · marketplace/guides/testing.md, l. 20][a119] · [doc développeurs · marketplace/guides/testing.md, l. 31][a120] · [cœur · AGENTS.md, l. 44][a81] · [cœur · AGENTS.md, l. 64][a129]

### A-43 Hassfest en CI

- **Règle.** Faire tourner l'action GitHub `home-assistant/actions/hassfest` à chaque push et chaque nuit, pour valider le manifeste et les traductions.
- **Pourquoi.** Hassfest valide aussi les intégrations personnalisées et suit le canal bêta, ce qui prévient les incompatibilités à venir.
- **Source.** [doc développeurs · blog/2020-04-16-hassfest.md, l. 11][a82]

### A-44 L'échelle de qualité comme objectif, pas comme garantie

- **Règle.** Suivre les règles bronze qui nous concernent (`config-flow`, `config-flow-test-coverage`, `runtime-data`, `test-before-setup`, `unique-config-entry` via `single_config_entry`, `common-modules`, `brands`, `dependency-transparency`), les règles argent (`config-entry-unloading`, `integration-owner`, `test-coverage`, `action-exceptions` si nous avons des actions), les règles or (`diagnostics`, `exception-translations`, `repair-issues`) et la règle platine `strict-typing`. Les règles sur les entités, l'interrogation, la découverte et la réauthentification ne s'appliquent pas. Nous pourrons tenir un `quality_scale.yaml`, mais personne ne nous notera.
- **Pourquoi.** Home Assistant ne relit pas les intégrations personnalisées, mais présente l'échelle comme un bon guide pour elles.
- **Sources.** [doc développeurs · core/quality-scale/tiers.md, l. 92][a83] · [doc développeurs · marketplace/guides/integrations.md, l. 225][a84]

### A-45 Contributions en amont et agents

- **Règle.** Dans les dépôts `home-assistant/*`, aucun agent n'ouvre de ticket ni de PR et ne publie de commentaire de lui-même. Un humain relit et sait expliquer chaque modification. Cela vaut pour toute contribution en amont faite depuis Zellige.
- **Pourquoi.** C'est la politique IA de l'Open Home Foundation, publiée le 2026-07-20. Une contribution qui ne la respecte pas est fermée.
- **Source.** [cœur · AGENTS.md, l. 78][a85]

## Changements récents

Billets du blog des développeurs, de 2025-01 à 2026-12, retenus pour leur effet sur une intégration comme la nôtre.

- 2025-02-19 : nouveaux états `UNLOAD_IN_PROGRESS` et `FAILED_UNLOAD`. Quand `async_remove_entry` est appelé, l'entrée a déjà été retirée. ([doc développeurs · blog/2025-02-19-new-config-entry-states.md, l. 35][a86])
- 2025-03-01 : créer une entrée avec un `unique_id` déjà enregistré est déprécié. Il faut interrompre le flux, pas remplacer l'entrée. ([doc développeurs · blog/2025-03-01-config-flow-unique-id.md, l. 13][a87])
- 2025-07-31 : `result` disparaît de `FlowResult`. Cela touche seulement les tests et le typage. ([doc développeurs · blog/2025-07-31-result-removed-from-flowresult.md, l. 11][a88])
- 2025-08-01 : `DeviceEntry.suggested_area` est déprécié, retrait en 2026.9 (voir A-34). ([doc développeurs · blog/2025-08-01-suggested-area-removed-from-deviceentry.md, l. 11][a89])
- 2025-09-22 : l'argument `hass` des helpers de service (`async_extract_entity_ids`, etc.) est retiré en 2026.10. ([doc développeurs · blog/2025-09-22-deprecate-hass-argument-service-helpers.md, l. 23][a90])
- 2025-10-24 : `get_services` ne renvoie plus les traductions des actions. Le frontend doit utiliser `frontend/get_translations`. ([doc développeurs · blog/2025-10-24-service-web-api-changes.md, l. 15][a91])
- 2025-11-25 : `Store` sérialise par défaut dans la boucle d'événements (voir A-18). ([doc développeurs · blog/2025-11-25-storage-helper-opt-in-serialize-in-executor.md, l. 11][a92])
- 2026-01-13 : `prek` remplace `pre-commit` dans le cœur, avec la même configuration. ([doc développeurs · blog/2026-01-13-replace-pre-commit-with-prek.md, l. 11][a93])
- 2026-02-24 (2026.3) : dossier `brand/` dans l'intégration personnalisée (voir A-07). ([doc développeurs · blog/2026-02-24-brands-proxy-api.md, l. 33][a94])
- 2026-04-21 (2026.5) : on peut enregistrer des stratégies de tableau de bord personnalisées. C'est une alternative ou un complément au panneau (voir les questions ouvertes). ([doc développeurs · blog/2026-04-21-registering-custom-dashboard-strategies.md, l. 11][a95])
- 2026-05-07 : un écouteur combiné à un rechargement est déprécié en 2026.6 et devient une erreur en 2026.12 (voir A-11). ([doc développeurs · blog/2026-05-07-config-entry-listener-together-with-reloading-methods.md, l. 20][a96])
- 2026-05-26 : le mode avancé est supprimé des flux, `show_advanced_options` est retiré en 2027.6. Il faut utiliser des sections. ([doc développeurs · blog/2026-05-26-advanced-mode-config-flow-deprecation.md, l. 22][a97])
- 2026-07-20 : politique IA de l'Open Home Foundation (voir A-45). ([doc développeurs · blog/2026-07-20-ai-policy.md, l. 18][a98])
- 2026-07-21 (2026.8) : un appareil n'appartient plus qu'à une seule entrée. Les anciens attributs restent jusqu'en 2027.8, repoussé à 2027.10 pour les intégrations personnalisées. ([doc développeurs · blog/2026-07-21-device-registry-single-config-entry.md, l. 13][a99] · [doc développeurs · blog/2026-09-15-device-entry-config-entries-deprecation.md, l. 15][a63])
- 2026-07-31 (2026.8) : marges de sécurité par défaut sur les panneaux personnalisés, désactivables avec `handle_safe_area` (voir A-30). ([doc développeurs · blog/2026-07-31-frontend-component-updates-2026.8.md, l. 151][a100])
- 2026-08-19 (2026.8 et 2026.9) : `config/device_registry/list` reçoit `config_entry_id` et `config_subentry_id`, et des appareils enfants apparaissent. Les anciens champs sont retirés en 2027.8. Cela concerne notre lecture des appareils. ([doc développeurs · blog/2026-08-19-device-registry-websocket-api-changes.md, l. 18][a101])
- 2026-09-17 : `async_migrate_entry` peut lever les exceptions de config entry. Une réparation permet de relancer la migration (voir A-16). ([doc développeurs · blog/2026-09-17-Use-config-entry-exc-in-migration.md, l. 17][a102])
- 2026-09-28 (2026.10) : `single_instance_allowed` et d'autres motifs d'interruption sont traduits par le domaine `homeassistant`. ([doc développeurs · blog/2026-09-28-central-config-flow-abort-reasons.md, l. 11][a103])
- 2026-09-30 (2026.9) : Probatio remplace voluptuous (voir A-20 et A-39). Probatio est plus récent que ce que la plupart des assistants connaissent : vérifier son API dans sa documentation avant d'écrire un schéma, ne pas l'écrire de mémoire. ([doc développeurs · blog/2026-09-30-probatio-validation-engine.md, l. 91][a104])
- 2026-10-13 (2026.11) : `DeviceInfo` devient une classe de données. Sans effet ici, puisque Zellige ne crée pas d'appareil. ([doc développeurs · blog/2026-10-13-device-info-class.md, l. 23][a128])
- 2026-10-16 : la documentation des développeurs déménage vers `contributors.home-assistant.io`, et ses pages sont réécrites. Les liens de cette page y mènent depuis le 2026-12-21. Règles corrigées à cette occasion : A-06, A-07, A-11, A-16, A-21, A-23, A-25, A-27, A-29, A-30, A-36, A-37, A-42 et A-44. Nouvelles : A-46 et A-47.
- 2026-10-20 (2026.11) : clé `categories` dans le manifeste, facultative pour une intégration personnalisée. ([doc développeurs · blog/2026-10-20-integration-categories.md, l. 36][a122])
- 2026-10-23 (2026.11) : les fonctions d'entrée de configuration renvoient `None` (voir A-46). ([doc développeurs · blog/2026-10-23-config-entry-methods-return-none.md, l. 11][a109])
- 2026-10-23 (2026.11) : `step_id` devient obligatoire dans les flux, en 2027.5 pour une intégration personnalisée (voir A-47). ([doc développeurs · blog/2026-10-23-flow-results-require-step-id.md, l. 42][a110])
- 2026-10-28 (2026.11) : une réparation peut appartenir à une entrée de configuration (voir A-36). ([doc développeurs · blog/2026-10-28-issue-registry-refresh.md, l. 15][a121])
- 2026-11-01 (2026.12) : `UNDEFINED` et `UndefinedType` sont dépréciés au profit de `Undefined`. ([doc développeurs · blog/2026-11-01-undefined-helper.md, l. 11][a124])
- 2026-11-04 (2026.12) : un flux de réparation reçoit son `issue_id` par le contexte. Le fixer soi-même est déprécié. ([doc développeurs · blog/2026-11-04-repairs-flow-deprecations.md, l. 11][a123])
- 2026-12-04 (2027.1) : `ISSUE_KEYS_TO_REDACT` masque les données des réparations dans les diagnostics (voir A-37). ([doc développeurs · blog/2026-12-04-diagnostics-issues-to-redact.md, l. 13][a118])
- 2026-12-18 : les anciennes constantes des plateformes d'entités (`ATTR_*`, `SERVICE_*`) sont dépréciées au profit d'énumérations, retrait en 2028.2. ([doc développeurs · blog/2026-12-18-platform-constants.md, l. 11][a125])
- 2026-12-22 : les consignes aux agents du cœur interdisent `# pragma: no cover` dans une intégration (voir A-42). ([cœur · AGENTS.md, l. 64][a129])

Cas où une page et une autre source ne disent pas la même chose :
- `options-flow.md` dit encore que l'erreur sur les écouteurs est « prévue » pour 2026.12, alors que cette version est sortie. Dans le doute, traiter la combinaison comme interdite (A-11).
- Les exemples de la doc utilisent `probatio`, alors que le gabarit `integration_blueprint` utilise encore `import voluptuous as vol`. Les deux fonctionnent depuis 2026.9.

## Non trouvé

- `config_panel_domain`, l'option qui rattache un panneau à la page de réglages d'une intégration, ne figure dans aucune page. Elle vient de Spook.
- Aucune page de doc sur `Store`. Seuls deux billets en parlent (2022 et 2025). Rien sur `minor_version`, la fonction de migration du `Store`, `private=True`, `async_delay_save` en détail, ni sur l'interdiction de modifier `.storage` à la main.
- La doc officielle ne dit pas qu'une commande WebSocket ne peut pas être désenregistrée. Cela vient des commentaires de Spook. Pour un chemin statique, elle le dit désormais (A-27).
- Les commandes d'abonnement sont désormais décrites : `connection.subscriptions` et envoi d'événements ([doc développeurs · core/internals/websocket-api.md, l. 616][a127]). Aucune règle n'en est tirée tant que la question ouverte 11 n'est pas tranchée.
- Rien sur la taille maximale d'un message WebSocket, ni sur l'inclusion des fichiers `.storage` d'une intégration personnalisée dans les sauvegardes.
- Pages non lues : `core/integrations/system-health.md` et `core/integrations/area-registry.md`.

## Points douteux

- L'ordre des décorateurs diffère d'un exemple à l'autre pour `@callback` et `@websocket_command`. Pour `require_admin`, la doc est claire : au-dessus des autres (A-23).
- Le billet 2021-01-29 contient une faute d'import (`from homeassisant.components.http import StaticPathConfig`). Le bon module est `homeassistant.components.http`.
- `ha-core/AGENTS.md` demande de régénérer `translations/en.json` à partir de `strings.json`. Cela vaut pour le cœur seulement. Une intégration personnalisée n'utilise pas `strings.json` (A-35).
- Spook importe `panel_custom` sans le déclarer dans `dependencies`, qui contient `frontend` et `http`. La doc ne dit pas si `panel_custom` doit y figurer ; hassfest accepte qu'on l'importe sans le déclarer.
- Le billet de 2026-09-28 invite à supprimer la clé locale `single_instance_allowed`. Zellige ne descend pas sous 2026.11 : la clé locale est inutile.

[a1]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/manifest.md?plain=1#L34
[a2]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/file-structure.md?plain=1#L9
[a3]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/manifest.md?plain=1#L220
[a4]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/manifest.md?plain=1#L69
[a5]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/manifest.md?plain=1#L75
[a6]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/manifest.json#L100
[a7]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/manifest.md?plain=1#L63
[a8]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/manifest.json#L101
[a9]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/manifest.md?plain=1#L139
[a10]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2024-02-26-single-instance-only-manifest-option.md?plain=1#L17
[a11]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/manifest.md?plain=1#L178
[a12]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/extending/websocket-api.md?plain=1#L52
[a13]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/manifest.md?plain=1#L151
[a14]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/manifest.md?plain=1#L46
[a15]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/file-structure.md?plain=1#L57
[a16]: https://github.com/home-assistant/core/blob/454105a479c32624746b2b963a4a0a572799637b/AGENTS.md?plain=1#L73
[a17]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/quality-scale/config-flow.md?plain=1#L13
[a18]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/config-entries.md?plain=1#L144
[a19]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/internals/thread-safety.md?plain=1#L70
[a20]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/options-flow.md?plain=1#L68
[a21]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-05-07-config-entry-listener-together-with-reloading-methods.md?plain=1#L11
[a22]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-05-26-advanced-mode-config-flow-deprecation.md?plain=1#L18
[a23]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/quality-scale/runtime-data.md?plain=1#L11
[a24]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/quality-scale/strict-typing.md?plain=1#L34
[a25]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2024-05-01-improved-hass-data-typing.md?plain=1#L19
[a26]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/quality-scale/config-entry-unloading.md?plain=1#L46
[a27]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/__init__.py#L380
[a28]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/config-entries.md?plain=1#L131
[a29]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/sidebar_shortcuts.py#L608
[a30]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/setup-failures.md?plain=1#L77
[a31]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/quality-scale/test-before-setup.md?plain=1#L15
[a32]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/config-entries.md?plain=1#L171
[a33]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/config-entries.md?plain=1#L203
[a34]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2022-07-08-generic-store.md?plain=1#L11
[a35]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/sidebar_shortcuts.py#L52
[a36]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2025-11-25-storage-helper-opt-in-serialize-in-executor.md?plain=1#L19
[a37]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/sidebar_shortcuts.py#L580
[a38]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-09-30-probatio-validation-engine.md?plain=1#L33
[a39]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/extending/websocket-api.md?plain=1#L54
[a40]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/base/websocket.py#L15
[a41]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/base/websocket.py#L6
[a42]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/internals/websocket-api.md?plain=1#L610
[a43]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/base/websocket.py#L63
[a44]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/extending/websocket-api.md?plain=1#L40
[a45]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/base/websocket.py#L55
[a46]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/internals/permissions.md?plain=1#L56
[a47]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/internals/permissions.md?plain=1#L84
[a48]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2021-01-29-custom-integration-changes.md?plain=1#L45
[a49]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2024-06-18-async_register_static_paths.md?plain=1#L19
[a50]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/static_files.py#L34
[a51]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/static_files.py#L43
[a52]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/panel.py#L100
[a53]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/panel.py#L221
[a54]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/frontend/panel.py#L49
[a55]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/custom-ui/panel.md?plain=1#L103
[a56]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-07-31-frontend-component-updates-2026.8.md?plain=1#L149
[a57]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/internals/blocking-operations.md?plain=1#L14
[a58]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/internals/blocking-operations.md?plain=1#L37
[a59]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/internals/asyncio.md?plain=1#L17
[a60]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/internals/thread-safety.md?plain=1#L51
[a61]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/internals/blocking-operations.md?plain=1#L92
[a62]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2025-08-01-suggested-area-removed-from-deviceentry.md?plain=1#L16
[a63]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-09-15-device-entry-config-entries-deprecation.md?plain=1#L15
[a64]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/device-registry.md?plain=1#L133
[a65]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/translations.md?plain=1#L337
[a66]: https://github.com/home-assistant/core/blob/454105a479c32624746b2b963a4a0a572799637b/AGENTS.md?plain=1#L70
[a67]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/quality-scale/repair-issues.md?plain=1#L13
[a68]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/config-entries.md?plain=1#L207
[a69]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/diagnostics.md?plain=1#L58
[a70]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/quality-scale/action-setup.md?plain=1#L11
[a71]: https://github.com/home-assistant/core/blob/454105a479c32624746b2b963a4a0a572799637b/AGENTS.md?plain=1#L72
[a72]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-09-30-probatio-validation-engine.md?plain=1#L15
[a73]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-09-30-probatio-validation-engine.md?plain=1#L37
[a74]: https://github.com/home-assistant/core/blob/454105a479c32624746b2b963a4a0a572799637b/AGENTS.md?plain=1#L36
[a75]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/development/style.md?plain=1#L64
[a76]: https://github.com/home-assistant/core/blob/454105a479c32624746b2b963a4a0a572799637b/AGENTS.md?plain=1#L68
[a77]: https://github.com/home-assistant/core/blob/454105a479c32624746b2b963a4a0a572799637b/AGENTS.md?plain=1#L71
[a78]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/development/tests.md?plain=1#L39
[a79]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/quality-scale/config-flow-test-coverage.md?plain=1#L11
[a80]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/development/tests.md?plain=1#L48
[a81]: https://github.com/home-assistant/core/blob/454105a479c32624746b2b963a4a0a572799637b/AGENTS.md?plain=1#L44
[a82]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2020-04-16-hassfest.md?plain=1#L11
[a83]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/quality-scale/tiers.md?plain=1#L92
[a84]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/marketplace/guides/integrations.md?plain=1#L225
[a85]: https://github.com/home-assistant/core/blob/454105a479c32624746b2b963a4a0a572799637b/AGENTS.md?plain=1#L78
[a86]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2025-02-19-new-config-entry-states.md?plain=1#L35
[a87]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2025-03-01-config-flow-unique-id.md?plain=1#L13
[a88]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2025-07-31-result-removed-from-flowresult.md?plain=1#L11
[a89]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2025-08-01-suggested-area-removed-from-deviceentry.md?plain=1#L11
[a90]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2025-09-22-deprecate-hass-argument-service-helpers.md?plain=1#L23
[a91]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2025-10-24-service-web-api-changes.md?plain=1#L15
[a92]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2025-11-25-storage-helper-opt-in-serialize-in-executor.md?plain=1#L11
[a93]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-01-13-replace-pre-commit-with-prek.md?plain=1#L11
[a94]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-02-24-brands-proxy-api.md?plain=1#L33
[a95]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-04-21-registering-custom-dashboard-strategies.md?plain=1#L11
[a96]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-05-07-config-entry-listener-together-with-reloading-methods.md?plain=1#L20
[a97]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-05-26-advanced-mode-config-flow-deprecation.md?plain=1#L22
[a98]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-07-20-ai-policy.md?plain=1#L18
[a99]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-07-21-device-registry-single-config-entry.md?plain=1#L13
[a100]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-07-31-frontend-component-updates-2026.8.md?plain=1#L151
[a101]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-08-19-device-registry-websocket-api-changes.md?plain=1#L18
[a102]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-09-17-Use-config-entry-exc-in-migration.md?plain=1#L17
[a103]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-09-28-central-config-flow-abort-reasons.md?plain=1#L11
[a104]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-09-30-probatio-validation-engine.md?plain=1#L91
[a105]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/manifest.md?plain=1#L50
[a106]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/marketplace/guides/integrations.md?plain=1#L103
[a107]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/config-entries.md?plain=1#L70
[a108]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/config-entries.md?plain=1#L211
[a109]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-10-23-config-entry-methods-return-none.md?plain=1#L11
[a110]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-10-23-flow-results-require-step-id.md?plain=1#L42
[a111]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/internals/websocket-api.md?plain=1#L573
[a112]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/yaml.md?plain=1#L21
[a113]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/marketplace/guides/integrations.md?plain=1#L133
[a114]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/custom-ui/panel.md?plain=1#L77
[a115]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/custom-ui/panel.md?plain=1#L75
[a116]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/repairs.md?plain=1#L100
[a117]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/diagnostics.md?plain=1#L64
[a118]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-12-04-diagnostics-issues-to-redact.md?plain=1#L13
[a119]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/marketplace/guides/testing.md?plain=1#L20
[a120]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/marketplace/guides/testing.md?plain=1#L31
[a121]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-10-28-issue-registry-refresh.md?plain=1#L15
[a122]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-10-20-integration-categories.md?plain=1#L36
[a123]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-11-04-repairs-flow-deprecations.md?plain=1#L11
[a124]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-11-01-undefined-helper.md?plain=1#L11
[a125]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-12-18-platform-constants.md?plain=1#L11
[a126]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/options-flow.md?plain=1#L88
[a127]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/internals/websocket-api.md?plain=1#L616
[a128]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-10-13-device-info-class.md?plain=1#L23
[a129]: https://github.com/home-assistant/core/blob/454105a479c32624746b2b963a4a0a572799637b/AGENTS.md?plain=1#L64
