# Data Model

Rien de nouveau n'est enregistré : ni migration, ni nouvelle clé de stockage.

## Catalog (reçu du serveur)

Forme exacte : [contracts/catalog.md](./contracts/catalog.md).

- `Catalog.floors` : étages, dans l'ordre de Home Assistant.
- `Catalog.labels` : étiquettes, avec leur couleur ou `null`.
- `Catalog.integrations` : intégrations présentes dans les entités envoyées.
- `Area.floor_id` : étage ou `null`.
- `Entity.platform`, `Entity.device_class` : texte ou `null`.
- `Entity.labels` : identifiants d'étiquettes, de l'entité et de son appareil, sans doublon.

## Filters (en mémoire)

| Champ | Contenu |
| --- | --- |
| `query` | texte tapé |
| `type` | domaine choisi dans la ligne, ou aucun |
| `rooms` | pièces cochées ; `""` pour « Aucune pièce » |
| `places` | `free`, `here`, `elsewhere`, `new` |
| `domains`, `classes`, `devices`, `integrations`, `labels` | identifiants cochés |
| `states` | `available`, `unavailable`, `hidden` |

Règles : et entre les champs, ou dans un champ (FR-008) ; `hidden` est exclu tant que `states` ne le contient pas (FR-009). Une entité a un seul état : masquée, elle est `hidden`, ni disponible ni indisponible. Une valeur cochée qui n'existe plus est ignorée. Départ : `rooms` = les pièces de l'écran qui existent encore. Vit tant que l'écran reste ouvert (FR-014).

## DashboardRef (lu dans Home Assistant)

| Champ | Contenu |
| --- | --- |
| `id`, `url_path`, `title` | du tableau |
| `screens` | identifiants d'écrans qu'il montre (carte ou stratégie Zellige) |
| `only` | vrai quand il ne contient rien d'autre : une stratégie Zellige, ou une seule vue avec la seule carte |
| `mode` | `storage` ou `yaml` : seul le premier est supprimable |

Seuls les tableaux en mode `storage` sont supprimables.

## History (en mémoire)

Une liste de routes, la dernière étant la vue montrée. Aller vers l'avant-dernière retire la dernière. La liste vide la pile, et un écran qu'on ne peut plus ouvrir y ramène. Les suggestions (une face de leur écran) et « Nouvel écran » ne restent pas sous une autre vue. Un écran supprimé ailleurs, resté dans la pile, est sauté au retour.
