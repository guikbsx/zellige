# Research

## R1. Une version mineure, pas majeure

- **Decision** : `zellige.layout` passe de 1.3 à 1.4.
- **Rationale** : devant une mineure plus récente, `Store` appelle la migration ancienne, qui garde le contenu et réécrit l'en-tête ; une majeure plus récente est refusée (`homeassistant/helpers/storage.py`, `_async_load_data`, lu dans la version installée).
- **Alternatives** : 2.0, qui ferait refuser le fichier par la 0.3.0 même sans rien de nouveau.

## R2. Convertir les pages « Maison » dans la migration, les cases « Tout éteindre » à la lecture

- **Decision** : la migration écrit une fois les pages retouchées comme des écrans (avec une copie du fichier d'avant). `area_id` et les cases « Tout éteindre » sont convertis à la lecture et à chaque écriture.
- **Rationale** : la première conversion change la liste des écrans, qui doit être stable (un panneau peut en choisir un) ; la seconde doit aussi valoir pour un éditeur 0.3.0 resté ouvert.
- **Alternatives** : tout à la lecture (identifiants recalculés à chaque démarrage) ; tout dans la migration (un client ancien réécrirait des cases « Tout éteindre »).

## R3. Les rangées par défaut ne s'écrivent pas

- **Decision** : `actions` absent ou `null` = la rangée par défaut, calculée par l'interface.
- **Rationale** : « un écran qui a des lumières » change avec la maison ; un document 0.3.0 reste lisible par la 0.3.0 tant que personne n'a réglé de rangée.

## R4. L'ordre des pièces et la température

- **Decision** : `area_registry.async_list_areas()` donne l'ordre choisi par la personne ; `AreaEntry.temperature_entity_id` d'abord, sinon le premier capteur de température de la pièce par nom.
- **Rationale** : vérifié dans le code installé (`async_reorder`, `temperature_entity_id`).

## R5. Appareils recommandés

- **Decision** : le niveau 1 « device » de la règle 7 (`catalog.py`), le même que la proposition, plus les autres lumières de chaque appareil (entités secondaires, sans catégorie et non masquées) : la rangée « Tout éteindre » les atteint, « Maison » les montre. L'historique (`usage.py`) ne sert qu'à choisir les autres appareils (prises, ventilateurs…), et n'est relu qu'une fois par jour. La proposition et les suggestions ne changent pas.
- **Alternatives** : classer tout par usage, ce qui ferait bouger les cases de « Maison » d'un jour à l'autre (constitution II).

## R6. Le message au mur

- **Decision** : un abonnement `panels/follow`, comme les écrans et la luminosité : le mur apprend « supprimé » ou « dissocié » tout de suite, et à son retour s'il était éteint.
- **Alternatives** : la réponse au signal toutes les 30 s, trop lente pour SC-004.

## R7. Les boutons à sens risqué

- **Decision** : la rangée n'admet que `scene`, `script`, `automation`, `button` et `input_button` ; un bouton de classe `restart` ou `update` est refusé, comme le mur le traite déjà (`templates/action.ts`).
- **Limite** : Zellige ne lit pas ce que fait un script ; c'est la personne qui le choisit, comme pour une case.

## R8. Les jauges d'après les capacités

- **Decision** : un gabarit a une jauge dès que l'appareil déclare qu'on peut le régler, même sans niveau connu. `shapes.ts` pose la question au gabarit : le mur et l'éditeur répondent la même chose.
- **Rationale** : vérifié dans le code installé (2026.12.3). Éteint, un lecteur ne donne aucun attribut d'état, donc pas de volume (`components/media_player/entity.py`) ; un thermostat ou un chauffe-eau peut donner une consigne vide ; un humidificateur omet la sienne, et la régler ne demande aucune fonction déclarée (`components/humidifier/services.py`). `supported_features` est toujours donné (`helpers/entity.py`).
- **Limite** : un appareil qui retire une fonction de `supported_features` quand il est éteint perd la forme tant qu'il l'est ; la forme qu'une case a déjà reste dans le choix.
