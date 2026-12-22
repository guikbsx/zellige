# Les noms qui deviennent définitifs

Ils s'ajoutent à ceux du [socle](../../001-foundation/contracts/names.md) et de l'[affichage mural](../../002-wall-display/contracts/names.md). Une fois publiés, ils ne changent plus (constitution, principe VI). Un lot qui crée un nom l'ajoute ici dans la même pull request.

| Nom | Valeur |
| --- | --- |
| Adresse de l'éditeur, élément, script | inchangés : `/zellige`, `zellige-panel`, `/api/zellige/static/panel/zellige-panel.js` |
| Adresse du mur sur un écran donné | `/zellige_wall/<id de l'écran>` : ouvre le mur sur cet écran sans toucher à ce que le panneau a retenu, et sans se signaler comme un panneau |
| Repli de l'adresse du mur sur un écran donné | `/zellige_wall?screen=<id de l'écran>` : le même effet, lu dans la requête de l'adresse. Le mur lit déjà les deux ; **l'essai du lot 4 (T054) garde l'une des deux lignes** et le lot 7 écrit celle-là |
| Éléments partagés par le mur et l'éditeur | `zellige-tile` (déjà au mur), `zellige-page` (en-tête, grille et points de pages d'un écran) |
| Éléments internes de l'éditeur | préfixe `zellige-ed-` ; ils ne sont appelés que par l'éditeur lui-même, dans son propre iframe. Chacun est ajouté à cette ligne par le lot qui le crée. |
| Commandes nouvelles | `zellige/screens/create`, `zellige/screens/save`, `zellige/screens/delete`, `zellige/home/save`, `zellige/settings/save`, `zellige/catalog/subscribe`, `zellige/proposal/get`, `zellige/suggestions/subscribe`, `zellige/suggestions/ignore`, `zellige/suggestions/restore`, `zellige/panels/ping`, `zellige/panels/subscribe`, `zellige/panels/rename`, `zellige/panels/forget`, `zellige/accounts/summary` |
| Commandes qui restent | `zellige/layout/subscribe`, `zellige/layout/save`, `zellige/rooms/subscribe`, `zellige/icons/get` |
| Clés de stockage | `zellige.layout`, version 1.2 (était 1.1) ; `zellige.editor`, version 1.1 (nouvelle) |
| Clés sur le panneau | `zellige.wall.screen` (inchangée) ; `zellige.wall.panel` (identifiant tiré au hasard) |
| Clés de la table des domaines | `template`, `sizes` (inchangées) ; `find` (`device`, `hand`, `area`) et `proposed` (une taille) |
| Champs nouveaux du document | `rev` (écran, `home`, `settings`), `remind_lights` et `home` (écran) |
| Champs des commandes d'écriture | `base_rev` (le `rev` lu, dans chaque écriture), `screen`, `home`, `settings` (l'objet écrit), `screen_id` (`screens/delete`) |
| Champs de ce que le serveur rend | `id` et `rev` (`screens/create`), `rev` (les autres écritures), `unreadable` (événement de `layout/subscribe` : `{ screens: { <id>: n }, home: n }`), `has_non_admin` (`accounts/summary`) |
| Clé de traduction d'erreur | `exceptions.storage_too_new` (fichier des écrans écrit par une version plus récente de Zellige) ; avec `frontend_missing` et `storage_invalid` |
| Codes d'erreur | `conflict`, `name_taken`, `invalid_screen`, `invalid_home`, `invalid_settings`, `not_found`, `empty_area`, `limit_reached` ; avec les anciens `unauthorized`, `invalid_layout`, `invalid_format`, `not_loaded` |
| Préfixes de texte | `editor_` pour les textes de l'éditeur dans `config_panel` (le mur garde `wall_`) |
| Valeurs du catalogue et de la proposition | `why` : `hand`, `config`, `hidden`, `secondary`, `no_area` ; `slot` : `temperature`, `humidity`, `third` ; `history` : `complete`, `partial`, `none` ; champs de la proposition : `screen`, `unplaced`, `reasons` (`ref`, `code`, `count`), `history`, `summary` (`devices`, `pages`, `by_domain`) |
| Codes de raison d'une proposition | `adjusted_often`, `state_glance`, `toggle_only`, `domain_shape`, `large_limit`, `scene`, `lights_off` |
| États d'écriture | `saving`, `saved`, `failed`, `conflict`, `offline` |

## Ce qui n'est pas figé

- Le contenu de la liste de couleurs proposée (question ouverte de `decisions.md`) : ce sont des valeurs, pas des noms. Les identifiants de couleur vont au catalogue de textes et ne s'écrivent jamais dans le document, qui garde la valeur `#RRGGBB`.
- Les seuils de `sizing.py` (8 réglages, 30 jours, deux grands) et le délai « en ligne » de 120 s.
