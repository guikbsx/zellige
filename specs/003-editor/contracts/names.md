# Les noms qui deviennent définitifs

Ils s'ajoutent à ceux du [socle](../../001-foundation/contracts/names.md) et de l'[affichage mural](../../002-wall-display/contracts/names.md). Une fois publiés, ils ne changent plus (constitution, principe VI). Un lot qui crée un nom l'ajoute ici dans la même pull request.

| Nom | Valeur |
| --- | --- |
| Adresse de l'éditeur, élément, script | inchangés : `/zellige`, `zellige-panel`, `/api/zellige/static/panel/zellige-panel.js` |
| Adresse du mur sur un écran donné | `/zellige_wall/<id de l'écran>` : ouvre le mur sur cet écran sans toucher à ce que le panneau a retenu, et sans se signaler comme un panneau |
| Repli de l'adresse du mur sur un écran donné | `/zellige_wall?screen=<id de l'écran>` : le même effet, lu dans la requête de l'adresse. Le mur lit déjà les deux ; **l'essai du lot 4 (T054) garde l'une des deux lignes** et le lot 7 écrit celle-là |
| Éléments partagés par le mur et l'éditeur | `zellige-tile` (déjà au mur), `zellige-page` (en-tête, grille et points de pages d'un écran) |
| Éléments internes de l'éditeur | préfixe `zellige-ed-` ; ils ne sont appelés que par l'éditeur lui-même, dans son propre iframe. Chacun est ajouté à cette ligne par le lot qui le crée. Lot 5 : `zellige-ed-list` (la liste des écrans), `zellige-ed-preview` (une page d'un écran, en lecture seule), `zellige-ed-status` (l'indicateur d'enregistrement), `zellige-ed-soon` (ce que montre une route dont le lot n'est pas arrivé). Lot 10 : `zellige-ed-installation` (la page des réglages de l'installation, route `settings`) |
| Événements internes de l'éditeur | `zellige-ed-go` (une vue demande à l'éditeur d'en montrer une autre ; `detail` est la route) et `zellige-ed-retry` (« Réessayer »). Ils montent jusqu'à l'élément `zellige-panel`, sans sortir de l'iframe. |
| Éléments de la création d'un écran (lot 6) | `zellige-ed-create` (la route `create` : tient le brouillon), `zellige-ed-new-screen` (la fenêtre « Nouvel écran »), `zellige-ed-proposal` (la proposition d'une pièce) |
| Événements de la création d'un écran (lot 6) | `zellige-ed-new-generate` (`detail` : `{ areaId, mode }`), `zellige-ed-new-cancel`, `zellige-ed-proposal-validate`, `zellige-ed-proposal-cancel`. Ils ne montent pas : seul l'élément parent les écoute. |
| Routes de l'éditeur | `list`, `create`, `screen` (avec `id`), `settings`, `panels`, `suggestions` (avec `id`). Elles ne portent pas d'adresse : recharger la page ramène à `list` (contracts/editor.md). |
| Commandes nouvelles | `zellige/screens/create`, `zellige/screens/save`, `zellige/screens/delete`, `zellige/home/save`, `zellige/settings/save`, `zellige/catalog/subscribe`, `zellige/proposal/get`, `zellige/suggestions/subscribe`, `zellige/suggestions/ignore`, `zellige/suggestions/restore`, `zellige/panels/ping`, `zellige/panels/subscribe`, `zellige/panels/rename`, `zellige/panels/forget`, `zellige/accounts/summary` |
| Commandes qui restent | `zellige/layout/subscribe`, `zellige/layout/save`, `zellige/rooms/subscribe`, `zellige/icons/get` |
| Clés de stockage | `zellige.layout`, version 1.2 (était 1.1) ; `zellige.editor`, version 1.1 (nouvelle) |
| Clés sur le panneau | `zellige.wall.screen` (inchangée) ; `zellige.wall.panel` (identifiant tiré au hasard) |
| Lot 12 : éléments internes | `zellige-ed-panels` (la page « Brancher un panneau »), `zellige-ed-presence` (l'état des panneaux d'un écran ou d'un panneau : « En ligne », « Hors ligne depuis … », « Aucun panneau ») |
| Lot 12 : le fichier des panneaux | `zellige.editor`, version 1.1 : `panels` (liste de `{ id, number, name, screen_id, seen_at }`), `next_number` (le numéro du prochain panneau, jamais réutilisé) et `suggestions` (lot 13) |
| Lot 12 : ce que le serveur rend pour les panneaux | `now` et `panels` (événement de `panels/subscribe`) ; dans les diagnostics, `storage.editor` : `{ version, panels }` |
| Lot 12 : textes | `editor_panels_*` (la page, l'état d'un panneau et son âge) ; `editor_list_panels_*` (la section de la liste) |
| Clés de la table des domaines | `template`, `sizes` (inchangées) ; `find` (`device`, `hand`, `area`) et `proposed` (une taille) |
| Champs nouveaux du document | `rev` (écran, `home`, `settings`), `remind_lights` et `home` (écran) |
| Champs des commandes d'écriture | `base_rev` (le `rev` lu, dans chaque écriture), `screen`, `home`, `settings` (l'objet écrit), `screen_id` (`screens/delete`) |
| Champs de ce que le serveur rend | `id` et `rev` (`screens/create`), `rev` (les autres écritures), `unreadable` (événement de `layout/subscribe` : `{ screens: { <id>: n }, home: n }`), `has_non_admin` (`accounts/summary`) |
| Clé de traduction d'erreur | `exceptions.storage_too_new` (fichier des écrans écrit par une version plus récente de Zellige) ; avec `frontend_missing` et `storage_invalid` |
| Codes d'erreur | `conflict`, `name_taken`, `invalid_screen`, `invalid_home`, `invalid_settings`, `not_found`, `empty_area`, `limit_reached` ; avec les anciens `unauthorized`, `invalid_layout`, `invalid_format`, `not_loaded` |
| Préfixes de texte | `editor_` pour les textes de l'éditeur dans `config_panel` (le mur garde `wall_`), puis `common_`, `error_`, `list_` et ce que chaque lot ajoute (`editor_common_*`, `editor_error_*`, `editor_list_*`) ; lot 10 : `editor_install_*`. Les six textes de l'onglet vide du socle (`title`, `installed`, `menu`, `version`, `browser`, `size`) sont retirés : `editor_common_menu`, `_version`, `_browser` et `_size` les remplacent |
| Valeurs du catalogue et de la proposition | `why` : `hand`, `config`, `hidden`, `secondary`, `no_area` ; `slot` : `temperature`, `humidity`, `third` ; `history` : `complete`, `partial`, `none` ; champs de la proposition : `screen`, `unplaced`, `reasons` (`ref`, `code`, `count`), `history`, `summary` (`devices`, `pages`, `by_domain`) |
| Codes de raison d'une proposition | `adjusted_often`, `state_glance`, `toggle_only`, `domain_shape`, `large_limit`, `scene`, `lights_off` |
| Préfixes de texte de la création (lot 6) | `editor_create_*` (la fenêtre, la proposition, la confirmation en quittant) et `editor_reason_*` (une phrase par code de raison, jamais un texte du serveur) |
| États d'écriture | `saving`, `saved`, `failed`, `conflict`, `offline` |

## Ce qui n'est pas figé

- Le contenu de la liste de couleurs proposée (question ouverte de `decisions.md`) : ce sont des valeurs, pas des noms. Les identifiants de couleur vont au catalogue de textes et ne s'écrivent jamais dans le document, qui garde la valeur `#RRGGBB`. Lot 10 : les huit identifiants provisoires (`yellow`, `amber`, `coral`, `rose`, `violet`, `blue`, `teal`, `green`, dans `frontend/shared/src/theme/palette.ts`, et les textes `editor_install_color_*`) changent avec la liste, tant que T126 n'est pas tranchée.
- Les seuils de `sizing.py` (8 réglages, 30 jours, deux grands) et le délai « en ligne » de 120 s.
