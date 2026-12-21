# Données du socle

Le socle ne stocke rien lui-même. Il manipule cinq choses.

## Entrée de configuration

| Champ | Valeur |
| --- | --- |
| `title` | `Zellige` |
| `data` | vide |
| `options` | vide |
| `version` | `1` |

- **Une seule** : `single_config_entry` dans le manifeste (FR-002).
- **États** :

| État | Quand | Barre latérale |
| --- | --- | --- |
| chargée | l'interface est présente | l'entrée « Zellige » est visible des administrateurs |
| en échec | l'interface est absente ou vide | aucune entrée ; message traduit dans la page des intégrations |
| déchargée | désactivée, ou pendant un rechargement | aucune entrée |
| supprimée | l'administrateur l'a retirée | aucune entrée, aucune donnée |

## Onglet

Il n'existe que tant que l'entrée est chargée. Ses champs sont dans [contracts/panel.md](./contracts/panel.md).

## Paquet de l'interface

| Champ | Règle |
| --- | --- |
| fichier d'entrée | `static/panel/zellige-panel.js`, présent et non vide |
| copies compressées | `.gz` et `.br` à côté |
| empreinte | 16 premiers caractères du SHA-256 du fichier d'entrée |
| poids | sous le budget de [contracts/checks.md](./contracts/checks.md) |

Le chemin statique s'enregistre une fois par démarrage et ne se retire pas (A-27). Ce fait tient dans `hass.data`, sous une clé typée ; c'est la seule chose qui survit au déchargement, et elle disparaît au redémarrage.

## Textes

Un fichier par langue, `en.json` et `fr.json`, aux clés identiques. L'anglais sert de repli pour toute autre langue.

## Images de marque

Huit fichiers PNG à fond transparent, dans `custom_components/zellige/brand/` (C-12, C-13) :

| Fichier | Taille | Double densité (`@2x`) |
| --- | --- | --- |
| `icon.png`, `dark_icon.png` | 256 × 256 px | 512 × 512 px |
| `logo.png`, `dark_logo.png` | petit côté de 128 px | petit côté de 256 px |

Elles sont provisoires : un carreau simple aux couleurs de Citron, sans aucun élément de la marque Home Assistant. L'image définitive se dessine avec le mainteneur avant la première version publiée.

## Versions

| Où | Valeur |
| --- | --- |
| `manifest.json`, `version` | `0.0.0` dans le dépôt |
| Version minimale de Home Assistant : `hacs.json`, `pyproject.toml`, README | `2026.12.3`, identique partout (FR-020) |
