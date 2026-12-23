# Data model

Ce qui change par rapport à [004](../004-screen-formats/plan.md#le-document). Les autres champs restent.

## `zellige.layout` 1.4

### Écran

| Champ | Type | Sans valeur | Règle |
| --- | --- | --- | --- |
| `area_ids` | liste de pièces, 20 au plus | `[]` | Sans doublon. Remplace `area_id`. |
| `actions` | liste d'`Action` ou `null` | `null` | `null` : la rangée par défaut. `[]` : aucune rangée. 8 au plus. |
| `pages[].tiles[].size` | `small`, `medium`, `tall`, `large` | | `tall` là où le domaine le permet (`domains.json`). |
| `pages[].tiles[].kind` | `entity`, `screen` | | `lights_off` converti en action. |

`home` (la page propre) disparaît : la migration en fait un écran. L'identifiant `_home` est réservé à l'écran « Maison ».

### Action

```text
{ "kind": "lights" | "covers_open" | "covers_close" | "media_pause", "name"?, "icon"? }
{ "kind": "entity", "entity_id": scene | script | automation | button | input_button, "name"?, "icon"? }
```

- Une action illisible est laissée de côté et gardée au fichier, comme une case (comptée dans `unreadable`).
- À l'écriture : jamais deux fois la même (`kind` et `entity_id`) ; jamais un bouton de classe `restart` ou `update`.

### « Maison » (`home`)

| Champ | Type | Sans valeur |
| --- | --- | --- |
| `rev` | entier | 1 |
| `weather` | entité `weather` ou `null` | `null` : la première |
| `actions` | liste d'`Action` ou `null` | `null` : « Tout éteindre » |
| `hidden_areas` | liste de pièces, 200 au plus | `[]` |
| `tiles` | toujours `[]` | gardé pour la 0.3.0 ; `formats` disparaît |

### Ce qui s'écrit dans le fichier

Comme avant, ce que la 0.3.0 ignore ne s'écrit que quand il sert : `area_id` (et pas `area_ids`) pour aucune ou une pièce ; `actions` `null`, `hidden_areas` vide, format carré et couleur `null` ne s'écrivent pas.

### Migration 1.3 vers 1.4

1. Une copie du fichier lu est écrite dans `zellige.layout_before_0_4`, si elle n'existe pas déjà.
2. Chaque page « Maison » retouchée (une case autre que « Tout éteindre », ou un « Tout éteindre » renommé ou à icône choisie) devient un écran sans pièce :
   - la carrée : « Ma maison » ; celle d'un format : « Ma maison (portrait) », « (paysage) », « (adaptatif) », au format de la page ;
   - la page propre d'un écran : « Ma maison (Salon) », au format, à la couleur, au mode et à la veille de cet écran.
   Les noms suivent la langue de Home Assistant (français ou anglais), avec un numéro s'ils sont pris.
3. `home.tiles` est vidé, `home.formats` et `screens[].home` disparaissent. Rien que la 0.3.0 ignore n'est écrit par la migration.

La conversion est sans effet la deuxième fois. `area_id` et les cases « Tout éteindre » sont convertis à chaque lecture et écriture : la case quitte sa page (sa place reste libre), son nom et son icône passent à l'action `lights`, mise en tête si la rangée est réglée.

## `zellige.editor` 1.2

Chaque panneau gagne deux marques facultatives, absentes si fausses.

| Champ | Sens |
| --- | --- |
| `deleted` | Le panneau a été supprimé. Il n'est plus listé, son signal est ignoré, jusqu'à `panels/restore`. |
| `dissociated` | Renvoyé à la liste des écrans. Son signal avec un écran est ignoré jusqu'à ce qu'il en envoie un sans (`screen_id: null`). |

Un panneau supprimé garde son numéro et son nom ; il est oublié après 90 jours sans signal, comme les autres. Il ne compte pas dans la limite de 50.

### États d'un panneau

```text
linked ──dissociate──> dissociated ──ping(screen_id null)──> linked
linked, dissociated ──delete/forget──> deleted ──restore──> linked (sans écran)
```

## L'écran « Maison » composé (jamais stocké)

| Champ | Sens |
| --- | --- |
| `rooms[]` | Les pièces qui ont au moins un appareil recommandé, dans l'ordre de Home Assistant. |
| `area_id`, `name` | La pièce. |
| `temperature` | Son capteur de température, ou `null`. |
| `hidden` | Masquée dans « Maison » (elle reste ouvrable). |
| `devices[]` | `{ entity_id, size }` : lumières, chauffage (`climate`), volets (`cover`), musique (`media_player`), serrures (`lock`) ; au plus quatre autres appareils utilisés depuis 30 jours ; à défaut de tout, les quatre premiers. Rangés par sorte puis par nom. |

Taille : `small` pour les lumières, les prises et les ventilateurs, `medium` pour les autres.
