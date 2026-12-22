# Les données de l'affichage mural

## Le document des écrans

Un seul document, dans le `Store` `zellige.layout`, version 1.1 ([research.md](./research.md), R2). Les noms sont en anglais ; la forme est définitive à la première publication et ne change ensuite que par une migration versionnée.

```json
{
  "screens": [
    {
      "id": "living_room",
      "name": "Salon",
      "area_id": "living_room",
      "mode": "auto",
      "sleep_after": 60,
      "header": {
        "temperature": "sensor.living_room_temperature",
        "humidity": "sensor.living_room_humidity",
        "third": null
      },
      "pages": [
        {
          "tiles": [
            { "col": 0, "row": 0, "size": "large", "kind": "entity", "entity_id": "light.ceiling" },
            { "col": 2, "row": 0, "size": "medium", "kind": "entity", "entity_id": "switch.fan", "name": "Ventilo" },
            { "col": 3, "row": 2, "size": "small", "kind": "lights_off" }
          ]
        }
      ]
    }
  ],
  "home": {
    "weather": "weather.home",
    "tiles": [{ "col": 0, "row": 0, "size": "medium", "kind": "screen", "screen_id": "living_room" }]
  },
  "settings": { "color": "#FFE14D", "icons": "zellige" }
}
```

### Écran

| Champ | Type | Règle |
| --- | --- | --- |
| `id` | texte | unique, 1 à 64 caractères `a-z`, `0-9`, `_` ; ne change jamais, c'est ce qu'un panneau retient |
| `name` | texte | 1 à 100 caractères |
| `area_id` | texte ou `null` | la pièce de l'écran : ouvertures, lumières à éteindre, alerte |
| `mode` | `light`, `dark`, `auto` | `auto` si absent |
| `sleep_after` | entier de 10 à 86 400, ou `null` | secondes avant la veille (un jour au plus : un navigateur lance aussitôt un minuteur plus long) ; 60 si absent, `null` pour jamais |
| `header` | objet | `temperature`, `humidity`, `third` : des entités `sensor`, ou `null` |
| `pages` | liste, 1 à 5 | chacune avec ses `tiles` |

### Carreau

| Champ | Type | Règle |
| --- | --- | --- |
| `col` | 0 à 3 | colonne du coin haut gauche |
| `row` | 0 à 2 | rangée du coin haut gauche |
| `size` | `small`, `medium`, `large` | 1 × 1, 2 × 1, 2 × 2 |
| `kind` | `entity`, `screen`, `lights_off` | une entité, une pièce (l'écran d'une autre), « Tout éteindre » |
| `entity_id` | texte | pour `entity` seulement ; son domaine est dans `domains.json` |
| `screen_id` | texte | pour `screen` seulement ; un écran qui existe |
| `name`, `icon` | texte, facultatifs | remplacent le nom et l'icône que Home Assistant donne |

Règles d'un carreau et d'une page :

- il tient dans la grille : `col + largeur ≤ 4`, `row + hauteur ≤ 3` ;
- deux carreaux ne se recouvrent pas ;
- la taille est une de celles du domaine ;
- `lights_off` n'existe qu'en `small` (FR-015) ; `screen` en `small` ou `medium`.

### Page « Maison »

`home.tiles` est une page unique, avec les mêmes règles. `home.weather` est la météo de son en-tête, ou `null` pour la première de l'installation.

### Réglages communs

| Champ | Type | Règle |
| --- | --- | --- |
| `color` | `#RRGGBB` | `#FFE14D` si absent |
| `icons` | `zellige`, `home_assistant` | `zellige` si absent |

## La table des domaines

`custom_components/zellige/domains.json` : `{ "<domaine>": { "template": "<gabarit>", "sizes": [...] } }`. Les 14 gabarits : `light`, `switch`, `cover`, `climate`, `media`, `action`, `lock`, `selector`, `value`, `time`, `robot`, `image`, `alarm`, `list`.

## Les pièces (envoyées au mur, jamais stockées)

```json
{
  "areas": [{ "id": "living_room", "name": "Salon" }],
  "lights": [{ "entity_id": "light.ceiling", "area_id": "living_room" }],
  "openings": [{ "entity_id": "binary_sensor.window", "area_id": "living_room" }],
  "safety": [{ "entity_id": "binary_sensor.smoke", "area_id": null, "kind": "smoke" }],
  "alarms": [{ "entity_id": "alarm_control_panel.home", "area_id": null }],
  "persons": ["person.alix"],
  "weather": ["weather.home"]
}
```

`kind` vaut `smoke`, `gas`, `carbon_monoxide` ou `moisture`.

## Ce que le panneau garde sur place

`localStorage`, clé `zellige.wall.screen` : l'`id` de l'écran choisi. Rien n'est écrit dans Home Assistant (FR-026).

## Une commande en cours (dans le navigateur, jamais stockée)

| Étape | Ce que montre le carreau |
| --- | --- |
| envoyée | l'état demandé, « Envoi… » |
| confirmée par un nouvel état conforme | l'état réel |
| sans confirmation après 5 s | l'état précédent, « Sans réponse » pendant 3 s |
| refusée par Home Assistant | l'état précédent, « Échec » pendant 3 s |

Une nouvelle commande sur la même entité remplace l'attente en cours.
