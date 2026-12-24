# Contrats du mur

Noms définitifs une fois publiés. On ajoute des clés, on n'en retire pas : un panneau resté ouvert avec l'ancienne version continue de marcher.

## `zellige/device/get` (nouveau)

Ouvert à tout compte (lecture). Demande `entity_id`. Répond la liste des entités du même appareil, sans les désactivées ni les masquées :

```json
{ "entities": [ { "entity_id": "number.ruban_speed", "name": "Vitesse", "group": "settings" } ] }
```

`group` : `settings` (configuration), `info` (diagnostic et mesures), `segment` (lumière secondaire). Entité inconnue : erreur `not_found`. Intégration déchargée : `not_loaded`.

## `zellige/rooms/subscribe` (complété)

Ajoute `events` (toute la maison, urgences d'abord) et `people`. Les clés actuelles ne changent pas.

## `zellige/layout/subscribe` et `zellige/screens/save` (complétés)

`bar` par écran, `energy_view` dans les réglages (écrit par `zellige/settings/save`, administrateurs).

## Services appelés par le mur

Toujours `hass.callService`, avec les droits du compte connecté. Le serveur n'agit jamais à la place de l'utilisateur.
