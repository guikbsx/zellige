# Contrats du mur

Noms définitifs une fois publiés. On ajoute des clés, on n'en retire pas : un panneau resté ouvert avec l'ancienne version continue de marcher.

## `zellige/device/get` (nouveau)

Ouvert à tout compte (lecture). Demande `entity_id`. Répond la liste des entités du même appareil, sans les désactivées ni les masquées :

```json
{ "entities": [ { "entity_id": "number.ruban_speed", "name": "Vitesse", "group": "settings" } ] }
```

`group` : `settings` (configuration), `info` (diagnostic et mesures), `segment` (lumière secondaire), `socket` (autre prise d'une multiprise). La première règle qui s'applique :

1. une mise à jour, ou la catégorie diagnostic : `info` ;
2. la catégorie configuration : `settings` ;
3. un capteur ou un détecteur : `info` ;
4. une lumière à côté d'une lumière : `segment` ; à côté d'autre chose, elle n'est pas listée ;
5. un interrupteur sans catégorie à côté d'un interrupteur : `socket` ; un nombre, un choix, un bouton ou un autre interrupteur sans catégorie : `settings` ;
6. le reste n'est pas listé.

La liste ne contient pas l'entité demandée, ni celles que le compte ne peut pas lire. Le mur ne dessine pas dans les réglages un bouton qui redémarre ou installe : ce sens demande la jauge à pousser. Entité inconnue ou que le compte ne peut pas lire : erreur `not_found`. Intégration déchargée : `not_loaded`.

Un `switch` sans catégorie porte aussi `main: true` : la bascule d'un appareil suivi par l'énergie s'y reconnaît, au milieu de ses réglages.

La réponse porte aussi `players` : pour un lecteur qui sait se grouper, les autres lecteurs visibles de la même intégration qui le savent aussi, `[{ "entity_id", "name" }]`, triés par nom ; vide sinon.

```json
{ "entities": [], "players": [ { "entity_id": "media_player.cuisine", "name": "Cuisine" } ] }
```

## `zellige/rooms/subscribe` (complété)

Les clés actuelles ne changent pas. S'ajoutent :

- `events` : les minuteurs et les sonnettes de toute la maison, `[{entity_id, area_id, kind}]` avec `kind` `timer` ou `doorbell` ;
- `air` : les capteurs d'humidité et de CO2, `[{entity_id, area_id}]`, pour l'en-tête (valeur anormale affichée sans avoir été choisie).

Les urgences et les ouvertures sont déjà dans `safety`, `alarms` et `openings`, les personnes dans `persons` : le mur lit leurs états et en déduit ce qui passe devant la barre, les urgences d'abord. Une sonnette y reste deux minutes, une ouverture y arrive après dix minutes.

## `zellige/layout/subscribe` et `zellige/screens/save` (complétés)

`bar` par écran, `energy_view` dans les réglages (écrit par `zellige/settings/save`, administrateurs). Une case `energy` porte `what`, sans entité.

## Commandes de Home Assistant lues par le mur

`energy/get_prefs`, `energy/info`, `energy/solar_forecast`, `energy/fossil_energy_consumption` et `recorder/statistics_during_period`, ouvertes à tout compte. La documentation des développeurs ne les décrit pas : elles restent dans `frontend/shared/src/energy/data.ts`, et un refus ou une forme inattendue veut dire « pas d'énergie ».

## Services appelés par le mur

Toujours `hass.callService`, avec les droits du compte connecté. Le serveur n'agit jamais à la place de l'utilisateur.
