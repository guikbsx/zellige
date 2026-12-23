# Research

Vérifié dans Home Assistant 2026.12.3 et son interface 20261125.7 installés, et dans la documentation aux commits de [sources.md](../../docs/home-assistant/sources.md). « Lu » veut dire lu dans le code, pas essayé : ce qui reste à essayer est dit.

## R1. Filtrer dans le navigateur, à partir du catalogue

- **Decision** : le serveur ajoute au catalogue ce qui manque (étages, étiquettes, intégrations, classe d'appareil) ; tout le filtrage se fait dans l'éditeur, avec la comparaison de `shared/src/search.ts` (`fold` ; le texte de chaque ligne est préparé une fois, pas à chaque lettre). L'état (disponible ou non) se lit dans `hass.states`.
- **Rationale** : l'éditeur ne lit pas `hass.entities`, `hass.devices` ni `hass.areas` (003, R9). Quelques centaines de lignes se filtrent sans index.
- **Alternatives** : filtrer au serveur (un aller-retour par lettre) ; une bibliothèque de recherche floue (nouvelle dépendance).

## R2. Ce qui manque au catalogue

| Donnée | Où | Note |
| --- | --- | --- |
| Étages | `floor_registry.async_list_floors()`, `AreaEntry.floor_id` | L'ordre du registre est celui que la personne a choisi. Écouter `EVENT_FLOOR_REGISTRY_UPDATED`. |
| Étiquettes | `label_registry.async_list_labels()` ; `RegistryEntry.labels` et `DeviceEntry.labels` | Couleur : un nom de couleur du thème ou un code ; l'éditeur, dans son iframe, tient une petite table des noms, et ne met pas de point pour un nom inconnu. Écouter `EVENT_LABEL_REGISTRY_UPDATED`. |
| Intégration | `RegistryEntry.platform` ; nom par `loader.async_get_loaded_integration`, sinon l'identifiant | Une entité sans entrée au registre n'en a pas. |
| Classe d'appareil | `device_class` de l'entrée, sinon celle d'origine, sinon celle de l'état | Le nom affiché vient des traductions de Home Assistant (`entity_component`), sinon l'identifiant. Vérifié au lot 2 dans un Home Assistant de développement. |
| Masquage | déjà là : `why = "hidden"` | |
| Catégorie | les entités de diagnostic ne sont jamais envoyées ; « configuration » est déjà dite par `why` | Aucun filtre par catégorie n'est demandé. |

`rooms.async_listen` n'écoute que pièces, appareils, entités et états : le catalogue y ajoute étages et étiquettes.

Au lot 2 : `hass.loadBackendTranslation("title", …)` et `("entity_component", …)`, documentés, donnent les noms d'intégration et de classe en français ; les couleurs d'étiquettes (ambre, rouge, sarcelle) sont celles de la page Étiquettes.

## R3. Les capteurs n'ont pas de case

`catalog.py` écarte `sensor` des lignes, et `binary_sensor` n'est pas dans `domains.json` (`docs/produit/domaines.md` : en-tête et alertes). Les maquettes montrent « Capteurs », une température et une fenêtre : la spécification ne les liste pas.

## R4. Une entité, une case par écran

La règle actuelle (`placedEntities`, `planFor`) ne place pas deux fois la même entité. Une ligne placée ailleurs sur l'écran montre sa case, comme la fenêtre actuelle avec « Montrer ».

## R5. Une carte qui reprend le mur, chargée sans ressource Lovelace

- **Decision** : `frontend.add_extra_js_url` au chargement de l'entrée, retiré au déchargement (B-38), d'un petit module qui définit `zellige-card` et `ll-strategy-dashboard-zellige` et n'importe le mur qu'à la première carte, avec son empreinte.
- **Rationale** : voie documentée pour une intégration ; aucune ressource à ajouter à la main. Lu dans l'interface installée : ces modules sont importés par les deux versions (récente et ancienne), après la mise en place du registre d'éléments.
- **Alternatives** : une ressource Lovelace (à écrire dans la configuration de la personne) ; la carte dans le paquet du mur (tout télécharger partout).
- **Pièges** : une carte dessinée avant que son élément existe montre une erreur puis se reconstruit (le chargeur définit tout de suite) ; `customElements.define` protégé (B-11) ; la stratégie doit être définie en moins de 5 s (lu : « Timeout waiting for strategy element ») ; pris en compte au prochain chargement de la page.
- **Les adresses** : le chargeur reçoit l'empreinte du mur dans sa propre adresse (`?v=…&wall=…`) et la lit avec `import.meta.url` (Chrome 64). `check:built` lit ce fichier en ES2020, pour `import.meta`, et y refuse `?.`, `??` et `globalThis`. Essayé au lot 5 dans un Chrome récent seulement ; le plus ancien navigateur visé reste à essayer.

## R6. La stratégie, pour « Ajouter un tableau de bord »

- **Decision** : `ll-strategy-dashboard-zellige`, inscrite dans `window.customStrategies` (B-39), `configRequired = true`, `getConfigElement()` pour choisir l'écran, `registryDependencies = []`, `generate()` qui rend une vue `panel` avec la seule carte.
- **Rationale** : documenté ; lu dans l'interface installée : la section « Tableaux de bord communautaires », puis l'éditeur, puis la fenêtre titre, icône, barre latérale, administrateur.
- **Conséquence** : `getCreateSuggestions(hass)` ne reçoit pas la configuration : le titre proposé ne peut pas être le nom de l'écran.
- L'éditeur du choix lit la liste par `zellige/layout/subscribe`, ouverte à tout compte. Il n'emploie aucun composant `ha-*` (B-22).
- Le nom et la description dans la fenêtre sont fixés au chargement, avant `hass` : en anglais ou en français selon `navigator.language`, tirés des fichiers de traduction à la construction.

## R7. Créer, retrouver et supprimer les tableaux

- **Decision** : depuis l'éditeur, `lovelace/dashboards/create` (`url_path` avec un trait d'union, `title`, `icon`, `require_admin`, `show_in_sidebar`, `mode: storage`) puis `lovelace/config/save` avec `{views: [{type: "panel", cards: [{type: "custom:zellige-card", screen}]}]}`. Pour la pastille et la suppression : `lovelace/dashboards/list`, `lovelace/config`, `lovelace/dashboards/delete`.
- **Statut** : aucune documentation. Un seul module (`shared/src/dashboards.ts`), un repli (la phrase de FR-038 ; pas de pastille) et un test. À ajouter à « Non documenté » d'`AGENTS.md` au lot 6.
- **Lu** : le schéma de création (`components/lovelace/const.py`), le trait d'union exigé et l'erreur `url_already_exists` (`dashboard.py`). Si la configuration ne s'enregistre pas après la création, le tableau vide est supprimé.
- **Adresse** : `zellige-<identifiant de l'écran>`, les `_` changés en `-` (`zellige-home` pour « Maison »), puis `-2`, `-3` si elle est prise.
- **Ne rien garder côté Zellige** : la pastille se calcule en lisant les tableaux. Une liste à nous serait fausse dès qu'on supprime ou modifie un tableau dans Home Assistant, et ne verrait pas ceux créés par la stratégie.
- **Alternatives** : lire `hass.data["lovelace"]` au serveur (interne) ; instancier la collection des tableaux en Python (pas d'API publique, écarté).

## R8. Le mur dans une carte

À changer dans `frontend/wall/` (lu) : `:host { position: fixed }` ; la veille (`Sleep`) et `reloadPage`, qui rechargerait toute la page de Home Assistant ; `document.documentElement.lang` ; l'écran, donné par la configuration au lieu de `route` et de la mémoire ; la présence et `panels/follow` ; l'écoute d'Échap sur `window` (`sheets/sheet.ts`) ; la liste des écrans proposée quand l'écran manque. La carte vit dans le document de Home Assistant (B-05) : la hauteur se mesure (`innerHeight` moins le haut de la carte), sans variable `--header-height` ni unité `dvh`. Seule la marge basse des téléphones (`--safe-area-inset-bottom`) est lue, avec zéro pour repli.

Vu au lot 5 (Home Assistant 2026.12.3) : en vue `panel` la carte tient sans barre de défilement ; intégration désactivée, un tableau créé par la stratégie montre « Error » et une carte posée à la main « Erreur de configuration ». Échap n'atteint le mur que si le clavier est dedans : le plein écran prend donc le focus à son ouverture.

## R9. Les contraintes des tests de l'éditeur

| Contrainte | Comment elle est respectée |
| --- | --- |
| Pas de `.animate(`, de `requestAnimationFrame` ni de défilement doux (`accessibility.test.ts`) | Tout est en CSS ; le script ne fait que changer l'état. |
| La vue est lue par `main.firstElementChild` | L'ancienne vue n'est pas gardée dans l'arbre : la transition travaille sur des images de la page. |
| `settle()` n'attend pas une animation | happy-dom n'a pas `startViewTransition` : le changement est immédiat. |
| `position: fixed` dans les vues | Aucun `transform` sur un ancêtre réel. |
| Hôtes sans fond | L'image prise est celle de la page entière, fond compris. |

## R10. Les transitions de vues du navigateur

- **Decision** : `document.startViewTransition`, avec des styles en position et opacité, 0,5 s et `cubic-bezier(0.32, 0.72, 0, 1)`. Sans cette fonction (Chrome avant 111, Safari avant 18, Firefox avant 144) ou sous « moins de mouvement », le changement est immédiat.
- **Rationale** : l'ancienne vue bouge sans rester dans l'arbre, sans la redessiner, avec ses `position: fixed`.
- **Alternatives** : garder l'ancienne vue dans un second calque (casse `main.firstElementChild`, les `position: fixed`, et remonte ses éléments) ; `animate()` (interdit par les tests) ; des `@keyframes` à l'entrée seulement (la vue précédente disparaîtrait d'un coup).
- **Essayé au lot 8** (le 2026-12-23, Chrome 156 et le moteur de Safari 27) : un `view-transition-name` écrit dans une racine d'ombre, en feuille de style comme en attribut `style`, est **ignoré** par les deux ; seule la page entière (`root`) bouge. Écrit depuis le document sur `::part(…)`, relayé par `exportparts` d'hôte en hôte, il est **pris** par les deux. `motion.ts` pose ces deux attributs le temps d'un mouvement : le repli par `transform` n'a pas été nécessaire.
- **Vu aussi** : la page est figée le temps que le navigateur la photographie. Un appui qui lance un mouvement peut perdre son clic : le menu « … » se replie donc au clic ailleurs, pas à l'appui.

## R11. Le retour

- **Decision** : une pile de vues en mémoire dans `zellige-panel`. Aller vers la vue d'en dessous est un retour. La vue « suggestions » se dessine dans l'écran : son retour ramène à l'écran.
- **Rationale** : les vues appellent déjà `go(route)` ; la pile ne demande rien au navigateur, dont la navigation dans un iframe n'est pas documentée (contrats de 003).
