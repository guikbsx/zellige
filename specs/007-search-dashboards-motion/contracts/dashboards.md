# Contrat : carte, stratégie, tableaux

## Noms définitifs

Une fois publiés, ils ne changent plus : des tableaux enregistrés les portent.

| Nom | Quoi |
| --- | --- |
| `custom:zellige-card`, élément `zellige-card` | la carte |
| `custom:zellige`, élément `ll-strategy-dashboard-zellige` | la stratégie |
| élément `zellige-card-strategy-editor` | le choix de l'écran |
| `screen` | la clé de configuration des deux : identifiant d'écran, `_home` pour « Maison » |
| `/api/zellige/static/card/zellige-card.js` | le chargeur |

## La carte

```yaml
type: custom:zellige-card
screen: salon
```

- `setConfig` refuse une configuration sans `screen` par une erreur dite dans la langue du navigateur.
- `hass` est passé à `zellige-wall` tel quel.
- Dans une vue `panel`, elle prend toute la hauteur sous la barre de Home Assistant ; ailleurs, la largeur, à la forme de la page de l'écran (un carré pour le format carré, 480 × 822 en portrait ; un écran adaptatif prend 4 × 3).
- Le mur y est dans son mode « carte » (research.md, R8). Les textes du mur y sont lus dans `hass.localize` : quand plusieurs cartes les demandent en même temps, Home Assistant répond à toutes sauf la première avant de les avoir.
- Écran inconnu : « Cet écran n'existe plus ».
- `getCardSize()` rend 8.

## La stratégie

```yaml
strategy:
  type: custom:zellige
  screen: salon
```

`generate({ screen })` rend `{ views: [{ type: "panel", cards: [{ type: "custom:zellige-card", screen }] }] }`.

## Le chargement

- `card.py` : `add_extra_js_url(hass, ".../zellige-card.js?v=<empreinte>&wall=<empreinte du mur>")` dans `async_setup_entry`, `remove_extra_js_url` au déchargement. L'empreinte se calcule hors de la boucle d'événements (A-31).
- Le chargeur tient en un script, sans morceau à la demande autre que le paquet du mur, importé avec son empreinte (B-08, B-09). Budget : 5 ko gzip.

## Les commandes de Home Assistant (non documentées)

Appelées par le seul `shared/src/dashboards.ts`.

| Commande | Pour |
| --- | --- |
| `lovelace/dashboards/list` | trouver les tableaux |
| `lovelace/config` (`url_path`) | savoir quel écran un tableau montre |
| `lovelace/dashboards/create` | « Créer » |
| `lovelace/config/save` | y mettre la carte |
| `lovelace/dashboards/delete` | la suppression proposée, ou défaire une création à moitié |

Toute erreur : la création dit la phrase de repli ; la lecture ne montre pas de pastille. Aucune erreur technique n'est affichée (003, FR-057). Une suppression refusée après celle de l'écran ne dit rien : le tableau reste, et dit « Cet écran n'existe plus ».

Les tableaux sont lus à l'ouverture de l'éditeur, à l'arrivée sur la liste, « Maison » ou les réglages d'un écran, au retour sur la page du navigateur, à la question de la suppression et après une création. Ne sont jamais supprimés avec un écran : un tableau où autre chose a été ajouté, un tableau écrit dans un fichier (mode `yaml`) et le tableau par défaut `lovelace`.

## Ouvrir

« Ouvrir » mène à `/<url_path>`, « Le gérer dans Home Assistant » à `/config/lovelace/dashboards`, dans la fenêtre qui entoure l'iframe (`window.parent.location`, `shared/src/parent.ts`) ; à défaut, dans une nouvelle fenêtre.
