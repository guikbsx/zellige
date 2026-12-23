# D'où viennent les règles

Les règles de ce dossier ne sont pas écrites de mémoire. Elles viennent de huit sources, lues à un commit précis. Chaque règle renvoie par un lien à la ligne qui la fonde, à ce commit : le lien reste juste même quand la source change. Un lien peut garder un commit plus ancien quand son fichier n'a pas changé depuis : la ligne est la même.

## Les sources

| Source | Dépôt | Lu au commit | Ce qui a été lu |
| --- | --- | --- | --- |
| Documentation des développeurs Home Assistant | `home-assistant/contributors.home-assistant.io` | `734df15`, du 2026-12-22 | dans `src/content/`, les pages de `docs/` citées par une règle, les guides de la Marketplace, et les billets de `blog/` (lus de 2025-01 à 2026-12) |
| Consignes aux agents du cœur de Home Assistant | `home-assistant/core` | `454105a`, du 2026-12-22 | `AGENTS.md` |
| Interface de Home Assistant | `home-assistant/frontend` | `350fd03`, du 2026-12-22 | `.browserslistrc`, la liste des navigateurs pris en charge |
| Documentation de HACS | `hacs/documentation` | `4f06a5b`, du 2026-10-17 | `source/docs/publish/` |
| Spook | `frenck/spook` | `adede62`, du 2026-12-22 | `AGENTS.md`, README, manifeste, workflows, code du panneau et des fichiers statiques, `frontend/` |
| Gabarit communautaire d'intégration | `ludeeus/integration_blueprint` | `cd399da`, du 2026-07-19 | tout le dépôt |
| Documentation des utilisateurs de Home Assistant | `home-assistant/home-assistant.io` | `52f2a2c`, du 2026-12-22 | la page sur la barre latérale |
| Documentation de l'application compagnon | `home-assistant/companion.home-assistant` | `5ef79e1`, du 2026-12-16 | la page des gestes |

La version exacte de cette table, lisible par un programme, est dans [sources.json](sources.json) : commits complets, chemins surveillés et fichiers cités par au moins une règle.

Les trois premières sources et les deux dernières sont officielles, la quatrième est celle de HACS. Spook et le gabarit sont des exemples : Spook est une intégration personnalisée publique, avec son propre panneau, retenue comme modèle pour ce projet. Elle sert là où la documentation officielle ne dit rien. Une règle tirée de Spook seul le dit toujours.

## Le déménagement de la documentation

Jusqu'au 2026-10-16, la documentation des développeurs vivait dans `home-assistant/developers.home-assistant`. Ce dépôt est archivé. Elle est passée sur [contributors.home-assistant.io](https://contributors.home-assistant.io), dans un nouveau dépôt, avec des pages réécrites. Les billets du blog ont suivi sans changer de nom.

Le 2026-12-21, chaque lien vers l'ancien dépôt a été remplacé par un lien vers la nouvelle page. Pour les pages réécrites, le passage a été relu avec la règle qu'il fonde, et les règles qui ne tenaient plus ont été corrigées. Pour les billets, dont le texte n'a presque pas bougé, un programme a retrouvé la ligne. La liste est dans « Changements récents » de chaque page. Le script de veille prévient désormais quand une source est archivée ou change d'adresse.

## Comment les règles ont été tirées

1. Trois lectures séparées, une par page : [backend](backend.md), [frontend](frontend.md), [dépôt et distribution](depot.md).
2. Chaque règle a été écrite avec la phrase exacte de la source qui la fonde.
3. Un programme a cherché chacune des 312 phrases dans le fichier cité, au commit noté : toutes y étaient, mot pour mot. Les passages relus depuis le déménagement n'ont pas suivi cette étape : un programme a seulement vérifié que la ligne existe.
4. Les phrases ont ensuite été remplacées par un lien vers leur ligne. Les pages ne recopient donc pas le texte des sources, qui est publié sous d'autres licences que ce dépôt.

Ce contrôle prouve qu'une source dit bien la phrase sur laquelle une règle s'appuie. Il ne prouve pas que la règle en est la bonne lecture : en cas de doute, ouvrir le lien et lire le passage.

## Ce que les sources ne disent pas

Chaque page finit par une section « Non trouvé ». Les trous les plus importants :

- aucune option officielle ne masque la barre latérale ou l'en-tête de Home Assistant autour d'un panneau, et il n'existe pas de mode kiosque côté navigateur ;
- rien d'officiel sur l'appui long, le glisser ou les jauges tactiles ;
- rien sur `hass.themes.darkMode`, ni sur la façon de naviguer dans Home Assistant depuis un iframe : cela vient de Spook ;
- aucune page sur `Store`, le stockage des écrans : seuls deux billets en parlent.

## Échéances connues

Dépréciations relevées dans les billets, avec la version où l'ancien comportement disparaît.

| Version | Ce qui disparaît | Règle |
| --- | --- | --- |
| 2026.12 | combiner un écouteur d'entrée de configuration et une méthode de rechargement devient une erreur | A-11 |
| 2027.5 | flux qui ne passent pas `step_id` | A-47 |
| 2027.6 | `show_advanced_options` dans les flux | A-11 |
| 2027.8 | anciens champs de `config/device_registry/list` | B-36 |
| 2027.9 | commande WebSocket `remove_config_entry` du registre des appareils | B-36 |
| 2027.10 | `DeviceEntry.config_entries` et `primary_config_entry`, pour les intégrations personnalisées | A-34 |
| 2028.2 | anciennes constantes des plateformes d'entités (`ATTR_*`, `SERVICE_*`) | aucune |

## Tenir les règles à jour

Les sources bougent tous les mois. La veille se fait en deux temps :

1. `python3 script/watch_home_assistant.py` compare chaque source à son commit noté et liste les fichiers cités qui ont changé, puis les nouveaux billets du blog des développeurs. Il prévient aussi quand un dépôt est archivé ou a changé d'adresse.
2. La compétence `veille-home-assistant` (dans `.claude/skills/`) dit quoi faire de cette liste : relire, corriger les règles, déplacer les liens, puis avancer les commits de `sources.json`.

À faire avant chaque nouvelle spécification, avant chaque release, et au moins une fois par mois.
