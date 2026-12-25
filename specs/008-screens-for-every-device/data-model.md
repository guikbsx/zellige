# Data model : ce que la 0.6.0 ajoute

Document `zellige.layout`, version 1.4 vers **1.5** (version majeure inchangée), par migration testée avec des données 1.4. Tout champ nouveau a une valeur par défaut ; rien n'est retiré.

## Screen

| Champ | Type | Défaut | Règle |
|---|---|---|---|
| `actions` | inchangé | inchangé | Les capsules de lumières, scènes et scripts, comme aujourd'hui. |
| `bar.order` | liste de `people`, `lights`, `scenes` | cet ordre | Chaque valeur une fois au plus ; une absente passe à la fin. |
| `bar.events_off` | liste de `doorbell`, `timer`, `opening` | vide | Les urgences ne s'y écrivent pas. |
| `bar.shutoff` | entité `valve` ou rien | rien | Proposée sur l'alerte de fuite ou de gaz ; fermeture seulement. |
| `header` | inchangé (`temperature`, `humidity`, `third`) | inchangé | Les trois places servent aux trois infos choisies, dans cet ordre. Changement visible : une humidité choisie s'affiche désormais toujours, plus seulement hors de la normale. |

## Tile

Nouvelle sorte `energy`, sans entité : `what` et ses tailles (figés avec la vague 9).

| `what` | Tailles |
|---|---|
| `house` | `small`, `medium`, `large` |
| `solar`, `grid`, `today`, `gas`, `water` | `small`, `medium` |
| `battery` | `small`, `medium`, `tall` |

## Settings

| Champ | Valeurs | Défaut |
|---|---|---|
| `energy_view` | `a`, `b`, `c` | `a` |

## Table des domaines

Ajouts : `sensor` (gabarit `measure`), `binary_sensor` (`detector`), `counter` (`value`), `update` (`update`) ; tous `find: hand`, petite et large. Les gabarits nouveaux sont des noms définitifs une fois publiés.

## Lu, jamais enregistré

- Évènement du moment : sorte, urgence, entité, pièce, début, fin prévue.
- Personne : nom, où elle est, depuis quand.
- Appareils rattachés : voir [contracts/wall.md](./contracts/wall.md).
