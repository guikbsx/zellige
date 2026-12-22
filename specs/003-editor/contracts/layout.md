# Le document des écrans : ce qui change, et la migration

Le document est celui de la [spécification 002](../../002-wall-display/data-model.md). Les ajouts sont décrits dans [data-model.md](../data-model.md) ; ce fichier dit comment ils entrent dans le code et comment un fichier de la version 1.1 devient un fichier de la version 1.2.

## Version

| | Avant | Après |
| --- | --- | --- |
| Clé | `zellige.layout` | inchangée |
| `STORAGE_VERSION` | 1 | 1 |
| `STORAGE_MINOR_VERSION` | 1 | 2 |

Une version mineure suffit : tout ce qui s'ajoute est facultatif et a une valeur par défaut. Une version majeure serait réservée à un changement de forme que le nouveau code ne saurait plus lire sans l'avoir converti.

## La migration 1.1 vers 1.2

Le `Store` est une sous-classe qui redéfinit `_async_migrate_func(old_major, old_minor, old_data)`, la façon qu'a Home Assistant de migrer un fichier (le socle de la méthode lève `NotImplementedError`, que Home Assistant tolère pour une même version majeure et qui laisse alors le fichier tel quel : sans la sous-classe, le fichier serait relu sans que personne ne pose les `rev`). Home Assistant réécrit le fichier migré dès la première lecture.

Pour un fichier dont la version mineure est 1 :

1. `rev` = 1 sur chaque écran, sur `home` et sur `settings` ;
2. `remind_lights` = `true` sur chaque écran ;
3. rien d'autre : `home` d'un écran reste absent (il vaut `null`).

La migration ne lit pas le schéma, ne supprime rien et ne rejette rien : un carreau illisible reste illisible, il est écarté au chargement comme avant et compté dans `unreadable`.

### Tests

| Test | Ce qu'il montre |
| --- | --- |
| un fichier 1.1 d'écrans d'exemple, tel que la version publiée l'écrit | il se charge, devient 1.2, ses écrans sont inchangés et portent `rev` 1 |
| le même fichier rechargé | rien ne change, `rev` reste 1 (la migration est idempotente) |
| un fichier 1.1 avec un carreau illisible | il se charge, `unreadable` le compte, le fichier migré le contient encore tant que l'objet n'est pas réécrit |
| un fichier d'une version majeure plus grande | Zellige refuse de démarrer avec une erreur claire, sans rien écrire |
| un fichier 1.2 | se charge sans migration |

Le fichier 1.1 de référence est ajouté aux données de test **avant** le premier changement du schéma : c'est lui qui prouve qu'une installation déjà faite survit (principe VI).

## Retour en arrière

Le code de Zellige 1.1 refuse un document qui porte un champ qu'il ne connaît pas : revenir à une version de Zellige antérieure à l'éditeur, une fois le fichier migré, n'est pas pris en charge. Le chemin est une sauvegarde de Home Assistant. La page du dépôt le dit (lot « Vérification et finitions »).

## Le schéma

`layout.py` garde un seul schéma pour la lecture et l'écriture (A-20). Il gagne :

- écran : `rev` (`Optional`, entier ≥ 1, défaut 1), `remind_lights` (`Optional`, booléen, défaut `true`), `home` (`Optional`, `None` ou la forme de `home` sans `rev`, défaut `None`) ;
- `home` et `settings` : `rev`.

Les commandes d'écriture ajoutent des vérifications que la lecture ne fait pas, pour ne pas écarter à la lecture ce qu'un autre outil aurait écrit :

| Vérification | Où | Erreur |
| --- | --- | --- |
| nom unique | `screens/create`, `screens/save` | `name_taken` |
| une entité une fois sur les pages de l'écran | `screens/save`, `screens/create` | `invalid_screen` |
| `id` et `rev` refusés à la création | `screens/create` | `invalid_screen` |
| `screen_id` d'un carreau désigne un écran qui existera après l'écriture | `screens/save`, `home/save` | `invalid_screen`, `invalid_home` |
| une page propre n'a pas plus de douze places | `screens/save` | `invalid_screen` |

Une écriture de l'éditeur est refusée à la première erreur, avec son chemin, comme `layout/save` : elle n'écarte jamais un carreau en silence, contrairement à la lecture. L'éditeur n'en construit pas d'invalide : ce qu'il envoie vient de ce qu'il a lu, où le chargement a déjà écarté les carreaux illisibles.

## Ce que le diagnostic dit

```json
{
  "version": "0.0.0",
  "frontend": { "fingerprint": "…", "wall_fingerprint": "…" },
  "storage": { "version": "1.2", "screens": 2 },
  "editor": { "panels": 1 }
}
```

Toujours des nombres et des versions, jamais un nom d'écran, de pièce, d'entité ou de panneau (A-37).
