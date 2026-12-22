# Commandes WebSocket

Nouvelles ou changées en 0.4.0. Toutes répondent `not_loaded` quand Zellige n'est pas chargé. « admin » : réservée aux administrateurs (A-23) ; « tous » : tout compte connecté.

## Types

```ts
type Size = 'small' | 'medium' | 'tall' | 'large';
type Action =
  | { kind: 'lights' | 'covers_open' | 'covers_close' | 'media_pause'; name?: string; icon?: string }
  | { kind: 'entity'; entity_id: string; name?: string; icon?: string };
```

## `zellige/layout/subscribe` (tous) : changée

Événement : `{ layout, wall, unreadable }`, comme avant, avec :

```ts
layout.screens[]: { id, rev, name, area_ids: string[], format, color, mode, sleep_after,
                    remind_lights, header, actions: Action[] | null, pages }   // ni area_id ni home
layout.home: { rev, weather, tiles: [], actions: Action[] | null, hidden_areas: string[] }  // sans formats
unreadable.home: number   // les actions illisibles de « Maison »
```

## `zellige/screens/create` (admin) : changée

`{ screen }` → `{ id, rev: 1 }`.

- `screen.area_ids` (défaut `[]`), `screen.actions` (défaut `null`).
- Acceptés d'un client 0.3.0 : `area_id` (il l'emporte sur `area_ids`) ; cases `lights_off`, converties ; `home: null`.
- Erreurs : `invalid_screen` (dont bouton à sens risqué, `home` non nul), `name_taken`.

## `zellige/screens/save` (admin) : changée

`{ base_rev, screen }` → `{ rev }`. Sans `format`, `color`, `area_ids` ou `actions`, l'écran garde les siens ; `actions: null` revient à la rangée par défaut. Erreurs : `conflict`, `not_found`, `name_taken`, `invalid_screen`.

## `zellige/screens/delete` (admin) : inchangée

`{ screen_id, base_rev }`. Les cases `screen` qui le montraient partent de tous les écrans.

## `zellige/home/save` (admin) : changée

`{ base_rev, home: { weather?, actions?, hidden_areas? } }` → `{ rev }`.

- Ce qui n'est pas envoyé est gardé ; `actions: null` revient à la rangée par défaut.
- `home.tiles` n'est accepté que vide ; `format` est accepté et ignoré.
- Erreurs : `conflict`, `invalid_home`.

## `zellige/home/subscribe` (tous) : nouvelle

`{}` → événements, au début puis à chaque changement :

```ts
{ rooms: Array<{
    area_id: string;
    name: string;
    temperature: string | null;               // entité `sensor`
    hidden: boolean;
    devices: Array<{ entity_id: string; size: 'small' | 'medium' }>;
}> }
```

Seules les entités que le compte peut lire sont envoyées ; une pièce sans appareil n'y est pas. La rangée, la météo et les pièces masquées se lisent aussi dans `layout.home`.

## `zellige/rooms/subscribe` (tous) : changée

L'événement gagne `covers`, `players` et `locks` : `Array<{ entity_id, area_id }>`, sans les entités masquées ni les réglages d'appareil, comme `lights`.

## `zellige/proposal/get` (admin) : changée

`{ area_ids: string[] (1 à 20), format?, name? }` → comme avant, avec `screen.area_ids`, sans `screen.home`, sans case « Tout éteindre » ni raison `lights_off`.

- `name` : le nom que l'éditeur compose ; sans lui, les noms des pièces séparés par « , ». Un numéro est ajouté s'il est pris.
- Une page au moins par pièce, dans l'ordre reçu, cinq au plus ; au-delà de cinq pièces, les dernières partagent les places libres. L'en-tête ne porte des capteurs que pour une pièce seule.
- `area_id` (chaîne) est accepté d'un client 0.3.0.
- Erreurs : `not_found` (une pièce inconnue), `empty_area` (aucune n'a d'appareil), `invalid_format` (ni l'un ni l'autre champ).

## `zellige/suggestions/subscribe` (admin) : changée

Même forme. Les arrivées valent pour toutes les pièces de l'écran ; « parti » veut dire hors de toutes ; un écran sans pièce n'a aucune suggestion. `sizes` peut contenir `tall`, jamais proposée d'office.

## `zellige/panels/delete` (admin) : nouvelle

`{ panel_id }` → `null`. Erreur : `not_found`.

## `zellige/panels/forget` (admin) : changée

Même effet que `delete`, pour un éditeur 0.3.0.

## `zellige/panels/dissociate` (admin) : nouvelle

`{ panel_id }` → `null`. Erreur : `not_found`.

## `zellige/panels/restore` (tous) : nouvelle

`{ panel_id }` → `null`. Rebranche un panneau supprimé, sans écran, avec son numéro et son nom. Sans effet pour un autre.

## `zellige/panels/follow` (tous) : nouvelle

`{ panel_id }` → événements `{ state: 'linked' | 'dissociated' | 'deleted' }`, au début puis à chaque changement. Un identifiant inconnu est `linked`.

Ce que le mur en fait :

- `deleted` : écran « Panneau supprimé » ; « Le rebrancher » appelle `restore`.
- `dissociated` : il oublie son écran, montre la liste, et envoie `ping` avec `screen_id: null`.

## `zellige/panels/ping` (tous) : changée

Même forme. `screen_id` peut être `_home`. Le signal d'un panneau supprimé est ignoré ; celui d'un panneau dissocié n'est pris qu'avec `screen_id: null`, jusqu'à ce qu'il l'ait envoyé.

## `zellige/panels/subscribe` (admin) : changée

Même forme ; les panneaux supprimés n'y sont plus.

## `zellige/layout/save` (admin, outils) : changée

Accepte un document 0.3.0 (converti comme par la migration) ou 0.4.0. Sans eux, un écran garde `format`, `color`, `area_ids` et `actions`, et « Maison » garde `actions` et `hidden_areas`.

## Noms définitifs

Commandes `zellige/home/subscribe`, `zellige/panels/delete`, `…/dissociate`, `…/restore`, `…/follow` ; champs `area_ids`, `actions`, `hidden_areas` ; taille `tall` ; sortes d'action `lights`, `covers_open`, `covers_close`, `media_pause`, `entity` ; identifiant d'écran réservé `_home` ; clé de stockage `zellige.layout_before_0_4` ; états `linked`, `dissociated`, `deleted`.
