# Recherche du socle

Les règles citées (`A-…`, `B-…`, `C-…`) sont dans [docs/home-assistant/](../../docs/home-assistant/). Les pages citées en plus ont été lues le 2026-12-21, au commit donné dans leur lien. « Essayé » veut dire : exécuté le 2026-12-21 sur un prototype jetable, hors du dépôt.

## R1. La documentation des développeurs a déménagé

**Constat.** `script/watch_home_assistant.py` répond que rien n'a changé. C'est trompeur pour la documentation des développeurs : le dépôt qu'il suit, `home-assistant/developers.home-assistant`, n'a plus bougé depuis le 2026-10-16. Elle vit désormais sur [contributors.home-assistant.io](https://contributors.home-assistant.io), dans [un autre dépôt][contrib].

**Décision.** Ce plan s'appuie sur les nouvelles pages là où elles comptent, avec leur lien. La mise à jour des règles et du script se fait dans une pull request à part, avant l'implémentation.

**Ce que les nouvelles pages changent pour le socle.**

- `panel_custom.async_register_panel` et `frontend.async_remove_panel` sont désormais [documentés][panel]. `AGENTS.md` les range encore dans « Non documenté ».
- `hass.loadBackendTranslation` l'est [aussi][hass]. `hass.themes.darkMode` et `window.parent.customPanel` ne le sont toujours pas.
- Un panneau occupe toute la page et doit [offrir lui-même][panel] un moyen d'ouvrir la barre latérale sur un écran étroit.
- Le chemin statique s'enregistre dans [`async_setup`][mkt-int], pas à chaque mise en place de l'entrée.
- `pytest-homeassistant` est le harnais [officiel][mkt-test].

**Alternative écartée.** Corriger les règles ici : le changement est large et n'a rien à voir avec le plan.

## R2. Enregistrer et retirer le panneau

**Décision.** `panel_custom.async_register_panel` à la mise en place, `frontend.async_remove_panel` au déchargement, dans `panel.py` seulement. `require_admin` et `embed_iframe` à `true`.

**Raisons.** C'est la voie documentée (A-29, B-06), et le mainteneur a décidé l'onglet réservé et l'iframe. Le retrait doit précéder tout nouvel enregistrement : Home Assistant refuse une adresse déjà prise.

**Essayé.** Ajout par le flux, panneau présent avec ses options, second ajout refusé, dix rechargements, trois cycles de suppression et de rajout : tout passe.

**Alternative écartée.** Déclarer aussi l'adresse de l'affichage mural : le mainteneur l'a laissée à sa spécification.

## R3. Servir l'interface et vider le cache

**Décision.** Un chemin statique sous `/api/zellige/static`, avec cache, et l'empreinte du fichier dans l'adresse (A-26 à A-28, B-08). En version `0.0.0`, l'intégration surveille l'empreinte et recharge son entrée quand elle change.

**Raisons.** Home Assistant sert ces fichiers avec `max-age=2678400`, soit 31 jours. L'empreinte règle les mises à jour, qui demandent un redémarrage. Elle ne règle pas une reconstruction en cours de développement, puisqu'elle se calcule à la mise en place.

**Essayé.** Après une réécriture du fichier, l'adresse du panneau change et le nouveau contenu est servi. Pendant que le fichier est absent, le panneau reste en place.

**Alternatives écartées.** Servir sans cache en développement : sans consigne, un navigateur peut garder un fichier un temps qui dépend de son âge. Mettre la version dans l'adresse : elle ne change pas entre deux constructions.

## R4. Interface absente

**Décision.** `ConfigEntryError` avec un message traduit, avant d'enregistrer le panneau (A-15, FR-005).

**Raisons.** La cause est durable : réessayer n'y change rien. Au démarrage, Home Assistant [regarde][core-http] si le chemin est un dossier ; un dossier créé plus tard ne serait donc pas servi correctement. D'où la consigne de redémarrer.

**Essayé.** L'entrée passe en échec avec la bonne clé de traduction, et la barre latérale ne reçoit rien.

**Alternative écartée.** `ConfigEntryNotReady` : Home Assistant réessaierait sans fin.

## R5. Construire pour Chrome 67

**Décision.** Vite, cible `chrome67`, un seul fichier, `globalThis` remplacé par `window`. ESLint relit le fichier construit en ES2019 et refuse `globalThis`.

**Raisons.** Le plancher est décidé (« Navigateurs visés »). À la cible ES2020 de Spook, le fichier ne se lit pas sur ce navigateur (B-34). Lit utilise `globalThis`, que Chrome n'a qu'à partir de la version 71.

**Essayé.**

| Cible | Poids | Compressé (gzip) | Se lit en ES2019 |
| --- | --- | --- | --- |
| `es2020` | 16,7 ko | 6,3 ko | non |
| `chrome67` | 18 ko | 6,6 ko | oui |

Après le remplacement, il ne reste aucun `globalThis`. Le fichier n'a pas été ouvert dans un vrai Chrome 67.

**Alternatives écartées.** Deux constructions, une ancienne et une récente : le gain serait de 0,3 ko. Des correctifs de compatibilité (polyfills) : rien dans le socle n'en demande.

## R6. Bibliothèque et organisation de l'interface

**Décision.** Lit, comme l'affichage mural (décidé). Un espace de travail npm, `frontend/`, avec les paquets `shared` et `panel`.

**Raisons.** L'essai sur un vrai panneau portera ainsi sur la bibliothèque retenue. L'espace de travail partagé est décidé (« Bibliothèque de l'interface »).

**Alternative écartée.** Un élément sans bibliothèque : plus léger de quelques kilo-octets, mais il n'éprouverait pas ce que le mur utilisera.

## R7. Textes

**Décision.** La section `config_panel` de `translations/`, chargée par `hass.loadBackendTranslation` (B-30). Repli : les textes anglais, inclus à la construction depuis le même `en.json`.

**Raisons.** Une seule source par texte (constitution, principe III). Le repli évite un identifiant brut à l'écran si le chargement échoue. La section `config_panel` est citée dans la [page des traductions][trad], et hassfest la valide.

**Alternative écartée.** Des textes écrits dans l'interface : deux endroits à tenir.

## R8. Outils Python et tests

**Décision.** `uv`, `pyproject.toml`, `prek`, `pytest-homeassistant` (décidés). `homeassistant` et le harnais ont la même version, 2026.12.3. `habluetooth` est contraint à 7.2.1.

**Raisons.** Le harnais [porte le même numéro][mkt-test] que Home Assistant et doit être épinglé exactement. L'autre harnais, communautaire, s'arrête à 2026.10.4, sous notre minimum, et les deux ne cohabitent pas.

**Essayé.** Sans la contrainte, `uv` prend `habluetooth` 10.0.1 et les tests ne démarrent pas. Avec elle, ils passent en moins d'une seconde.

**À retenir.** À chaque montée de Home Assistant, reprendre ses versions dans son fichier de contraintes.

## R9. Home Assistant de développement

**Décision.** `script/develop` lance le `homeassistant` déjà installé pour les tests, sur le `config/` de la copie principale du dépôt, avec un lien vers le `custom_components/` de la copie d'où il est lancé. La configuration charge l'interface, la page de configuration, le diagnostic et l'intégration [`demo`][demo] de Home Assistant. Il n'écoute que sur `127.0.0.1`.

**L'environnement de démo.** Le mainteneur préfère travailler sur de faux appareils plutôt que sur sa maison (2026-12-21). L'intégration `demo` est livrée avec Home Assistant : une ligne dans la configuration crée des lampes, volets, serrures, thermostats et une trentaine d'autres types d'entités. Le socle ne s'en sert pas, puisqu'il n'affiche aucune entité ; l'affichage mural en aura besoin dès son premier carreau. Aucune installation réelle n'est utilisée.

**Raisons.** La même version sert aux tests et au développement, et Docker n'est pas nécessaire. `config/` est déjà ignoré par git (FR-030).

**Un seul pour toutes les copies (demandé par le mainteneur le 2026-12-21).** Chaque copie de travail avait son `config/` : un nouveau compte à créer et environ 1 Go à réinstaller à chaque fois. Git donne la copie principale en premier dans `git worktree list` ; son `config/` sert à toutes, et seul le lien `custom_components` change. Une copie neuve du dépôt est sa propre copie principale, et un dossier sans git garde son `config/` : rien à régler. Le script refuse de démarrer tant que le port 8123 est pris, pour ne pas changer le lien sous une instance qui tourne.

Ce que cela implique : le compte, les réglages et, plus tard, les données de Zellige sont communs. Une copie qui change la forme de ces données ou la version de Home Assistant les migre pour toutes ; revenir à une copie plus ancienne peut demander de supprimer `config/`.

**Essayé.** Démarrage en 4 secondes, avec Zellige trouvé par Home Assistant, l'interface et la page de configuration ; le diagnostic n'était pas chargé. L'absence de `ffmpeg` produit une erreur de Home Assistant dans les journaux, sans rapport avec Zellige.

**Non essayé avant d'écrire le code.** Le démarrage avec `demo` : ses entités chargent d'autres intégrations (conversation, synthèse vocale), qui peuvent demander des paquets Python en plus. Le résultat est ci-dessous.

**Constaté en l'écrivant (2026-12-21).** Les seuls paquets du harnais de tests ne suffisent pas : pour décrire ses actions, Home Assistant importe tous ses composants de base, dont plusieurs demandent des paquets absents (`hassil`, `numpy`, etc.), même sans `demo`, et ses pages restent alors sur « Chargement des données ».

**Décision (acceptée le 2026-12-21).** `script/develop` laisse Home Assistant installer ces paquets lui-même (sans `--skip-pip`), dans un environnement à part, `config/venv`, pour que celui des tests garde les seuls paquets verrouillés. Ce ne sont pas des dépendances de Zellige. Le premier lancement a ajouté 16 paquets, environ 36 Mo. Sans le programme `ffmpeg` sur l'ordinateur, la démo écrit une erreur dans le journal au démarrage, sans conséquence pour Zellige.

Deux réglages sont écrits là où Home Assistant les garde, dans `config/.storage/`. L'adresse d'écoute : d'après son code, un bloc `http:` n'est lu qu'une fois, puis annulé au bout de cinq minutes faute de confirmation. Les étapes d'accueil à sauter : les statistiques, et les réglages de base, qui ajouteraient des intégrations appelant Internet.

**Alternative écartée.** L'image Docker de Home Assistant, comme Spook : plus proche d'une vraie installation, mais plus lourde, et sa version suivrait un autre rythme que celle des tests.

## R10. Contrôles

**Décision.** Les six contrôles de [contracts/checks.md](./contracts/checks.md), répartis entre `ci.yml` et `validate.yml`.

**Raisons.** Décidé par le mainteneur. Les scripts de `script/` sont l'unique définition, ce qui donne le même verdict partout.

**Vérifié dans le code de HACS.** Le contrôle des images de marque demande `brand/icon.png` dans le dossier de l'intégration. Des mots-clés absents font échouer la validation ; une clé `categories` absente ne donne qu'un avertissement. `zip_release` sans version publiée n'empêche pas la validation : elle demande seulement que `filename` soit rempli.

**Non essayé.** hassfest n'a pas tourné sur le prototype, faute de Docker démarré. L'action HACS non plus.

**Alternative écartée.** Un seul workflow : la validation quotidienne relancerait aussi les tests, sans utilité.

## R11. Manifeste

**Décision.**

| Clé | Valeur | Règle |
| --- | --- | --- |
| `domain` | `zellige` | A-01 |
| `name` | `Zellige Dashboard` | C-05 |
| `codeowners` | le compte GitHub du dépôt | A-07 |
| `config_flow` | `true` | A-05 |
| `dependencies` | `frontend`, `http`, `panel_custom` | A-06 |
| `documentation`, `issue_tracker` | les pages du dépôt | A-07 |
| `integration_type` | `service` | A-03 |
| `iot_class` | `calculated` | A-04 |
| `single_config_entry` | `true` | A-05 |
| `version` | `0.0.0` | C-06 |

Ni `requirements` (A-06), ni `categories`, ni `connectivity`.

**Raisons.** Décidé par le mainteneur pour la catégorie et la version. `service` et `calculated` décrivent le mieux une intégration sans appareil, qui n'interroge rien.

## R12. Images de marque provisoires

**Décision.** Un carreau simple aux couleurs de Citron, en huit PNG versionnés. `tests/test_repository.py` vérifie les noms et les tailles en lisant l'en-tête des fichiers, sans bibliothèque d'images.

**Raisons.** HACS exige l'icône ; FR-019 demande les huit. L'image définitive se dessine avec le mainteneur avant la première version publiée.

[contrib]: https://github.com/home-assistant/contributors.home-assistant.io/tree/353bcaf2663b037d4702c8daf67c04608ef8836b
[panel]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/custom-ui/panel.md
[hass]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/reference/hass-object.md
[mkt-int]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/marketplace/guides/integrations.md
[mkt-test]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/marketplace/guides/testing.md
[trad]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/translations.md
[demo]: https://github.com/home-assistant/core/blob/88cf139e2cae5a6b00e7c4ee747b0cf28178b572/homeassistant/components/demo/__init__.py#L69
[core-http]: https://github.com/home-assistant/core/blob/a0653e78e7147200c3325c3c3f62ad56bf0293d4/homeassistant/components/http/server.py#L480
