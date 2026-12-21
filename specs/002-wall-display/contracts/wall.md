# La page du mur

## Ce que le backend enregistre

| Option | Valeur | Règle |
| --- | --- | --- |
| `frontend_url_path` | `zellige_wall` | A-29 |
| `webcomponent_name` | `zellige-wall` | B-01, B-06 |
| `module_url` | `/api/zellige/static/wall/zellige-wall.js?v=<empreinte>` | A-28, B-08 |
| `sidebar_title`, `sidebar_icon` | aucun : la page n'est pas dans la barre latérale | FR-025, [research.md](../research.md) R1 |
| `embed_iframe` | `true` | B-04 |
| `require_admin` | `false` | FR-025 |
| `handle_safe_area` | `false` : Home Assistant garde les marges | A-30, B-28 |
| `config` | `{ "version": "<version>" }` | |

Les deux panneaux se retirent au déchargement (A-13). L'interface absente bloque la mise en place, comme au socle.

## Ce que le mur reçoit

Les propriétés `hass`, `narrow`, `route` et `panel` que Home Assistant pose sur l'élément (B-02, B-14). Le mur lit de `hass` : `states`, `language`, `locale`, `connected`, `connection`, `user`, `formatEntityState`, `formatEntityAttributeValue`, `formatEntityName`, `callService`, `callWS`, `loadBackendTranslation`, `localize`. Il ne lit pas `themes` : le mode vient de l'écran, et `auto` de `sun.sun`.

## Diagnostic

Le diagnostic du socle s'étend :

```json
{
  "version": "0.0.0",
  "frontend": { "fingerprint": "0123456789abcdef", "wall_fingerprint": "fedcba9876543210" },
  "storage": { "version": "1.1", "screens": 2 }
}
```

Les empreintes et le nombre d'écrans valent `null` quand l'entrée n'est pas chargée. Aucun nom d'écran, de pièce ni d'entité (A-37).

## Ce que le mur ne fait pas

- Il ne charge rien d'Internet (B-33, FR-037).
- Il n'écrit rien dans Home Assistant, hors les actions sur les appareils (FR-027) : l'écran choisi reste dans le navigateur du panneau.
- Il n'ouvre pas la barre latérale et ne navigue pas ailleurs.
