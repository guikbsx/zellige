# Les données de l'éditeur

Ce fichier dit ce que l'éditeur lit, écrit et calcule. Les noms sont en anglais ; la forme est définitive à la première publication et ne change ensuite que par une migration versionnée (constitution, principe VI). Le document des écrans de la spécification 002 est le point de départ : voir [son modèle de données](../002-wall-display/data-model.md). Seul ce qui change ou s'ajoute est écrit ici.

## Où vit chaque donnée

| Donnée | Où | Pourquoi là |
| --- | --- | --- |
| Écrans, page « Maison », réglages de l'installation | `Store` `zellige.layout`, version 1.2 | Ce que le mur lit. Rien d'autre n'y entre. |
| Présence des panneaux, suggestions retenues | `Store` `zellige.editor`, version 1.1 | Ce que seul l'éditeur lit, et qui change souvent : y mettre quoi que ce soit dans le document des écrans ferait croire à un second administrateur qu'un écran a été changé ailleurs (research.md, R6). |
| Catalogue des appareils, proposition, suggestions du moment | Calculés à la demande, jamais stockés | Ils viennent de Home Assistant, qui est la source. |
| Brouillon (« Retoucher d'abord ») | Dans la page de l'éditeur, jamais envoyé ni stocké | FR-017. |
| Annulation d'un retrait (10 s) | Dans la page, jamais stockée | FR-029. |
| Écran retenu par un panneau, identifiant d'un panneau | `localStorage` du panneau | Rien n'est écrit dans Home Assistant avant le premier signal du panneau. |

## Le document des écrans, version 1.2

### Ce qui s'ajoute

| Où | Champ | Type | Règle |
| --- | --- | --- | --- |
| écran | `rev` | entier ≥ 1 | Numéro de version de l'écran, **tenu par le serveur** : il monte de 1 à chaque écriture acceptée. Absent d'un fichier 1.1, la migration le pose à 1. Ce que l'éditeur envoie est ignoré. |
| écran | `remind_lights` | booléen | `true` si absent : la veille montre les lumières allumées (ED-5). |
| écran | `home` | `null` ou `{ "weather": …, "tiles": [...] }` | `null` si absent : l'écran montre la page « Maison » commune. Sinon une page propre, avec les mêmes règles que `home` du document (douze places, `weather` ou `null`). |
| `home` (commun) | `rev` | entier ≥ 1 | Comme celui d'un écran. |
| `settings` | `rev` | entier ≥ 1 | Comme celui d'un écran. |

Un document 1.1 est lu tel quel : chaque ajout est facultatif et a une valeur par défaut. Il devient un 1.2 à sa première lecture (voir [contracts/layout.md](./contracts/layout.md)).

```json
{
  "screens": [
    {
      "id": "living_room",
      "rev": 7,
      "name": "Salon",
      "area_id": "living_room",
      "mode": "auto",
      "sleep_after": 60,
      "remind_lights": true,
      "header": { "temperature": "sensor.living_room_temperature", "humidity": null, "third": null },
      "pages": [{ "tiles": [] }],
      "home": null
    }
  ],
  "home": { "rev": 3, "weather": "weather.home", "tiles": [] },
  "settings": { "rev": 2, "color": "#FFE14D", "icons": "zellige" }
}
```

### Ce qui ne change pas

Les carreaux, les tailles, les gabarits, les règles de grille et les quatre limites (une à cinq pages, douze places, un seul carreau par place, une taille que le domaine permet) sont ceux de la spécification 002. L'identifiant d'un écran (`id`) est donné par le serveur à la création, tiré du nom (`[a-z0-9_]`, 64 caractères au plus, suffixe numérique en cas de doublon), et ne change plus, même si l'écran est renommé : c'est ce qu'un panneau retient.

### Règles que l'écriture ajoute

- Le nom d'un écran a de 1 à 100 caractères et est unique, sans tenir compte des majuscules, des accents ni des espaces autour (FR-014).
- Un carreau `entity` ne figure qu'une fois sur les pages d'un écran (FR-030). La page « Maison », commune ou propre, est une autre page : une scène peut y figurer aussi, et la liste de l'éditeur dit où elle est déjà. Le document ne l'impose pas, c'est une règle de l'éditeur ; il n'oblige pas non plus l'unicité d'une entité d'un écran à l'autre.
- Un carreau `screen` désigne un écran qui existe. Supprimer un écran retire, dans la même écriture, ses carreaux de la page « Maison » commune et de toutes les pages « Maison » propres (FR-022).
- `lights_off` ne se pose que sur une page qui a un sens pour lui : la page d'un écran qui a une pièce, ou une page « Maison ». C'est une règle de l'éditeur, pas du document : le mur sait déjà dire qu'il n'éteint rien.

### Ce que le mur fait de ces champs

| Champ | Lecture par le mur |
| --- | --- |
| `remind_lights` | La veille n'affiche ni le point de couleur ni le nombre de lumières quand il vaut `false` ([contracts/wall.md](./contracts/wall.md)). |
| `home` d'un écran | Quand il n'est pas `null`, c'est la page « Maison » de cet écran, avec sa météo ; sinon la page commune. |
| `rev` | Ignoré. |

Un mur resté sur l'ancienne version (un panneau ne se recharge qu'en veille) lit un document enrichi sans erreur : il ne regarde pas les champs qu'il ne connaît pas, il montre la page « Maison » commune et il affiche toujours les lumières.

## La mémoire de l'éditeur : `zellige.editor`

```json
{
  "panels": [
    { "id": "k3m9x2q7v1b8n4c6", "number": 1, "name": null, "screen_id": "living_room", "seen_at": "2026-12-22T09:41:12+00:00" }
  ],
  "suggestions": {
    "living_room": [
      { "kind": "new_device", "entity_id": "light.shelf", "marked_at": "2026-12-22T09:30:00+00:00" },
      { "kind": "unreachable", "entity_id": "switch.fan", "marked_at": "2026-12-22T09:30:00+00:00", "since": "2026-12-17T14:00:00+00:00" }
    ]
  }
}
```

### Panneau

| Champ | Type | Règle |
| --- | --- | --- |
| `id` | texte | 16 à 32 caractères `a-z0-9`, tiré au hasard par le panneau à son premier démarrage. Aucun lien avec un compte, un appareil ou une adresse. |
| `number` | entier | Numéro d'arrivée, 1 pour le premier : « Panneau 1 » est le nom affiché tant qu'aucun nom n'est donné. Ne se réutilise pas. |
| `name` | texte ou `null` | 1 à 40 caractères, donné par l'administrateur. |
| `screen_id` | texte ou `null` | l'écran que le panneau montre au dernier signal ; `null` quand il est sur son écran d'attente. |
| `seen_at` | date | le dernier signal. Un panneau est « en ligne » s'il a moins de 120 s (FR-047). |

Le fichier `zellige.editor` porte aussi `next_number`, le numéro du prochain panneau : il ne redescend jamais, même quand le dernier panneau est oublié (R70). `seen_at` est une date ISO à la seconde, avec son fuseau.

Au plus 50 panneaux, sans compter ceux qui sont muets depuis 90 jours. Un panneau muet depuis 90 jours est oublié au chargement et quand une place manque. Un signal est écrit en différé (`async_delay_save`, 60 s depuis le premier changement, sans être repoussé par les suivants) : redémarrer Home Assistant fait perdre au plus une minute de présence, et un panneau se signale de nouveau tout de suite.

### Suggestion retenue

| Champ | Type | Règle |
| --- | --- | --- |
| `kind` | `new_device`, `unreachable`, `gone` | Les trois situations de FR-049. |
| `entity_id` | texte | l'appareil concerné. |
| `marked_at` | date | quand l'administrateur a choisi « Ignorer » ou « Garder ». |
| `since` | date, pour `unreachable` | le début de la panne qu'il a gardée. |

Une marque s'efface d'elle-même dès que sa situation n'existe plus (l'appareil est posé sur l'écran, répond de nouveau, ou revient) : la suggestion peut alors revenir si la situation se reproduit (FR-051). Une marque d'un écran supprimé est oubliée au chargement.

## Ce que l'éditeur calcule

### Le catalogue (administrateurs seulement)

Calculé par le serveur, à partir des registres de Home Assistant, et rendu à l'éditeur par `zellige/catalog/subscribe` ([contracts/websocket.md](./contracts/websocket.md)). Un appareil du catalogue est une entité d'un domaine qui a un carreau.

| Champ | Sens |
| --- | --- |
| `entity_id` | l'entité. |
| `name` | le nom du registre, pour une entité sans état ; l'éditeur écrit le nom que `hass` donne dès qu'il a l'état (FR-057). |
| `area_id` | la pièce de l'entité, ou à défaut celle de son appareil ; `null` si aucune. |
| `device_id`, `device_name` | l'appareil de Home Assistant, ou `null`. |
| `level` | 1 ou 2, selon la règle 7 de [domaines.md](../../docs/produit/domaines.md). Le niveau 3 n'est jamais envoyé. |
| `why` | pour le niveau 2 : `hand` (domaine « à la main »), `config` (catégorie « configuration »), `hidden`, `secondary` (autre entité d'un appareil), `no_area` (scène ou action sans pièce). `null` au niveau 1. |
| `added` | quand l'entité est entrée dans le registre : sert au repère « Nouveau » (FR-023, quatorze jours). |

Le niveau 1 d'un appareil est son entité principale : celle dont le nom est celui de l'appareil (`has_entity_name` vrai et nom d'entité vide), sinon, faute d'elle, la première dans l'ordre des domaines de [domains.json](../../custom_components/zellige/domains.json) (`find: device`), puis par identifiant. Les autres entités sans catégorie et non masquées de ce même appareil sont de niveau 2, `secondary`. Une entité sans appareil prend le niveau de son domaine : 1 pour un domaine `find: device` ou `find: area` avec une pièce, 2 sinon.

Les capteurs de l'en-tête vont dans le même événement, à part :

| Champ | Sens |
| --- | --- |
| `entity_id`, `name`, `area_id` | comme ci-dessus. |
| `slot` | `temperature`, `humidity` ou `third`. La troisième place prend CO₂, puissance instantanée et luminosité. |

Jamais proposés : les capteurs de batterie, de signal, de problème (`problem`, `connectivity`, …) et d'énergie cumulée (`state_class: total` ou `total_increasing`, classe `energy`) (FR-042).

### La table des domaines, enrichie

`custom_components/zellige/domains.json` reste la seule table (principe III). Chaque domaine gagne deux clés :

| Clé | Valeurs | Sens |
| --- | --- | --- |
| `find` | `device`, `hand`, `area` | `device` : niveau 1 ; `hand` : niveau 2, « à la main » ; `area` : niveau 1 si l'entité a une pièce, 2 sinon (scènes, actions). |
| `proposed` | `small`, `medium`, `large` | la taille que la forme du domaine propose sans historique (FR-019). |

| Gabarit | `proposed` | Raison |
| --- | --- | --- |
| `light`, `cover`, `climate`, `media`, `value`, `selector`, `time`, `list`, `image` | `medium` | on lit un état d'un coup d'œil, ou on règle |
| `switch`, `action`, `lock`, `robot`, `alarm` | `small` | on allume, on éteint, on lance |

Un domaine ne propose jamais une taille qu'il n'a pas : `proposed` est toujours l'une de ses `sizes`. Un test le vérifie pour les 33 domaines, et que la table est égale à celle de `domaines.md`.

### L'usage des 30 derniers jours

Pour chaque appareil de la pièce, le serveur compte, dans l'historique de Home Assistant, sur les 30 jours qui précèdent :

- les **réglages** : changements d'un attribut de réglage tant que l'appareil est actif (luminosité, position, consigne, volume, vitesse, humidité cible) ;
- les **bascules** : changements d'état (allumé, éteint, ouvert, fermé, lancé).

| Résultat | Taille proposée |
| --- | --- |
| au moins 8 réglages (deux par semaine environ) et `large` permis | `large` |
| sinon, domaine à état à lire (`proposed: medium`) | `medium` |
| sinon | `small` |

Un réglage est un geste, pas une ligne de l'historique : les changements d'un même attribut séparés de 30 s au plus en font un (le glissé d'un doigt, un volet qui se ferme). Dans une page, les appareils se rangent par nombre total de gestes décroissant (réglages + bascules), à égalité par ordre alphabétique du nom. Plus de deux `large` par page : le troisième devient `medium` s'il le peut, sinon `small`, et reste sur la page qui a déjà ses deux grands tant qu'il y tient ([research.md](./research.md), R27). Les seuils (8, 30 jours, deux grands) sont des constantes d'un seul module, `sizing.py`, et se changent sans toucher au reste.

Sans historique (recorder absent, appareil récent, historique coupé, ou réponse qui dépasse 2,5 s), chaque taille vient de `proposed`, l'ordre est celui des noms, et la proposition le dit (`history: "none"`). Un historique qui ne couvre qu'une partie des 30 jours est dit « partiel » (`history: "partial"`).

### La proposition (aucun stockage)

Un écran en forme de [document](#le-document-des-écrans-version-12) auquel s'ajoutent, pour l'éditeur :

| Champ | Sens |
| --- | --- |
| `screen` | l'écran proposé : nom (celui de la pièce, rendu unique), pièce, mode `auto`, veille 60 s, `remind_lights` vrai, en-tête réglé sur les capteurs de la pièce, une à cinq pages. Pas d'`id` ni de `rev`. |
| `unplaced` | les appareils de niveau 1 qui ne tiennent pas (FR-018). |
| `reasons` | une raison par carreau : `{ "ref": "light.ceiling" \| "lights_off" \| …, "code": "adjusted_often" \| "state_glance" \| "toggle_only" \| "domain_shape" \| "large_limit" \| "scene" \| "lights_off", "count": 12 }`. L'éditeur écrit la phrase ; le serveur ne rend aucun texte (FR-057). |
| `history` | `complete`, `partial` ou `none`. |
| `summary` | `{ "devices": 12, "pages": 2, "by_domain": { "light": 4, … } }` pour « 12 appareils, 2 pages » et « 2 lumières, 1 prise ». |

**Placement.** Les appareils se placent dans l'ordre de leur rang, chacun à la première place libre qui l'accueille, en lisant les rangées de gauche à droite puis de haut en bas ; une page pleine ouvre la suivante, jusqu'à cinq. Les scènes et actions de la pièce viennent après les appareils, « Tout éteindre » en dernier (petit, seulement si la pièce a une lumière). Un appareil injoignable est placé comme les autres (FR-018). Rien ne dépend de l'ordre d'arrivée dans le registre : la même pièce donne la même proposition.

### Les suggestions du moment (administrateurs seulement)

| Champ | Sens |
| --- | --- |
| `screen_id`, `kind`, `entity_id` | quel écran, laquelle des trois situations, quel appareil. |
| `since` | pour `new_device`, la date où l'appareil est arrivé dans la pièce (`added`) ; pour `unreachable`, le début de la panne ; pour `gone`, `null` (le serveur ne garde rien : il ne sait pas depuis quand ; research.md, R110). |
| `size`, `sizes` | pour `new_device` : la taille proposée et les autres qui tiennent. |
| `place` | pour `new_device` : `{ "page": 0, "col": 2, "row": 1 }`, la première place libre de cette taille, ou `null` s'il n'y en a plus (la fenêtre « page pleine » s'ouvre alors, FR-028). |

Les trois situations :

- `new_device` : un appareil de niveau 1 est dans la pièce de l'écran et sur aucune de ses pages. Pas pour un écran sans pièce (histoire 9, scénario 11).
- `unreachable` : un carreau dont l'état est `unavailable` depuis plus de trois jours. Le début de la panne vient de l'historique ; à défaut, de `last_changed` de l'état, qui repart à zéro quand Home Assistant redémarre (la suggestion peut alors arriver trois jours plus tard).
- `gone` : un carreau dont l'entité n'existe plus dans Home Assistant (plus d'état, et plus d'entrée au registre ou une entrée désactivée), ou dont l'entité a une pièce différente de celle de l'écran. Une entité qui n'est dans aucune pièce n'est pas signalée pour cela. Un écran sans pièce n'a que la première moitié de cette règle.

Une suggestion qui porte une marque de `zellige.editor` (même `kind`, même `entity_id` ; pour une panne, une panne qui n'a pas commencé après la marque) est rendue à part, dans `ignored`. Rien n'est calculé, ni aucune marque effacée, tant que Home Assistant n'est pas en marche.

## Ce que le panneau garde, et dit

| Où | Quoi |
| --- | --- |
| `localStorage`, `zellige.wall.screen` | inchangé : l'écran retenu. |
| `localStorage`, `zellige.wall.panel` | l'identifiant du panneau, tiré au hasard au premier démarrage. |
| signal | `{ panel_id, screen_id }`, toutes les 30 s et à chaque changement d'écran ; voir [contracts/websocket.md](./contracts/websocket.md). Le seul fichier que le panneau écrit dans Home Assistant. |

## États d'une écriture dans l'éditeur

| État | Indicateur | Ce qui se passe |
| --- | --- | --- |
| `saving` | « Enregistrement… » | Un geste est parti ; les suivants attendent sa réponse et partent d'un bloc. |
| `saved` | « Enregistré » | La réponse est arrivée avec le nouveau `rev`. |
| `failed` | « Non enregistré » et « Réessayer » | Une erreur autre qu'un conflit ; le geste reste à l'écran. |
| `conflict` | bandeau « Cet écran a changé ailleurs » et « Recharger » | Le `rev` de l'écran n'est plus celui que l'éditeur avait ; rien n'est écrit tant qu'on n'a pas rechargé. |
| `offline` | « Connexion perdue » | Plus d'envoi ; rien n'est gardé pour plus tard ; retour à l'état réel quand la connexion revient (FR-008). |
