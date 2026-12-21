# Entre le backend et l'interface

## Enregistrement du panneau

`panel.py` appelle `panel_custom.async_register_panel` avec :

| Paramètre | Valeur |
| --- | --- |
| `frontend_url_path` | `zellige` |
| `webcomponent_name` | `zellige-panel` |
| `module_url` | `/api/zellige/static/panel/zellige-panel.js?v=<empreinte>` |
| `sidebar_title` | `Zellige` |
| `sidebar_icon` | `mdi:view-grid` |
| `embed_iframe` | `true` |
| `require_admin` | `true` |
| `config` | `{"version": "<version du manifeste>"}` |

L'empreinte est faite des 16 premiers caractères du SHA-256 du fichier d'entrée. `handle_safe_area` n'est pas demandé : Home Assistant garde ses marges de sécurité.

Au déchargement, `frontend.async_remove_panel(hass, "zellige")`.

## Ce que l'élément reçoit

Home Assistant pose ces propriétés sur `zellige-panel` (B-02) :

| Propriété | Usage dans le socle |
| --- | --- |
| `hass` | `language`, `localize`, `loadBackendTranslation`, `themes.darkMode` |
| `narrow` | afficher ou non le bouton de la barre latérale |
| `panel` | `panel.config.version` |
| `route` | aucun |

`hass` peut arriver après l'élément, et chacun de ses champs peut manquer. L'élément s'affiche quand même : en clair, en anglais, et avec un tiret à la place d'une valeur absente.

## Ce que l'élément émet

`hass-toggle-menu`, quand on appuie sur le bouton de la barre latérale. Home Assistant le transmet hors de l'iframe.

## Textes

| Section de `translations/<langue>.json` | Contenu |
| --- | --- |
| `config.step.user` | le titre et la phrase de l'étape de confirmation |
| `config_panel` | les textes du panneau |
| `exceptions.frontend_missing` | l'interface est absente : réinstaller Zellige, puis redémarrer |

Le refus d'une seconde entrée est un texte de Home Assistant, déjà traduit. `en.json` et `fr.json` ont exactement les mêmes clés.

## Diagnostic

L'affichage mural l'étend : voir [sa page](../../002-wall-display/contracts/wall.md).

```json
{
  "version": "0.0.0",
  "frontend": { "fingerprint": "0123456789abcdef" }
}
```

`fingerprint` vaut `null` quand l'entrée n'est pas chargée, par exemple quand l'interface est absente : le diagnostic se télécharge quand même.

Home Assistant ajoute autour ses propres informations sur l'installation. Zellige n'y met rien de plus.
