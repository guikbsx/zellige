# Quickstart

Prérequis : `script/setup`.

## Fondations

```sh
script/check            # tout : Ruff, tests, interface (poids compris), workflows, hassfest
uv run --locked pytest tests/test_upgrade.py tests/test_websocket_home.py tests/test_websocket_panels.py
```

Attendu : le fichier `tests/data/layout_1_3.json`, écrit par la 0.3.0, est migré sans rien perdre ; la copie d'avant est là ; une deuxième migration ne change rien.

## Mur, Éditeur, Vérification

Dans un Home Assistant de développement (`script/develop`, puis `script/examples`), sur un port à soi :

1. Partir d'un fichier 0.3.0 (voir `tests/data/layout_1_3.json`), redémarrer : les écrans « Ma maison » apparaissent, les rangées portent « Tout éteindre ».
2. Ouvrir « Maison » sur 480 × 480 puis 800 × 1280 (scénarios des histoires 3 et 4).
3. Créer un écran de deux pièces et un sans pièce (histoire 5).
4. Supprimer puis dissocier un panneau branché (histoire 8).
