# D'où viennent les règles

Les règles de ce dossier ne sont pas écrites de mémoire. Elles viennent de cinq sources, lues à un commit précis. Chaque règle renvoie par un lien à la ligne qui la fonde, à ce commit : le lien reste juste même quand la source change.

## Les sources

| Source | Dépôt | Lu au commit | Ce qui a été lu |
| --- | --- | --- | --- |
| Documentation des développeurs Home Assistant | `home-assistant/developers.home-assistant` | `50b5188`, du 2026-10-16 | `docs/` (316 pages) et `blog/` (304 billets, lus de 2025-01 à 2026-10) |
| Consignes aux agents du cœur de Home Assistant | `home-assistant/core` | `3d989fe`, du 2026-12-13 | `AGENTS.md` |
| Documentation de HACS | `hacs/documentation` | `4f06a5b`, du 2026-10-17 | `source/docs/publish/` |
| Spook | `frenck/spook` | `78bfe5b`, du 2026-12-21 | `AGENTS.md`, README, manifeste, workflows, code du panneau et des fichiers statiques, `frontend/` |
| Gabarit communautaire d'intégration | `ludeeus/integration_blueprint` | `cd399da`, du 2026-07-19 | tout le dépôt |

La version exacte de cette table, lisible par un programme, est dans [sources.json](sources.json) : commits complets, chemins surveillés et fichiers cités par au moins une règle.

Les deux premières sources sont officielles, la troisième est celle de HACS. Spook et le gabarit sont des exemples : Spook est une intégration personnalisée publique, avec son propre panneau, retenue comme modèle pour ce projet. Elle sert là où la documentation officielle ne dit rien. Une règle tirée de Spook seul le dit toujours.

## Comment les règles ont été tirées

1. Trois lectures séparées, une par page : [backend](backend.md), [frontend](frontend.md), [dépôt et distribution](depot.md).
2. Chaque règle a été écrite avec la phrase exacte de la source qui la fonde.
3. Un programme a cherché chacune des 312 phrases dans le fichier cité, au commit noté : toutes y sont, mot pour mot.
4. Les phrases ont ensuite été remplacées par un lien vers leur ligne. Les pages ne recopient donc pas le texte des sources, qui est publié sous d'autres licences que ce dépôt.

Ce contrôle prouve qu'une source dit bien la phrase sur laquelle une règle s'appuie. Il ne prouve pas que la règle en est la bonne lecture : en cas de doute, ouvrir le lien et lire le passage.

## Ce que les sources ne disent pas

Chaque page finit par une section « Non trouvé ». Les trous les plus importants :

- aucune page officielle n'explique comment une intégration enregistre son propre panneau : tout vient de Spook ;
- aucune option officielle ne masque la barre latérale ou l'en-tête de Home Assistant autour d'un panneau, et il n'existe pas de mode kiosque côté navigateur ;
- rien d'officiel sur l'appui long, le glisser ou les jauges tactiles ;
- les nouveaux guides de publication de la Marketplace (Home Assistant 2026.11) n'étaient pas dans les sources lues.

## Échéances connues

Dépréciations relevées dans les billets, avec la version où l'ancien comportement disparaît.

| Version | Ce qui disparaît | Règle |
| --- | --- | --- |
| 2026.12 | combiner un écouteur d'entrée de configuration et une méthode de rechargement devient une erreur | A-11 |
| 2027.6 | `show_advanced_options` dans les flux | A-11 |
| 2027.8 | anciens champs de `config/device_registry/list` | B-36 |
| 2027.9 | commande WebSocket `remove_config_entry` du registre des appareils | B-36 |
| 2027.10 | `DeviceEntry.config_entries` et `primary_config_entry`, pour les intégrations personnalisées | A-34 |

## Tenir les règles à jour

Les sources bougent tous les mois. La veille se fait en deux temps :

1. `python3 script/watch_home_assistant.py` compare chaque source à son commit noté et liste les fichiers cités qui ont changé, puis les nouveaux billets du blog des développeurs.
2. La compétence `veille-home-assistant` (dans `.claude/skills/`) dit quoi faire de cette liste : relire, corriger les règles, déplacer les liens, puis avancer les commits de `sources.json`.

À faire avant chaque nouvelle spécification, avant chaque release, et au moins une fois par mois.
