# Les commandes WebSocket de l'éditeur

Appelées par `hass.callWS` ou `hass.connection.subscribeMessage` (B-16), déclarées dans `async_setup` une fois par démarrage (A-21), un fichier par commande des deux côtés (A-22, B-17). Toutes répondent `not_loaded` quand Zellige n'est pas chargé (B-18). Elles s'ajoutent à celles de la [spécification 002](../../002-wall-display/contracts/websocket.md).

Un compte sans droits d'administrateur reçoit `unauthorized` de toute commande marquée « administrateurs » (A-23). Les lectures qui exposent des entités masquées ou le nom de comptes sont réservées aux administrateurs.

Les erreurs portent un code stable que l'éditeur teste, et un message en anglais pour les journaux ; l'éditeur écrit lui-même la phrase montrée (A-24, FR-057).

## Écrire : par sujet, avec comparaison de version

Chaque écriture porte le `rev` que l'éditeur a lu (`base_rev`). Si l'objet a un autre `rev`, rien n'est écrit : `conflict`. Une écriture acceptée monte le `rev` de l'objet de 1 et le rend. Une écriture est validée avec le même schéma qu'à la lecture (A-20), puis rangée dans le `Store`, puis envoyée aux abonnés de `zellige/layout/subscribe` : le mur la suit sans rechargement (FR-005).

### `zellige/screens/create`

Administrateurs seulement.

```json
{ "type": "zellige/screens/create", "screen": { "name": "Salon", "area_id": "living_room", "mode": "auto", "sleep_after": 60, "remind_lights": true, "header": { "temperature": null, "humidity": null, "third": null }, "pages": [{ "tiles": [] }], "home": null } }
```

Réponse : `{ "id": "living_room", "rev": 1 }`. Le serveur donne l'`id`, tiré du nom. `id` et `rev` sont refusés s'ils figurent dans la demande. Sert à « Valider » une proposition, à « Écran vide » et à « Dupliquer ».

| Erreur | Quand |
| --- | --- |
| `name_taken` | un autre écran porte ce nom (FR-014) |
| `invalid_screen` | le document ne suit pas le schéma ou une règle d'écriture ; le message dit où |

### `zellige/screens/save`

Administrateurs seulement.

```json
{ "type": "zellige/screens/save", "base_rev": 7, "screen": { "id": "living_room", "name": "Salon", "…": "l'écran entier" } }
```

Réponse : `{ "rev": 8 }`. L'écran envoyé **remplace** l'écran de même `id`. Tout geste composé (déplacement, échange, changement de page, régénération) est un seul envoi : un panneau ne voit jamais une moitié de geste (FR-004). Renommer, changer la pièce, la page « Maison » propre, passer de commune à propre, tout passe par ici.

| Erreur | Quand |
| --- | --- |
| `not_found` | aucun écran n'a cet `id` |
| `conflict` | `base_rev` n'est plus le `rev` de l'écran |
| `name_taken`, `invalid_screen` | comme à la création ; `invalid_screen` dit aussi un appareil posé deux fois sur les pages de l'écran (FR-030) |

### `zellige/screens/delete`

Administrateurs seulement. `{ "type": "zellige/screens/delete", "screen_id": "living_room", "base_rev": 8 }`. Réponse : un résultat vide.

Dans la même écriture, le serveur retire les carreaux `screen` qui désignent cet écran de la page « Maison » commune, de toutes les pages « Maison » propres et des pages des autres écrans (le document n'accepte pas un carreau qui désigne un écran absent), et monte les `rev` de ce qu'il a touché (FR-022). Un panneau qui montrait l'écran revient à son écran d'attente (spécification 002, histoire 5). Les marques de suggestion de l'écran sont oubliées avec lui.

Erreurs : `not_found`, `conflict`.

### `zellige/home/save`

Administrateurs seulement. `{ "type": "zellige/home/save", "base_rev": 3, "home": { "weather": "weather.home", "tiles": [] } }`. Réponse : `{ "rev": 4 }`. Remplace la page « Maison » commune. Erreurs : `conflict`, `invalid_home` (un carreau `screen` qui désigne un écran absent, une place prise, plus de douze places).

### `zellige/settings/save`

Administrateurs seulement. `{ "type": "zellige/settings/save", "base_rev": 2, "settings": { "color": "#FFE14D", "icons": "zellige" } }`. Réponse : `{ "rev": 3 }`. Erreurs : `conflict`, `invalid_settings` (une couleur qui n'est pas `#RRGGBB`, un style inconnu).

### `zellige/layout/save` (existante)

Elle reste, pour les outils (`script/examples`, les tests) : elle remplace tout le document, sans comparer de version, et le dernier à écrire gagne. Les `rev` sont tenus par le serveur : inchangés pour ce qui n'a pas changé, montés de 1 pour ce qui a changé, à 1 pour ce qui est neuf. **L'éditeur ne s'en sert jamais.**

### `zellige/layout/subscribe` (existante, enrichie)

Tout compte connecté, comme avant. L'événement garde `layout` et `wall`, et gagne :

```json
{ "layout": { "…": "avec les rev" }, "wall": "0f3a9c1d2e4b5a66", "unreadable": { "screens": { "living_room": 2 }, "home": 0 } }
```

`unreadable` compte, par écran et pour la page « Maison » commune, les carreaux que le chargement a laissés de côté (taille que le domaine n'a pas, deux carreaux sur une place). Il revient à zéro dès que l'objet a été réécrit. L'éditeur le dit une fois à l'ouverture (« 2 carreaux n'ont pas pu être lus ») ; le prochain enregistrement de cet objet les retire du fichier, et il le dit avant.

## Lire

### `zellige/catalog/subscribe`

Administrateurs seulement. `{ "type": "zellige/catalog/subscribe" }`. Un résultat vide, puis un événement tout de suite et à chaque changement des registres (pièces, appareils, entités), regroupés sur 1 s comme les pièces du mur :

```json
{
  "areas": [{ "id": "living_room", "name": "Salon" }],
  "entities": [{ "entity_id": "light.ceiling", "name": "Plafonnier", "area_id": "living_room", "device_id": "a1b2c3", "device_name": "Plafonnier", "level": 1, "why": null, "added": "2026-12-01T10:00:00+00:00" }],
  "sensors": [{ "entity_id": "sensor.living_room_temperature", "name": "Température", "area_id": "living_room", "slot": "temperature" }]
}
```

Forme et règles : [data-model.md](../data-model.md), « Le catalogue ». Le niveau 3 n'est jamais envoyé : l'éditeur n'a rien à filtrer, et ne peut pas le proposer par erreur.

### `zellige/proposal/get`

Administrateurs seulement. `{ "type": "zellige/proposal/get", "area_id": "living_room" }`. Réponse : la proposition de [data-model.md](../data-model.md), sans rien enregistrer. Elle sert à créer un écran et à « Régénérer depuis la pièce » : l'éditeur la montre, et s'il y a validation, l'envoie par `screens/create` ou, pour une régénération, remplace les `pages` de l'écran par `screens/save`.

Le calcul de l'usage interroge l'historique hors de la boucle d'événements (A-31) et s'arrête à 2,5 s : au-delà, la réponse vient quand même, sans historique, avec `history: "none"`. La réponse est celle d'une pièce de douze appareils en moins de 3 secondes (SC-002).

| Erreur | Quand |
| --- | --- |
| `not_found` | la pièce n'existe pas |
| `empty_area` | la pièce n'a aucun appareil de niveau 1 (« 0 appareil », edge case) |

### `zellige/suggestions/subscribe`

Administrateurs seulement. Un résultat vide, puis un événement tout de suite et à chaque changement (registres, états des appareils d'un écran, marques), regroupés sur 2 s :

```json
{
  "suggestions": [{ "screen_id": "living_room", "kind": "new_device", "entity_id": "light.shelf", "since": "2026-12-20T10:00:00+00:00", "size": "small", "sizes": ["small", "medium"], "place": { "page": 0, "col": 2, "row": 1 } }],
  "ignored": []
}
```

`ignored` a la même forme, avec en plus `marked_at`. Le serveur ne rend aucun texte et ne change jamais un écran (FR-006, FR-050).

`since` vaut la date d'arrivée (`new_device`), le début de la panne (`unreachable`) ou `null` (`gone` : le serveur ne sait pas depuis quand). `place` est calculée sur la copie enregistrée de l'écran et peut être périmée d'un geste : l'éditeur la recalcule sur la sienne (research.md, R110). Les suggestions viennent dans l'ordre des écrans, puis `new_device`, `unreachable`, `gone`, puis par `entity_id`. Rien n'est envoyé tant que Home Assistant n'est pas en marche.

### `zellige/suggestions/ignore` et `zellige/suggestions/restore`

Administrateurs seulement. `{ "screen_id": "living_room", "kind": "new_device", "entity_id": "light.shelf" }`. `ignore` range la marque (« Ignorer » comme « Garder »), `restore` l'enlève. Réponse : un résultat vide. Répéter l'une ou l'autre ne change rien. Les marques n'entrent pas dans le document des écrans : elles ne montent aucun `rev` (voir [research.md](../research.md), R6). Erreur : `not_found` (écran absent).

### `zellige/accounts/summary`

Administrateurs seulement. Réponse : `{ "has_non_admin": true }` : vrai si un compte actif, sans droits d'administrateur et qui n'est pas un compte du système existe. Rien d'autre ne sort : ni nom, ni liste (FR-046).

## Les panneaux

### `zellige/panels/ping`

**Tout compte connecté** : le mur tourne avec un compte sans droits d'administrateur.

```json
{ "type": "zellige/panels/ping", "panel_id": "k3m9x2q7v1b8n4c6", "screen_id": "living_room", "page": "2", "asleep": false }
```

`screen_id` vaut `null` sur l'écran d'attente. Réponse : un résultat vide. Le serveur garde l'écran et l'heure dans le fichier des panneaux : ni compte, ni adresse, ni navigateur. Un `screen_id` qui n'existe pas est rangé comme `null`.

Lot 16 : `page` et `asleep` sont **facultatifs** (un mur de l'ancienne version ne les envoie pas et reste valide : ses deux entités disent « inconnu »). `page` vaut `"1"` à `"5"` (la page de l'écran en vue), `"home"` (la page « Maison ») ou `null` (le panneau ne montre pas une page de son écran : il visite une autre pièce, la liste des écrans est ouverte, ou il n'a pas d'écran) ; `asleep` vaut `true` quand le panneau est en veille. Ils ne sont **pas écrits dans le fichier** : ils vivent en mémoire, et alimentent « Page affichée » et « Veille » de l'appareil de l'écran, qui sont indisponibles sans panneau en ligne (vu depuis moins de 120 s). Si deux panneaux montrent le même écran, le plus récent l'emporte. Un signal de moins de 5 s après le précédent est accepté sans effet **s'il dit la même chose** (même écran, même page, même veille) ; sinon il est pris tout de suite.

| Erreur | Quand |
| --- | --- |
| `invalid_format` | `panel_id` n'a pas la forme attendue (16 à 32 caractères `a-z0-9`) ; `page` n'est ni `null` ni l'une des six valeurs ; `asleep` n'est pas un booléen |
| `limit_reached` | 50 panneaux sont déjà connus et celui-ci est nouveau |

### `zellige/panels/subscribe`

Administrateurs seulement. Un résultat vide, puis un événement à chaque nouveau panneau, changement d'écran, nom ou oubli, et toutes les 15 s tant qu'un signal est arrivé depuis le précédent :

```json
{ "now": "2026-12-22T09:41:20+00:00", "panels": [{ "id": "k3m9x2q7v1b8n4c6", "number": 1, "name": null, "screen_id": "living_room", "seen_at": "2026-12-22T09:41:12+00:00" }] }
```

L'éditeur déduit « en ligne » et « vu il y a 12 s » en comparant `seen_at` à `now`, avec sa propre horloge pour l'écoulement : il ne dépend pas de l'heure de son navigateur.

### `zellige/panels/rename`, `zellige/panels/forget`

Administrateurs seulement. `{ "panel_id": "…", "name": "Cuisine" }` (`name` vaut `null` pour revenir à « Panneau N » ; 1 à 40 caractères, pas seulement des espaces : sinon `invalid_format`) et `{ "panel_id": "…" }`. Réponse : un résultat vide ; erreur `not_found`. Un panneau oublié qui se signale de nouveau reparaît avec un nouveau numéro.

## L'écran comme appareil

### `zellige/display/subscribe`

**Tout compte connecté** : le mur tourne avec un compte sans droits d'administrateur. Aucun champ autre que `type`. Un résultat vide, puis un événement tout de suite et à chaque changement :

```json
{ "levels": { "living_room": 40, "kitchen": 100 } }
```

`levels` donne le niveau d'assombrissement (0 à 100) de chaque écran qui a une entité « Luminosité » ; un écran qui n'y est pas est à 100 (rien n'est assombri). C'est le niveau que le mur dessine par-dessus lui-même (un voile noir, jamais plus dense qu'un tiers) : **ce n'est pas la luminosité du matériel**. Il n'est jamais dans le document des écrans, ni dans l'événement de `layout/subscribe`, ni dans le `rev` d'un écran. Le même niveau n'est pas renvoyé deux fois. Erreur : `not_loaded` pendant que Zellige est déchargé.
