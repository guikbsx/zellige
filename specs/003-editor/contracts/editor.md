# La page de l'éditeur

L'éditeur est l'onglet « Zellige » du socle. Rien de ce qui suit ne change son adresse, son nom ni son script : un administrateur qui avait l'onglet vide le retrouve rempli.

## Ce que le backend enregistre

Inchangé ([socle](../../001-foundation/contracts/panel.md)) : `frontend_url_path` `zellige`, `webcomponent_name` `zellige-panel`, `module_url` `/api/zellige/static/panel/zellige-panel.js?v=<empreinte>`, `embed_iframe` `true`, `require_admin` `true`, titre et icône de la barre latérale. L'éditeur est un iframe écrit en Lit, comme le mur (research.md, R1).

## Ce que l'éditeur reçoit

Les propriétés `hass`, `narrow`, `route` et `panel` posées par Home Assistant (B-02, B-14). Il lit de `hass` : `states`, `language`, `locale`, `connected`, `connection`, `user`, `formatEntityState`, `formatEntityAttributeValue`, `formatEntityName`, `callWS`, `loadBackendTranslation`, `localize`, `themes.darkMode`. Il n'appelle **jamais** `callService` : c'est ce qui rend FR-002 et SC-005 vrais par construction, et un test le garde (voir [plan.md](../plan.md)).

`narrow` ne décide pas de la disposition : la largeur de l'iframe la décide (FR-054).

## Ce que l'éditeur lit

| Source | Pour |
| --- | --- |
| `zellige/layout/subscribe` | les écrans, leurs `rev`, les carreaux illisibles |
| `zellige/rooms/subscribe` | l'aperçu, qui dessine ce que dessine le mur |
| `zellige/catalog/subscribe` | les pièces, les appareils, les capteurs de l'en-tête |
| `zellige/suggestions/subscribe` | les suggestions et celles qu'on a retenues |
| `zellige/panels/subscribe` | les panneaux et leur présence |
| `zellige/icons/get` | les tracés d'icônes du style de Home Assistant |
| `hass.states` | l'état réel des appareils dans l'aperçu |

Les abonnements prennent fin avec l'élément (B-19) ; ils ne se rétablissent pas d'eux-mêmes à la reconnexion, l'éditeur les reprend et revient à l'état réel (FR-008).

## Ce que l'éditeur écrit

Uniquement par les commandes de [websocket.md](./websocket.md), toutes avec `base_rev` ; jamais `zellige/layout/save`. Rien dans `localStorage` ni sur Internet (FR-058).

## Chargement

Un seul fichier de script (B-09, pas de morceaux chargés à la demande) et ses polices, sous `/api/zellige/static/panel/`. La cible de compilation de l'éditeur est Chrome 100, Safari 15.4 et Firefox 98 (research.md, R4) : la version de Chrome 67 du mur ne s'applique pas à lui. Le script répond au budget de poids de [checks.md](../../001-foundation/contracts/checks.md) (research.md, R3).

## Navigation

Les vues de l'éditeur (liste, écran, réglages de l'installation, panneaux) ne portent pas d'adresse propre : la navigation d'un iframe dans Home Assistant n'est pas documentée (B-24). Le bouton « Retour » est celui de l'éditeur ; recharger la page ramène à la liste, sans perte (chaque geste est déjà enregistré). Le seul appel vers la fenêtre parente est l'ouverture de « Voir sur le panneau », dans `shared/src/parent.ts`, avec un repli.

## Mode clair et sombre

L'éditeur est sombre si `hass.themes.darkMode === true`, clair sinon (B-29). La lecture est dans une seule fonction de `shared/src/theme/ha-mode.ts`, avec son test et son repli (clair) : c'est la source non documentée de la décision 10 du plan. Elle ne change pas le mode de l'aperçu, qui est celui de l'écran ou de l'interrupteur « Clair / Sombre ».

## Ce que l'éditeur ne fait pas

- Il ne commande aucun appareil, ni dans l'aperçu ni ailleurs.
- Il ne crée aucun compte et ne change aucun compte.
- Il ne lit pas les registres de Home Assistant dans le navigateur (`hass.entities`, `hass.devices`, `hass.areas`) : ce n'est pas documenté. Le catalogue vient du serveur.
- Il ne construit pas sur `ha-*`, `--ha-*`, `--mdc-*` (B-22, B-23).
