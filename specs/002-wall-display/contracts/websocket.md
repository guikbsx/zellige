# Les commandes WebSocket

Appelées par `hass.callWS` ou `hass.connection.subscribeMessage` (B-16), déclarées dans `async_setup` une fois par démarrage (A-21), une par fichier des deux côtés (A-22, B-17). Toutes répondent `not_loaded` quand Zellige n'est pas chargé (B-18).

## `zellige/layout/subscribe`

Tout compte connecté.

```json
{ "type": "zellige/layout/subscribe" }
```

Réponse : un résultat vide, puis un événement tout de suite et à chaque changement :

```json
{ "layout": { "screens": [], "home": { "weather": null, "tiles": [] }, "settings": { "color": "#FFE14D", "icons": "zellige" } }, "wall": "0f3a9c1d2e4b5a66" }
```

`layout` est le document de [data-model.md](../data-model.md), complété de ses valeurs par défaut. `wall` est l'empreinte du mur que Home Assistant sert : un panneau resté sur une autre se recharge en veille.

## `zellige/layout/save`

Administrateurs seulement (`@websocket_api.require_admin`, A-23).

```json
{ "type": "zellige/layout/save", "layout": { } }
```

Réponse : un résultat vide. Le document remplace le précédent, est écrit dans le `Store` et part vers les abonnés.

| Erreur | Quand |
| --- | --- |
| `unauthorized` | le compte n'est pas administrateur |
| `invalid_layout` | le document ne suit pas le schéma ; le message dit où (par exemple un `sleep_after` hors de 10 à 86 400 secondes) |
| `not_loaded` | Zellige n'est pas chargé |

## `zellige/rooms/subscribe`

Tout compte connecté. Même forme que `layout/subscribe` ; l'événement est le bloc « Les pièces » de [data-model.md](../data-model.md).

Une entité que le compte n'a pas le droit de lire manque dans le bloc, comme Home Assistant le fait pour les états. Les noms des pièces, qui ne sont pas des entités, vont à tout compte. `layout/subscribe`, lui, rend les écrans tels que l'administrateur les a composés, identifiants compris ; les états et les actions restent contrôlés par Home Assistant.

## `zellige/icons/get`

Tout compte connecté.

```json
{ "type": "zellige/icons/get", "names": ["mdi:lightbulb", "thermometer"] }
```

Au plus 200 noms, comptés avant d'être vérifiés ; au-delà, ou pour un nom mal formé, la commande répond `invalid_format`. Un nom s'écrit en minuscules, avec ou sans le préfixe `mdi:` (`lightbulb` et `mdi:lightbulb` sont deux façons de demander la même icône), au plus 64 caractères. Réponse :

```json
{ "icons": { "mdi:lightbulb": "M12,2A7,7 0 0,0 5,9…", "thermometer": "M15,13…" } }
```

Chaque tracé est rendu sous le nom tel qu'il a été demandé. Une icône inconnue, ou illisible, manque dans la réponse : le mur montre alors la sienne. Sans le paquet d'interface de Home Assistant, ou si sa disposition a changé, la réponse est vide.
