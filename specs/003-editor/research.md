# Recherche de l'éditeur

Les règles citées (`A-…`, `B-…`, `C-…`) sont dans [docs/home-assistant/](../../docs/home-assistant/). « Lu dans le code » veut dire : dans les paquets installés par `uv.lock` (`homeassistant` 2026.12.3, `home-assistant-frontend` 20261125.7), le 2026-12-22. Les pages de documentation citées sont celles de [sources.md](../../docs/home-assistant/sources.md), au commit `353bcaf`, lues le 2026-12-22. « Mesuré » veut dire : construit dans cette copie du dépôt, le 2026-12-22, avec les outils du socle.

Les quatorze points de « Pour le plan » de la [spécification](./spec.md) sont tranchés ci-dessous. Le mainteneur a délégué les choix techniques : chacun dit ce qu'il change pour la personne qui s'en sert.

| Point de la spécification | Réponse |
| --- | --- |
| 1. Composants de Home Assistant | R1 |
| 2. Module ou iframe, bibliothèque, dessin partagé | R1, R2 |
| 3. Stockage | R6, R7 |
| 4. Contrats du mur | R15, R16 |
| 5. Commandes nouvelles | R8, R9, R10 |
| 6. Usage sur 30 jours | R11 |
| 7. Présence d'un panneau | R14 |
| 8. Glisser au doigt et au clavier | R17 |
| 9. Mode sombre de Home Assistant | R18 |
| 10. Poids et navigateurs | R3, R4, R5 |
| 11. Vérification | R22 |
| 12. Entités d'écran (histoire 11) | R21 |
| 13. Constitution | [plan.md](./plan.md) |
| 14. Dépendances | R23 |

## R1. Un iframe en Lit, et des sélecteurs écrits par nous

**Décision.** L'éditeur reste le panneau `zellige-panel`, en mode iframe (`embed_iframe`), écrit en Lit comme le mur. Le sélecteur d'appareil et le sélecteur d'icône sont écrits pour Zellige : ce sont des listes avec recherche, sans composant de Home Assistant. La question 14 des questions ouvertes est tranchée.

**Raisons.** Dans un iframe, les éléments `ha-*` n'existent pas : Home Assistant les définit dans son propre document, pas dans celui de l'iframe (B-04, B-22). Les utiliser demanderait le mode module, donc le document de Home Assistant, ses changements d'API à chaque version (B-22, B-23) et un éditeur qui casse à chaque mise à jour. Le mur est déjà un iframe en Lit ; l'éditeur partage avec lui le dessin, les types, le thème et les commandes (R2) : un seul outil pour les deux. Le panneau vide du socle est déjà un iframe en Lit (B-05, décidé le 2026-12-21).

**Ce que ça change pour la personne.** L'éditeur ressemble à Zellige, pas à Home Assistant, et ne se casse pas quand Home Assistant change ses composants. Les sélecteurs sont à nous : leurs défauts sont les nôtres, mais aussi leurs corrections.

**Écarté.** Le mode module avec `ha-entity-picker` et `ha-icon-picker` : le plus rapide à écrire, le premier à casser (B-22), et il rendrait le dessin de l'aperçu dépendant du document de Home Assistant, ce que le principe III interdit. Une bibliothèque de composants tierce : une dépendance de plus pour un tableau de bord qui doit rester léger (R23).

## R2. Le dessin de l'aperçu vient du code du mur

**Décision.** Le dessin d'un carreau et d'une page sort de `frontend/wall/src` pour aller dans le paquet partagé, `frontend/shared/src/draw/` : l'élément `zellige-tile`, ses gabarits (`templates/`), `shown.ts`, `fit.ts`, `motion.ts`, les styles du carreau et de la page, l'en-tête, le calcul des pages et des pièces. Un nouvel élément partagé, `zellige-page`, dessine un écran : l'en-tête, la grille de 4 × 3 et les points de pages. Le mur et l'éditeur importent les mêmes fichiers ; chacun les compile dans son propre script (B-09). Le mur garde ce qui n'est qu'à lui : les plein écran (`sheets/`), la veille, l'alerte, la connexion, les gestes, la mémoire de l'écran retenu, l'envoi des commandes.

Un carreau gagne un mode **lecture seule** : sans lui, il écoute les gestes et envoie des commandes ; avec lui, il ne branche aucun geste et n'a pas accès à `Commands.send`. L'éditeur pose par-dessus chaque carreau une couche de sélection, qui n'est pas le carreau. Toucher, glisser ou appuyer longtemps sur un carreau, une jauge ou un rond d'icône dans l'aperçu ne fait donc que sélectionner : FR-002 et SC-005 sont tenus par la structure, pas par une règle de plus. Un test les garde : un `hass` dont `callService` échoue fait échouer le test pour les 33 domaines, tous les gestes.

**Raisons.** Principe III : une seule source pour ce qu'on voit. SC-009 demande un aperçu identique au mur « à l'œil » sur les 33 domaines : la seule façon de le tenir sans y penser est de ne pas avoir deux dessins. Le déplacement est un refactor de fichiers, sans changement de comportement : les 685 tests du mur doivent passer sans qu'on les touche.

**Poids.** Mesuré : un script qui ne contient que le carreau, l'en-tête, le calcul des pages, les styles et Lit pèse **38,7 ko** compressés (cible Chrome 67) ; le script du mur entier en pèse 60,1 ko, et celui du panneau vide 9,4 ko. Le dessin partagé ne double donc pas le poids du mur : il n'ajoute rien au mur, et pèse un peu moins de 40 ko dans l'éditeur (R3).

**Écarté.** Faire charger le script du mur par l'éditeur : l'éditeur porterait aussi les plein écran, la veille et l'alerte, pour ne rien en faire. Dessiner l'aperçu à part avec les mêmes tokens : deux dessins qui divergent à la première retouche (principe III). Un iframe du mur dans l'éditeur : un document de plus par aperçu, et pas de sélection par-dessus un carreau.

## R3. Le budget de poids de l'éditeur

**Décision.** Le même que le mur, par surface : 200 ko compressés au total, dont 100 ko de code (`frontend/scripts/check-size.mjs`, inchangé). Le lot 1 mesure le dessin et le squelette de l'éditeur dans un fichier de budget lisible ; chaque lot qui ajoute du poids dit ce qu'il a pris. **Alerte à 90 ko de code** : le lot concerné s'arrête et le mainteneur décide.

**Raisons.** Le dessin vaut 38,7 ko ; l'interface de l'éditeur (liste, assistant, grille, sélecteurs, réglages, panneaux, suggestions) est estimée à 40 à 55 ko : 80 à 95 ko de code, 150 ko avec les polices du mur (Onest : 33,8 ko latin, 28,4 ko latin étendu) pour 200. C'est serré mais tenable, et c'est une vraie contrainte : l'éditeur s'ouvre aussi sur un téléphone. Le principe IV dit que le budget est fixé par la spécification du socle ; le relever demande de modifier [checks.md](../001-foundation/contracts/checks.md), donc l'accord du mainteneur : le plan ne le suppose pas.

**Ce que ça change pour la personne.** Rien tant que ça tient. Si ça ne tient pas, la première réponse est de retirer du code (une dépendance interne, un doublon de style), la seconde de demander.

**Écarté.** Un budget plus large d'office : il retirerait la raison de chercher. Charger l'éditeur en morceaux : interdit dans un panneau (B-09), et inutile pour un seul écran.

## R4. Cibles de navigateur : le mur à 2018, l'éditeur plus récent

**Décision.** Le mur garde la cible actuelle : Chrome 67, Safari 15.4, Firefox 98 (B-34 ; fichier `.browserslistrc` du frontend de Home Assistant, ligne 39 au commit `4e01352`). L'éditeur se compile pour **Chrome 100, Safari 15.4, Firefox 98**. Le code partagé reste écrit pour le mur : même source, deux cibles de compilation, mêmes tests. Les règles de lint qui interdisent `flat`, `at`, `replaceAll`, `toggleAttribute` et la liaison `?attr` de Lit s'appliquent à `wall` et à `shared`, plus à l'éditeur ; le contrôle des fichiers construits lit le mur en ES2019 et l'éditeur en ES2022.

**Raisons.** Seul un administrateur ouvre l'éditeur, depuis un ordinateur ou un téléphone récent : Chrome 67 date de 2018 et ne peut de toute façon pas afficher le Home Assistant récent en entier. Garder Chrome 67 coûterait une règle de code gênante sur chaque formulaire (pas de `?disabled`, pas de `flat`), pour un public qui n'existe pas. Safari 15.4 et Firefox 98 sont les planchers que Home Assistant garde pour son interface ancienne : on ne descend pas plus bas que lui, et l'éditeur ne monte que sur Chrome. Un Chrome plus vieux que 100 affichera un éditeur vide : le fichier d'aide du dépôt le dit (lot 15).

**Ce que ça change pour la personne.** Un administrateur sur une vieille tablette ne peut pas éditer, mais son mur, lui, continue de s'afficher. Aucun mur ne perd rien.

**Écarté.** Une seule cible à Chrome 67 : simple, mais impose à tout le code neuf les contraintes d'un public qui ne l'ouvre pas. Une cible « deux dernières années » comme le fait Home Assistant en version moderne : ses planchers glissent avec le temps (B-34 dit de fixer la cible et de la vérifier), alors qu'une cible fixe se relit et se teste.

## R5. Les textes : un catalogue, filtré pour chaque surface

**Décision.** Les textes de l'éditeur sont dans `translations/en.json` et `fr.json`, section `config_panel`, avec le préfixe `editor_` (les textes du mur gardent `wall_`) (A-35, B-30). Aujourd'hui `shared/src/strings.ts` importe toute la section anglaise de `config_panel` : ajouter les textes de l'éditeur alourdirait le mur de ce qu'il n'affiche jamais. À la construction, un petit greffon de Vite (dans `frontend/scripts/`, écrit pour Zellige, aucune dépendance) ne garde pour chaque surface que ses préfixes : le mur `wall_` et les mots communs de ses carreaux, l'éditeur `editor_` plus ceux du mur dont l'aperçu a besoin.

**Raisons.** Principe IV (léger) : un mur n'a pas à porter les phrases de l'éditeur. Home Assistant envoie, lui, toute la section `config_panel` de la langue du compte au panneau, par `loadBackendTranslation` : quelques ko de texte de plus au démarrage du mur, sans conséquence, et qu'on mesure (lot 1). Les clés gardent un ordre alphabétique par préfixe pour que deux lots qui ajoutent des textes touchent des endroits différents du fichier.

**Écarté.** Un fichier de texte par surface : `config_panel` n'en connaît qu'un par langue. Charger les textes en anglais seulement à la demande : un chargement de plus dans un panneau (B-09).

## R6. Le stockage : 1.2, et ce qui n'y entre pas

**Décision.** Le `Store` `zellige.layout` passe de 1.1 à **1.2**, par une sous-classe qui migre (`_async_migrate_func`) : `rev` posé à 1 sur chaque écran, sur `home` et sur `settings`, `remind_lights` à `true`. La version majeure ne bouge pas : tout ce qui s'ajoute est facultatif et a une valeur par défaut. Le détail, les tests et le retour en arrière sont dans [contracts/layout.md](./contracts/layout.md).

La **présence des panneaux** et les **suggestions retenues** n'entrent pas dans ce document. Elles vont dans un second `Store`, `zellige.editor`, version 1.1. Les brouillons restent dans la page.

**Raisons.** Le document des écrans est ce que le mur lit ; un signal de panneau toutes les 30 s ou une suggestion ignorée n'est pas un changement d'écran. Dans le document, il monterait le numéro de version de l'écran : un second administrateur, qui édite le même écran, y verrait « modifié ailleurs » à chaque signal (FR-007). Chaque `Store` a sa propre durée d'écriture : le document s'écrit tout de suite (le mur doit suivre en 2 s), la mémoire de l'éditeur est écrite en différé (A-19). Un écran supprimé emporte ses marques à la lecture suivante. Home Assistant réécrit un fichier migré dès la première lecture (lu dans `helpers/storage.py`, ligne 513), sans qu'on ait à le faire.

**Retour en arrière.** Le code de Zellige 1.1 refuse un champ qu'il ne connaît pas : revenir d'une version avec l'éditeur à une version sans lui n'est pas pris en charge, comme pour toute version. La page du dépôt le dit. La personne qui restaure une sauvegarde de Home Assistant retrouve son fichier 1.1 et la version qui l'accompagne.

**Écarté.** Tout dans le document, comme le suggère la spécification : le conflit ci-dessus, et un seul `rev` pour tout. Une version majeure 2 : rien ne le demande. Un fichier par écran : écarté déjà au mur (R2 de la spécification 002).

## R7. Deux administrateurs : une version par objet

**Décision.** Chaque écran, la page « Maison » commune et les réglages de l'installation ont chacun un `rev` que le serveur monte à chaque écriture acceptée. Une écriture porte le `rev` que l'éditeur a lu ; s'il a bougé, elle échoue en `conflict` et n'écrit rien. L'éditeur, qui suit aussi `layout/subscribe`, voit la version changer en direct : il prévient avant même d'écrire (FR-007).

**Raisons.** Ce que fait un administrateur sur le Salon ne gêne pas l'autre qui travaille sur la Chambre : un `rev` unique pour tout le document les ferait se disputer sans raison. Un `rev` entier se compare sans horloge ni fuseau. Le geste composé (échange, déplacement vers une autre page, régénération) est une seule écriture de l'écran entier (FR-004), donc il ne peut pas partir à moitié.

**Écarté.** « Le dernier gagne » : c'est la commande actuelle, et c'est ce que FR-007 interdit. Une fusion automatique de deux modifications : elle réorganiserait en silence ce que l'un a posé, ce que le principe II interdit à l'esprit. Une date de modification comme version : deux écritures dans la même milliseconde se confondent.

## R8. Les commandes : par sujet, noms définitifs

**Décision.** Quinze commandes nouvelles, listées dans [contracts/websocket.md](./contracts/websocket.md) et [contracts/names.md](./contracts/names.md), un fichier chacune (A-21, A-22, B-17). Les écritures et les lectures qui exposent des entités masquées ou des comptes sont réservées aux administrateurs (A-23) ; seuls `layout/subscribe`, `rooms/subscribe`, `icons/get` et `panels/ping` restent ouverts à tout compte, parce que le mur tourne avec un compte sans droits. Chaque erreur porte un code stable (A-24) ; l'éditeur écrit les phrases, le serveur n'en rend aucune (FR-057). La commande `layout/save` reste, pour les outils.

**Raisons.** Des commandes par sujet (`screens/save`, `home/save`, `settings/save`) rendent la comparaison de version simple et évitent d'envoyer, pour changer une couleur, tous les écrans. Les noms sont définitifs : un navigateur resté sur un vieux script les appelle encore (A-22). Rien n'est supprimé de ce qui existe.

**Écarté.** Une seule commande de « patch » qui dirait les changements : plus compliquée à valider et à tester, pour des documents qui tiennent en quelques ko. Une commande par geste (déplacer, échanger, redimensionner) : elle ferait de chaque règle de la grille une règle du serveur, deux fois écrite (l'éditeur doit déjà la connaître pour griser une taille).

## R9. Le catalogue vient du serveur, pas du navigateur

**Décision.** Les pièces, les appareils et les entités que l'éditeur propose sont calculés par le serveur, dans un module `catalog.py`, à partir des registres de Home Assistant (appareils, entités, pièces), et rendus par `zellige/catalog/subscribe`. L'éditeur ne lit pas `hass.entities`, `hass.devices` ni `hass.areas`.

**Raisons.** Ces trois objets du navigateur ne sont pas dans la documentation de Home Assistant (le mur les évite déjà : `rooms.py` fait ce travail côté serveur, A-34). Le serveur sait aussi ce que le navigateur ne voit pas : les entités désactivées, qu'il faut écarter (niveau 3), et la date d'arrivée d'une entité (le repère « Nouveau »). Il est le seul à pouvoir tenir la règle 7 de [domaines.md](../../docs/produit/domaines.md) en un endroit, avec ses tests. Le coût : une commande, un événement de quelques dizaines de ko pour cinq cents appareils, regroupé sur 1 s.

**Ce que ça change pour la personne.** Le même appareil est au même niveau dans l'éditeur, dans la proposition et dans les suggestions : une seule règle. Un appareil renommé dans Home Assistant s'écrit sous son nouveau nom sans rechargement : le nom affiché vient de `hass` dès que l'état existe (B-31, FR-057), du registre sinon.

**Écarté.** Lire les registres dans le navigateur : non documenté (principe I), et chaque calcul serait fait deux fois (l'éditeur, puis la proposition). Une API REST de Home Assistant : un tour par HTTP pour rien.

## R10. Le niveau d'un appareil, lu au registre

**Décision.** Pour chaque appareil, l'entité principale est celle dont le nom est celui de l'appareil (`has_entity_name` vrai, nom d'entité vide), sinon la première dans l'ordre des domaines de `domains.json`. Les autres entités d'un appareil, sans catégorie et non masquées, sont de niveau 2 (`secondary`). Les entités de catégorie `diagnostic`, désactivées, ou d'un domaine sans carreau, ne sortent jamais. Les entités sans appareil prennent le niveau de leur domaine (`find` dans `domains.json`). La pièce d'une entité est la sienne, ou à défaut celle de son appareil, ou celle du parent de cet appareil (A-34), la même règle que `rooms.py`, dont elle réutilise la fonction.

**Raisons.** C'est la convention de nommage de Home Assistant : l'entité sans nom propre est la fonction principale de l'appareil (doc développeurs, [Naming entities][naming], « `None`, for the entity that is the main feature of its device »). L'entité `has_entity_name` et sans nom est ce que Home Assistant lui-même montre sous le nom de l'appareil. Une intégration qui ne suit pas la convention retombe sur l'ordre des domaines : la règle n'est jamais muette.

**Écarté.** Deviner par le nom ou par la classe d'appareil : fragile, et différent d'une langue à l'autre.

## R11. L'usage sur 30 jours : l'historique, avec son repli

**Décision.** Le module `usage.py` interroge l'historique de l'enregistreur de Home Assistant (`recorder`), pour les entités d'une pièce, sur 30 jours, avec `homeassistant.components.recorder.history.get_significant_states` exécutée dans l'exécuteur du recorder (`get_instance(hass).async_add_executor_job`, A-31) et un délai de 2,5 s. Le manifeste gagne `after_dependencies: ["recorder"]`. Sans historique, on retombe sur la taille de la forme du domaine ([data-model.md](./data-model.md)). Les seuils sont des constantes de `sizing.py`.

**Raisons.** C'est la seule source d'usage que Home Assistant garde. Le composant `history` de Home Assistant fait le même appel, de la même façon (lu dans `components/history/websocket_api.py`). Chaque proposition lit une pièce, pas toute la maison : douze appareils sur 30 jours coûtent une requête de lecture seule, hors de la boucle (A-31). Le délai de 2,5 s tient SC-002 (3 s) : une réponse lente ne bloque jamais la création d'un écran.

**Non documenté.** Cette fonction n'est décrite dans aucune page de la documentation officielle (recherchée le 2026-12-22 dans les sources de [sources.md](../../docs/home-assistant/sources.md)). Elle reste dans le seul module `usage.py`, avec un repli (la forme du domaine), un test avec un recorder réel et un test sans recorder. L'entrée « Non documenté » d'[AGENTS.md](../../AGENTS.md) gagne cette ligne, dans cette pull request.

**Ce que ça change pour la personne.** La proposition suit ce qu'elle fait vraiment de ses appareils si Home Assistant s'en souvient, et le dit (« d'après les 30 derniers jours » ou « sans historique »). Sinon elle propose des tailles raisonnables. Dans les deux cas, elle peut tout changer.

**Écarté.** Compter nous-mêmes les gestes de l'utilisateur : il faudrait attendre 30 jours après l'installation, et stocker des habitudes. L'API REST ou WebSocket de l'historique de Home Assistant : un détour par le réseau pour la même fonction, et elles ne sont pas plus documentées pour une intégration. Les statistiques à long terme : elles ne gardent pas les changements d'attribut qu'on compte.

## R12. Les capteurs de l'en-tête

**Décision.** Le catalogue envoie, par pièce, les capteurs qui peuvent remplir les trois places de l'en-tête : `temperature`, `humidity`, et une troisième parmi `carbon_dioxide`, `power`, `illuminance`. Le serveur écarte les capteurs de batterie, de signal, de problème et d'énergie cumulée, quel que soit leur nom (FR-042). La proposition prend, pour chaque place, le premier capteur de la pièce par ordre alphabétique du nom ; elle laisse vide ce qu'elle ne trouve pas.

**Raisons.** Ces classes sont celles que Home Assistant donne aux capteurs (doc développeurs, [Sensor entity][sensor], `device_class`, `state_class`) : on filtre sur elles, jamais sur le nom. L'ordre alphabétique est le seul qui ne dépende de rien.

## R13. Les suggestions : calculées par le serveur, jamais appliquées

**Décision.** Le module `suggestions.py` compare, pour chaque écran, ses carreaux au catalogue et aux états : appareil arrivé dans la pièce, carreau injoignable depuis plus de trois jours, carreau disparu ou sorti de la pièce. Il envoie ses résultats à qui suit `zellige/suggestions/subscribe`, regroupés sur 2 s. Il ne change jamais un écran (FR-006) : un geste de l'administrateur passe par `screens/save`. Les marques d'« Ignorer » et de « Garder » sont rangées dans `zellige.editor` (R6) ; une marque s'efface quand sa situation n'existe plus.

**Raisons.** Le serveur voit les registres et les états sans que personne n'ait l'éditeur ouvert, et c'est là que vit la règle de la pièce. Le début d'une panne vient de l'historique du recorder (même repli que R11), sinon de `last_changed` de l'état, qui repart à zéro quand Home Assistant redémarre : la suggestion peut alors arriver trois jours plus tard, jamais plus tôt, ce qui est la bonne erreur à faire. Un appareil « gardé » ne revient que s'il répond de nouveau puis tombe de nouveau (FR-051 ; histoire 9, scénario 8).

**Écarté.** Calculer dans le navigateur : plusieurs administrateurs ouverts calculeraient chacun la leur, et rien ne se souviendrait d'une marque. Une réparation de Home Assistant (A-36) : elle est faite pour ce que l'utilisateur doit résoudre, pas pour une proposition qu'il a le droit d'ignorer.

## R14. La présence d'un panneau

**Décision.** Le mur envoie `zellige/panels/ping` avec un identifiant tiré au hasard qu'il garde dans `localStorage` (`zellige.wall.panel`) et l'écran qu'il montre : au démarrage, à chaque changement d'écran, puis toutes les 30 s ([contracts/wall.md](./contracts/wall.md)). Le serveur garde cet identifiant, un numéro d'arrivée, l'écran et l'heure dans `zellige.editor`. La commande est ouverte à tout compte connecté, valide la forme de l'identifiant, limite à 50 panneaux et ignore un signal qui revient en moins de 5 s. Un panneau est « en ligne » s'il s'est signalé depuis moins de 120 s.

**Raisons.** Le mur tourne avec un compte sans droits (décidé le 2026-12-21, A-23) : il ne peut rien demander qui soit réservé aux administrateurs, et il n'a pas à connaître de compte de l'éditeur. Un hasard n'est lié à personne : ni compte, ni appareil, ni adresse, ni navigateur (point 7 de la spécification, et la règle du dépôt public). 30 s pour un seuil de 120 s tolère trois signaux perdus. Le signal est le seul fichier que le mur écrit dans Home Assistant.

**Écarté.** Lire les connexions WebSocket ouvertes : Home Assistant ne les expose pas à une intégration, et elles ne diraient pas quel écran est affiché. Se servir de l'identifiant du compte : le même compte sert à plusieurs panneaux, et on lierait une personne à un mur. Une entité par panneau : c'est l'histoire 11, en dernier (R21).

## R15. « Voir sur le panneau »

**Décision.** Le bouton ouvre `/zellige_wall/<id>` dans une nouvelle fenêtre de 480 × 480 px. Le mur lit `route.path` (B-02) et s'ouvre sur cet écran sans écrire `zellige.wall.screen` ni se signaler ([contracts/wall.md](./contracts/wall.md)). L'ouverture de la fenêtre est le seul appel de l'éditeur vers la fenêtre parente, dans `shared/src/parent.ts`.

**Raisons.** Les spécifications disent : ne toucher à aucun vrai panneau (spécification, clarifications). Une adresse propre à l'écran est la seule façon d'avoir un mur « à sa taille réelle » dans une fenêtre, sans état à défaire. Le nom `/zellige_wall/<id>` est définitif (names.md) : une tablette, plus tard, peut s'en servir pour s'ouvrir toujours sur un écran.

**À vérifier dans le Home Assistant de développement (tâche T054).** Que Home Assistant transmet bien le sous-chemin d'un panneau personnalisé en `route.path`, et que `window.open` depuis l'iframe vise la bonne origine. **Repli** : la même adresse en requête (`?screen=<id>`), lue par `parent.ts`.

**Écarté.** Changer l'écran des vrais panneaux (une commande vers les panneaux) : il n'y en a pas, et on ne ferait pas changer un mur sous les yeux d'une famille pour un essai. Un aperçu intégré dans l'éditeur à la place de la fenêtre : il existe déjà, c'est l'aperçu ; le bouton sert à voir le vrai mur.

## R16. La page « Maison » propre, et le rappel des lumières, côté mur

**Décision.** Voir [contracts/wall.md](./contracts/wall.md) : le mur lit `screen.home ?? layout.home` et `screen.remind_lights ?? true`. Les deux sont facultatifs et ont une valeur qui ne change pas le comportement actuel.

**Raisons.** Les panneaux ne se rechargent qu'en veille après une mise à jour : un mur d'avant doit lire un document d'après sans broncher (point 4 de la spécification). C'est vrai parce que rien d'ajouté n'est obligatoire et que rien de ce qui existe ne change de sens. Deux tests le gardent : côté serveur, tous les champs de la version 1.1 gardent leur nom, leur type et leur sens dans ce que `layout/subscribe` envoie ; côté mur, un document 1.1 de référence donne le même dessin qu'avant sur tous les écrans d'exemple (instantané). Le script d'un ancien mur ne se rejoue pas dans les tests : il faudrait le garder dans le dépôt ; il se regarde une fois, à la main, dans le Home Assistant de développement.

## R17. Glisser au doigt, à la souris et au clavier

**Décision.** Un module `drag.ts` à Zellige, fondé sur les événements « pointer » du navigateur, sans l'API de glisser-déposer HTML et sans bibliothèque. À la souris, le glissé commence après 4 px de mouvement. Au doigt, il commence après un appui long de 450 ms qui ne bouge pas de plus de 8 px ; avant cela, la page défile normalement (`touch-action: pan-y` sur l'aperçu) ; une fois armé, un écouteur `touchmove` non passif et `setPointerCapture` empêchent le défilement. Les quatre cas de FR-027 sont une fonction pure, `place.ts`, testée seule : place libre, échange de même taille, refus d'une autre taille, passage sur l'onglet d'une autre page. Au clavier : le carreau a le focus (flèches pour changer de carreau), « Déplacer » (bouton, ou la touche M) arme un déplacement ; les flèches choisissent la place, Entrée la pose, Échap l'annule ; chaque étape s'annonce dans une zone `aria-live` (« Le Chauffage viendra ici », « Échanger »). Les zones de toucher font 44 px au moins sur téléphone, et rien ne bouge sous `prefers-reduced-motion` (B-35).

**Raisons.** L'API de glisser-déposer HTML ne marche pas au doigt sur beaucoup de navigateurs de téléphone et ne dit rien au lecteur d'écran ; les événements « pointer » marchent partout où on édite, et le mur utilise déjà la même famille pour ses jauges (spécification 002, R13). Une fonction pure pour les règles rend les quatre cas testables sans navigateur. Le toucher est la seule chose que ni les tests ni cet environnement ne vérifient : le ressenti du glissé au doigt se juge sur un téléphone, par la personne (R22).

**Écarté.** Une bibliothèque de glisser-déposer : une dépendance de plus, pour un comportement qui tient en 200 lignes et qu'on doit de toute façon adapter à nos quatre règles. L'API HTML : voir plus haut.

## R18. Le mode sombre de Home Assistant

**Décision.** Une seule fonction, `haDarkMode(hass)`, dans `shared/src/theme/ha-mode.ts` : vraie si `hass.themes.darkMode === true`, fausse sinon (B-29). Le panneau du socle l'écrit déjà en ligne : elle est extraite, avec un test pour les trois cas (vrai, faux, absent) et la note « Non documenté » à côté. L'interrupteur « Clair / Sombre » de l'aperçu ne s'en sert pas : il dit le mode de l'écran.

**Non documenté.** `hass.themes.darkMode` est dans la liste d'[AGENTS.md](../../AGENTS.md). Le repli est le clair : un éditeur clair dans un Home Assistant sombre est un défaut de goût, pas une panne. Le contraste de lecture est de 4,5 pour 1 dans les deux cas (FR-055) ; un test le calcule sur les paires de jetons.

## R19. L'enregistrement automatique

**Décision.** Chaque geste modifie d'abord la copie de l'écran qui est dans la page, qui se redessine tout de suite, puis un petit module (`saving.ts`) envoie l'écran entier par `screens/save`. Un seul envoi est en vol par objet ; ce qui arrive pendant ce temps se regroupe en un seul envoi suivant. Le `rev` rendu remplace celui qu'on détenait. Si une réponse `conflict` arrive, ou si l'abonnement montre un `rev` plus récent que celui de la page, l'éditeur arrête d'envoyer et montre le bandeau « Cet écran a changé ailleurs » ([data-model.md](./data-model.md), états). Hors connexion, il n'envoie ni ne garde rien (FR-008). Le retrait d'un carreau s'annule pendant 10 s : l'écran est déjà enregistré, l'annulation en est un nouvel enregistrement.

**Raisons.** C'est ce que disent les maquettes : aucun bouton « Enregistrer ». Un seul envoi en vol évite que deux gestes rapides arrivent dans le désordre. Envoyer l'écran entier rend un geste composé atomique (R7).

**Brouillon.** « Retoucher d'abord » ouvre l'éditeur sur une proposition qui n'existe que dans la page : `saving.ts` ne l'envoie pas, tant qu'on n'a pas touché « Valider », qui passe par `screens/create`. La quitter demande une confirmation (FR-017).

## R20. Les carreaux illisibles

**Décision.** Le chargement garde le nombre de carreaux qu'il a écartés par écran et pour la page « Maison » commune ; `layout/subscribe` le rend (`unreadable`) ; l'éditeur le dit une fois à l'ouverture de l'écran. L'écriture suivante de cet objet réécrit le fichier sans eux : l'éditeur le dit avant, et ne propose pas de les réparer (ils n'ont plus de forme).

**Raisons.** Sans cela, on les perdrait en silence au prochain enregistrement, ce que le cas limite de la spécification interdit. Leur contenu ne peut pas être gardé : un carreau dont la taille n'existe pas pour son domaine n'est pas un carreau.

## R21. L'écran comme appareil (histoire 11)

**Décision.** Faisable avec ce que la documentation décrit, et placé **en dernier lot (lot 16), séparé, à publier ou non sans toucher aux dix autres histoires**. Il commence par la confirmation du mainteneur, car il change la ligne « Entités propres : aucune » d'[AGENTS.md](../../AGENTS.md), qu'**on ne change pas dans cette pull request** : le lot 16 la change.

**Ce que la documentation permet.**

- Un appareil naît d'une entité rattachée à une entrée de configuration, qui a un identifiant unique et un `device_info` ([Entity registry][registry]) ; ses `identifiers` sont `{(zellige, <id de l'écran>)}`, qui ne change jamais. Un appareil qui n'est pas un objet physique est de type `DeviceEntryType.SERVICE`.
- Les entités portent `_attr_has_entity_name = True` ; l'entité qui est la fonction principale n'a pas de nom, les autres en ont un, par traduction (`translation_key`) ([Naming entities][naming]).
- Un appareil se renomme par le registre des appareils (`async_update_device(name=…)`) ; un appareil qui disparaît se retire avec `async_remove_device`, ce qui retire ses entités. Ajouter les appareils des écrans créés après la mise en place, et retirer ceux des écrans supprimés, sont deux règles de la gamme or ([dynamic-devices][dyn], [stale-devices][stale]).
- Un nombre que Home Assistant doit se rappeler après un redémarrage s'écrit avec `RestoreNumber` ([Number entity][number]).
- Les plateformes se chargent par `async_forward_entry_setups` et se déchargent par `async_unload_platforms_or_raise` ([Config entries][entries]), ce qui change `async_setup_entry` et `async_unload_entry`.

**Ce que chaque entité peut dire sans mentir.**

| Entité | Plateforme | Source | Honnêteté |
| --- | --- | --- | --- |
| « Page affichée » | `sensor` (valeurs : `1` à `5`, `home`) | le signal du panneau, avec la page ajoutée | Vrai tant qu'un panneau montre cet écran. Indisponible sans panneau en ligne (règle [entity-unavailable][unavailable]). Si deux panneaux montrent le même écran, le plus récent l'emporte. |
| « Veille » | `binary_sensor` | le signal du panneau, avec « en veille » ajouté | Idem. Lecture seule : on ne commande pas la veille d'un navigateur depuis le serveur. |
| « Luminosité » | `number`, 0 à 100 | une valeur que Zellige garde et que le mur applique | **Ce n'est pas la luminosité du matériel** : une page web ne la règle pas (spécification 002, R26). C'est un niveau d'assombrissement que le mur dessine par-dessus l'écran (un voile noir plus ou moins dense). Une automatisation peut le changer ; le mur le suit. Elle est dite comme cela dans les réglages. |

Ajouter à `ping` les champs facultatifs `page` et `asleep` ne change aucun nom : la commande les ignore aujourd'hui. Le niveau d'assombrissement vit dans `zellige.editor`, pas dans le document des écrans (même raison que R6), et part au mur par un abonnement (`zellige/display/subscribe`, nom à définitif dans le lot 16).

**Écarté dès maintenant.** Une entité `switch` qui endormirait le mur : pas de commande d'un serveur vers un navigateur. Un appareil par panneau plutôt que par écran : les maquettes disent un appareil par écran (ED-1, ED-5).

## R22. Comment on vérifie vraiment

**Décision.** Dans le Home Assistant de développement du dépôt (`script/develop`), avec `script/examples` étendu : des pièces avec et sans écran, des appareils des 33 domaines, des appareils de niveau 2 et 3 (masqué, de catégorie « configuration », « diagnostic », désactivé), un écran de deux pages, un écran avec page « Maison » propre, un écran sans pièce, un fichier 1.1 de départ et un document avec carreaux illisibles, un compte sans droits d'administrateur. Le guide pas à pas est [quickstart.md](./quickstart.md) : l'éditeur dans un onglet, le mur dans une seconde fenêtre avec le compte sans droits, côte à côte. Chaque lot de l'éditeur a sa tâche « regarder dans le Home Assistant de développement ». Les tests passent par les interfaces de Home Assistant (`hass_ws_client`, `hass_storage`, `recorder_mock` de `pytest-homeassistant`) et, côté navigateur, par Vitest.

**Ce que seule la personne ou un vrai panneau peut vérifier** : le ressenti du glissé au doigt, le poids sur un vrai téléphone, ce que l'application compagnon montre autour du mur, une présence réelle et sa coupure, l'effet de l'assombrissement (histoire 11), les mots des libellés et le choix de la liste de couleurs. Ils sont listés dans [tasks.md](./tasks.md) (lot 15) pour ne pas être dits « faits » sans l'avoir été (principe V).

## R23. Dépendances

**Décision.** Aucune dépendance nouvelle, ni Python, ni npm, ni action GitHub. Tout ce qui suit s'écrit à Zellige : les sélecteurs (R1), le glisser (R17), le choix de couleur (calcul du contraste déjà dans `shared/src/theme/accent.ts`), le greffon de filtre des textes (R5), le catalogue et la proposition. Les `Store`, le recorder et les registres sont dans Home Assistant (A-06, C-08).

**Écartées, avec leur solution sans dépendance.**

| Idée | Pourquoi pas | À la place |
| --- | --- | --- |
| Une bibliothèque de glisser-déposer | poids, et nos quatre règles ne sont pas les siennes | `drag.ts` et `place.ts` (R17) |
| Un sélecteur de couleur | poids, apparence propre à son auteur | une liste de huit couleurs et un champ `#RRGGBB` avec un `input type="color"` natif |
| Une bibliothèque de liste virtuelle pour les centaines d'appareils | poids | une liste coupée par la recherche et affichée par tranches de 50 |
| Un champ de recherche flou | poids | une recherche par sous-chaîne sans accents, dans `shared/` |

## R24. Accessibilité et langue de l'éditeur

**Décision.** Chaque commande a un nom lisible par un lecteur d'écran, chaque état (sélectionné, grisé, enregistré) une propriété ARIA, chaque glissé une alternative (R17). `lang` de l'iframe suit celle de `hass` (B-32). Les nombres, les unités et les noms d'appareils sont ceux que `hass` formate (B-31, FR-057). Le contraste est de 4,5 pour 1 au moins ; un test calcule la paire de chaque jeton clair et sombre. Un test des 33 domaines fait entrer chaque domaine dans la liste, l'aperçu et le sélecteur de taille, en anglais et en français, et vérifie qu'aucune clé de texte n'apparaît brute (SC-011, SC-012).

## R25. Lot 2 : ce que le plan laissait ouvert, et ce qui a été précisé

Écrit pendant le lot 2 (stockage 1.2 et écritures). Aucun contrat n'est changé : ce sont des cas que le plan ne disait pas.

| Point | Ce qui est fait | Raison |
| --- | --- | --- |
| Suppression d'un écran | Ses carreaux `screen` partent de **toutes** les pages des autres écrans (pages, pages « Maison » propres) et de la page « Maison » commune, pas seulement des pages « Maison ». Chaque objet touché monte de 1. | Le document refuse un carreau qui désigne un écran absent : en laisser un sur une page ordinaire rendrait l'écriture invalide, ou le carreau illisible au chargement suivant. |
| Carreaux illisibles et fichier | Le chargement garde, pour chaque objet qui en a (un écran, ou la page « Maison » commune), l'objet tel qu'il a été lu. Toute écriture récrit ces objets-là tels quels ; seule l'écriture de l'objet les retire. `layout/save` récrit tout. | « Gardé au fichier jusqu'à la réécriture » (T019) : sans cela, enregistrer les réglages ferait perdre en silence les carreaux d'un autre écran. |
| Premier `layout/save` | La page « Maison » commune et les réglages existent toujours, avec leurs valeurs par défaut et `rev` 1 : enregistrer un contenu différent les fait passer à 2. Un écran neuf commence à 1. | « Monté de 1 pour ce qui a changé » ; il n'y a pas d'objet « absent » pour ces deux-là. |
| Nom fait d'espaces | `invalid_screen` (« le nom est vide »). Le nom est gardé tel qu'envoyé, sans rogner. | FR-014 demande un nom ; l'unicité ignore les espaces autour, mais rien n'oblige à les retirer. |
| Identifiant d'un écran | Tiré du nom : minuscules, sans accents (`œ` devient `oe`), tout ce qui n'est ni lettre ni chiffre devient `_`, 64 caractères au plus, `screen` si rien ne reste, `_2`, `_3`… en cas de doublon. L'exemple de `websocket.md` (nom « Salon », identifiant `living_room`) est une illustration, pas la règle. | `data-model.md` dit « tiré du nom ». |
| Identifiant d'un écran supprimé | Il peut servir de nouveau. Un éditeur resté sur l'ancien écran, et dont le `rev` coïnciderait avec celui du nouveau (1), pourrait l'écraser ; l'éditeur voit pourtant l'écran disparaître par `layout/subscribe` avant d'écrire. | Garder la mémoire des identifiants supprimés demanderait un troisième fichier pour un cas qui ne se présente qu'avec deux éditeurs ouverts et un écran supprimé puis recréé du même nom. À reprendre si le cas se présente. |
| Compte « sans droits » | `accounts/summary` compte un compte actif, qui n'est pas administrateur et n'est pas un compte du système (`system_generated`). | FR-046 ; un compte désactivé ne peut pas ouvrir de panneau. |
| Version trop récente | Un fichier d'une version majeure plus grande arrête le démarrage avec `exceptions.storage_too_new`, sans rien écrire. | Home Assistant lève `UnsupportedStorageVersionError` ; sans la traduire, l'utilisateur lirait une trace. |
| Types TypeScript | Les champs de la version 1.2 sont facultatifs dans `frontend/shared/src/layout.ts` (le serveur les envoie toujours). | Les quelque 700 tests du mur construisent des écrans sans eux ; les lots 4 et 5 pourront les rendre obligatoires en même temps que leurs fixtures. |
| `script/examples` | `--legacy` et `--unreadable` écrivent le fichier de `.storage` au lieu de passer par `layout/save` (qui valide et écrit toujours du 1.2) : il faut redémarrer Home Assistant pour qu'il soit lu, car Zellige garde le document en mémoire à travers les rechargements de l'entrée (A-19). `--no-screens` passe par `layout/save`. | Un vrai fichier 1.1 ne peut pas être produit par la version 1.2. |

## R26. Ce que le lot 1 a changé au plan (2026-12-22)

Le déplacement du dessin (R2) a été fait comme prévu, avec ces écarts. Chacun a sa raison ; aucun ne change ce que le mur montre ou fait.

| Écart | Pourquoi |
| --- | --- |
| `zellige-page` dessine dans l'arbre de son hôte, pas dans un arbre à lui (`createRenderRoot` rend l'élément lui-même). Son hôte adopte `pageStyles` (`shared/src/draw/styles.ts`), le mur dans `wallStyles`, l'onglet dans ses propres styles. | Les 685 tests du mur et ses sélecteurs lisent l'en-tête, la grille et les points sous `.page` : un arbre à part les aurait tous cassés. Contrepartie : les styles de la page touchent les balises `header` et `h1` de l'hôte. L'onglet nomme donc les siennes autrement (`.top`). |
| `touch.ts` et `waiting.ts` restent au mur ; `clock.ts`, `font.ts` et `wall/fonts/` partent (devenus `shared/fonts/`). | Ni le carreau ni la page n'importent `touch.ts` ni `waiting.ts` (seuls les sous-écrans et le mur les utilisent). À l'inverse, l'en-tête, les gabarits et le calcul des chiffres lisent `clock.ts` et la police. |
| Les types de `commands.ts` vont dans `shared/src/draw/commands.ts` avec deux interfaces : `Waiting` (ce qu'un carreau lit des commandes en attente) et `Sender` (ajoute `send` et `revision`). Le carreau en lecture seule ne reçoit jamais `send`. | C'est la forme de R2 : « pas d'accès à `Commands.send` ». Le carreau en lecture seule dessine l'état de l'appareil, jamais ce qu'une commande attend. |
| `Commands.revision` : un compteur qui monte à chaque changement. La page le reçoit en propriété. | L'objet `Commands` ne change jamais : sans ce compteur, la page ne redemanderait pas ce qui attend, et le mot « Envoi… » ne se verrait pas. |
| `zellige-open` et `zellige-visit` du carreau remontent (`bubbles`) à travers la page, sans qu'elle les renvoie. Le mur lit le carreau dans `event.target`. | Un seul chemin pour l'événement, moins de code dans le script du mur. |
| Le filtre de textes (R5) est un greffon Vite branché dans chaque `vite.config.ts` (`surfaceTexts`), pas dans `shared/src/strings.ts`, qui ne change pas. L'éditeur garde `editor_`, tous les `wall_` (les mots des carreaux) et les six clés de l'onglet vide ; le mur garde `wall_` seul et perd donc les six clés de l'onglet. | Le filtre agit au moment de la construction, sur `en.json` ; `strings.ts` ne sait pas quelle surface il sert. |
| `tsconfig.json` ne couvre plus que `shared` et `wall` (cible ES2019, comme Chrome 67) ; `panel/tsconfig.json` couvre l'éditeur en ES2022 ; `npm run typecheck` lance les deux. | R4 : l'éditeur peut employer ce que Chrome 67 n'a pas, le mur et ce qu'il partage non. |
| `shared/test/setup.ts`, `wall/test/setup.ts` et `panel/test/setup.ts` appellent la même fonction (`shared/test/chrome67.ts`) avec le motif des fichiers tenus à Chrome 67 : le mur et `shared` pour les deux premiers, `shared` seul pour l'éditeur. | T012. |
| Les imports des tests du mur ont été corrigés (les modules ont changé d'adresse), et `old-browsers.test.ts` lit `tileStyles` dans `shared` et `wallStyles` dans le mur. Aucune assertion n'a changé. | « Sans y toucher » ne pouvait pas tenir pour les lignes `import`. |

**Poids mesuré** (gzip, niveau 9, comme le sert Home Assistant) :

| | Avant | Après |
| --- | --- | --- |
| Script du mur | 60 069 octets | 61 507 octets (+1 438 octets) |
| Script de l'éditeur | 9 371 octets | 41 189 octets (avec le dessin) |
| Total du mur (script, polices, licence) | 124 263 octets | 125 701 octets |
| Total de l'éditeur (script, polices, licence) | 9 371 octets (le script seul) | 105 383 octets (les deux polices et la licence en plus) |

Le script du mur grossit de 1,4 ko, au lieu des 0,5 ko attendus : l'élément `zellige-page` (2,1 ko avant compression), le mode lecture seule du carreau (0,25 ko) et le compteur de commandes (0,1 ko) pèsent plus que ce que le mur perd en leur cédant la place, et l'ordre des modules dans le fichier change ce que la compression retrouve d'un morceau à l'autre. Le budget (200 ko en tout, 100 ko de scripts, avertissement à 90 ko) est tenu de loin ; la cible de 0,5 ko ne l'est pas, et le dire ici vaut mieux que la tenir en retirant du comportement.

**Le script de l'éditeur** pèse 41,2 ko avec l'aperçu provisoire : sous les 70 ko de R3. La mesure de R2 (38,7 ko pour le seul dessin) tient : le reste est l'onglet, les abonnements et la police.

## R27. Lot 3 : ce que le plan laissait ouvert, et ce qui a été précisé

Écrit pendant le lot 3 (catalogue, tailles, proposition). Aucun contrat n'est changé : ce sont des cas que R10 et R11 ne disaient pas, ou une façon de compter que le plan laissait au code.

| Point | Ce qui est fait | Raison |
| --- | --- | --- |
| Raison d'un niveau 2 quand plusieurs s'appliquent | Dans l'ordre : `hidden`, `config`, `hand`, puis `secondary` ou `no_area`. Une entité de catégorie `diagnostic` ou désactivée ne sort jamais. | Le plan donne la liste des raisons, pas l'ordre. Une entité masquée est masquée avant tout : la montrer « à la main » dirait faux. |
| Entité principale masquée ou de configuration | Seules les entités sans catégorie et non masquées d'un appareil peuvent être sa principale. Si la plus naturelle est masquée, la suivante prend sa place (niveau 1) et la masquée reste de niveau 2. | Sinon un appareil dont on a masqué l'entité principale disparaîtrait de la proposition alors qu'il reste utilisable. |
| Qu'est-ce qu'un réglage | Un geste, pas une ligne de l'historique : les changements d'un même attribut de réglage séparés de 30 s au plus (`GESTURE_GAP` de `usage.py`) comptent pour un. Le glissé d'un doigt écrit cinq lignes et fait un réglage ; un volet qui se ferme aussi. Un attribut ne compte que si l'ancienne et la nouvelle valeur existent, et si l'appareil est actif avant et après (ni `off` ni `standby`). | « Réglé 41 fois en 30 jours » (ED-8) est un nombre de gestes ; compter les lignes ferait de n'importe quelle lampe qui glisse « réglée souvent ». |
| Qu'est-ce qu'une bascule | Un changement d'état entre deux lignes consécutives qui ont un vrai état. `unavailable`, `unknown`, `opening`, `closing`, `locking` et `unlocking` sont sautés : une prise qui tombe et revient dans le même état n'a pas été basculée ; une porte qui se verrouille compte une bascule, pas deux. La ligne qui donne l'état au début de la fenêtre ne compte pas. | Ce sont des états de passage ou de panne, pas des gestes. |
| Lecture de l'historique | Un appareil à la fois, dans l'exécuteur du recorder, avec les attributs pour les domaines qui ont un réglage (luminosité, position, consigne, volume, vitesse, humidité cible) et sans pour les autres (`significant_changes_only`, `no_attributes`). Le fil du recorder ne s'annule pas : il s'arrête de lui-même entre deux appareils quand les 2,5 s sont passées. | Une prise qui rapporte sa puissance chaque minute n'a pas à décoder 40 000 lignes d'attributs pour dire qu'elle a basculé six fois. Un seul appareil en mémoire à la fois. |
| `history` | `complete` : chaque appareil a une ligne à l'ouverture de la fenêtre (l'enregistreur le connaît depuis plus de 30 jours) ; `partial` : au moins un n'en a pas, ou n'a aucune ligne ; `none` : pas d'enregistreur, aucune ligne du tout, une erreur ou le délai dépassé. Un appareil sans ligne est absent de l'usage : sa taille est celle de la forme du domaine (`domain_shape`). | Le plan définit `none` et `partial` sans dire où est la limite. |
| Troisième grand carreau | Quand un grand carreau ne tient plus sur les pages ouvertes parce qu'une page a déjà ses deux grands, il prend la taille du dessous si elle tient sur cette page (raison `large_limit`, avec son nombre de réglages). Sinon, il ouvre la page suivante et y reste grand. | Une page de 4 × 3 ne tient de toute façon que deux grands : le plafond dit ce qu'on fait du troisième, il ne le chasse pas de la proposition. |
| Raisons : `count` | `adjusted_often`, `large_limit`, `state_glance` : le nombre de réglages ; `toggle_only` : le nombre de bascules ; `lights_off` : le nombre de lumières de la pièce ; `domain_shape` et `scene` : `null`. | « Réglé 41 fois en 30 jours », « Marche et arrêt, 12 fois » : la phrase de l'éditeur a besoin du nombre. |
| `unplaced` et `summary.devices` | `unplaced` est une liste d'identifiants d'entités (appareils, puis scènes et actions si la place manque). `summary.devices` compte tous les appareils de niveau 1 de la pièce, placés ou non ; les scènes et « Tout éteindre » n'y sont pas. | « 12 appareils, 2 pages » dit ce que la pièce a, pas ce qui a tenu. |
| « Tout éteindre » | Compté sur les lumières que le mur compte (entité `light` sans catégorie, non masquée, non désactivée, de cette pièce) ; il ouvre une page s'il n'y a plus de place, et manque seulement si les cinq pages sont pleines. | FR-015 le demande pour toute pièce qui a une lumière. |
| En-tête | Pour chaque place, le premier capteur de la pièce par nom (sans accents ni casse), puis par identifiant. La troisième place prend, parmi les capteurs de CO₂, de puissance et de luminosité de la pièce, le premier par nom : aucune de ces classes n'a la priorité. | R12 : l'ordre alphabétique est le seul qui ne dépende de rien. |
| Nom de l'écran proposé | Celui de la pièce, coupé à 100 caractères, rendu unique parmi les écrans qui existent (sans casse, accents ni espaces autour) par un numéro : « Salon 2 », « Salon 3 ». | `name_taken` à la validation serait une mauvaise surprise : la proposition est valide telle quelle pour `screens/create`. |
| Comparaison des noms | `text.fold` (module à part) sert au rang, à l'en-tête et au nom unique. `edit.py` du lot 2 a sa propre `_plain`, identique. | Rien d'autre que cette duplication ; à unifier quand un lot touchera à `edit.py`. |
| `rooms.async_listen` | Prend la liste des domaines et le délai en paramètres, et `_area_id` devient `area_id_of`, public. Le catalogue l'appelle avec les domaines de la table et `sensor`, et 1 s. | Le même regroupement que pour les pièces du mur, sans copie. Le comportement des pièces du mur n'a pas changé. |

## R30. Lot 4 : ce que le plan laissait ouvert, et ce qui a été précisé

Écrit pendant le lot 4 (le mur lit le document enrichi). Le contrat du mur ([contracts/wall.md](./contracts/wall.md)) n'est changé que pour dire que le repli `?screen=<id>` est écrit ; le reste ci-dessous précise des cas que le plan ne disait pas, ou un écart.

| Point | Ce qui est fait | Raison |
| --- | --- | --- |
| Carreau d'un écran absent du document (T047, dernier cas) | **Écart au plan** : `pagesOf` ne l'écarte pas. Il reste sur la page « Maison », et le mur le dessine « Pièce introuvable », comme avant. Un test le dit. | Le serveur retire ces carreaux quand il supprime un écran (R25), donc un document 1.2 n'en porte pas. Un document 1.1 écrit à la main peut en porter un : l'écarter changerait le dessin d'un document 1.1, ce que T053 interdit, et casserait un test du mur qui existe (« Room not found »). La spécification (« le mur ne sait pas montrer un carreau vers un écran qui n'existe plus ») parle de ce que l'éditeur écrit, pas de ce que le mur tolère. |
| La météo de l'en-tête « Maison » | Une page « Maison » de `WallPage` porte `weather` (celle de la page commune ou celle de la page propre) ; l'en-tête du mur la lit là, puis retombe sur la première météo de la maison. Une page d'écran n'a pas de `weather`. | T047 demande de tester « météo propre » sur `pagesOf` : la météo doit donc sortir de `pagesOf`. Le lot 8 (éditeur) la lira au même endroit. |
| Une page « Maison » propre et vide | Elle n'est pas montrée, même si la page commune a des carreaux. | C'est la règle de toute page « Maison » du mur (rien dessus, pas de page) ; une page propre vide est donc la façon de ne pas avoir de page « Maison » sur un écran. À reprendre au lot 8 si l'éditeur ne doit pas la proposer. |
| « Rappeler les lumières allumées » (T050) | Quand `remind_lights` vaut `false`, la veille garde l'heure, la date et la température, et n'écrit plus la phrase des lumières, « Tout est éteint » comprise. Le code est dans `zellige-wall.ts` (`renderSleep`), pas dans `sleep.ts` comme le disait la tâche : c'est là qu'on compose la ligne, `sleepView` ne reçoit que du texte. | Le contrat parle d'un point de couleur : la veille de la spécification 002 n'en dessine pas, seul le texte du nombre existe. Le contrat le dit maintenant. |
| Un mur ouvert par adresse | `asked` (l'écran de l'adresse) remplace la mémoire du panneau pour cette fenêtre : la mémoire n'est ni lue ni écrite. Pas de liste d'écrans (appui long sans effet). Un `<id>` inconnu, ou un écran supprimé pendant qu'on le regarde, donne l'écran d'attente **sans liste**, avec les mots « En attente d'un écran » et « Crée-en un dans l'onglet Zellige de Home Assistant ». Visiter une pièce depuis la page « Maison » et revenir fonctionne comme sur un panneau. La veille s'allume comme sur un panneau. | Les textes sont ceux qui existent déjà (aucune clé nouvelle). La veille : c'est ce que montre le vrai mur, et l'aperçu doit lui ressembler. |
| Lire l'adresse | `/<id>` ou `/<id>/` : le premier morceau du chemin ; ce qui suit est ignoré. Le chemin de `route` passe avant `?screen=<id>`. Un changement de `route` pendant que le mur est ouvert remet la première page et ferme ce qui était ouvert. | Un `route` change d'objet à chaque mise à jour de Home Assistant : on ne réagit qu'à un changement d'identifiant. |
| Se signaler (lot 12) | Le mur expose `openedByAddress` (vrai quand une adresse a demandé l'écran). Le lot 12 y renonce au signal : `if (this.openedByAddress) return`. Rien n'est envoyé par ce lot. | Contrat, point 4 : une fenêtre de contrôle n'est pas un panneau. |
| Le repli de T054 | Écrit, testé, et **actif en même temps** que le chemin : `screenInAddress()` dans `shared/src/parent.ts` lit `window.parent.location.search`, puis `window.location.search` si la fenêtre parente refuse. | « Que le mainteneur n'ait qu'à choisir ». Garder les deux demande un fichier (`address.ts`, 17 lignes) et 0,25 ko ; en retirer un est mécanique (contracts/wall.md, point 3). |
| `parent.ts` et les tests | `sleep.test.ts` remplaçait tout `@zellige/shared/parent` par `reloadPage` seul : il donne maintenant aussi `screenInAddress`. | Une ligne de plus dans un test existant, parce que le module a une fonction de plus. |
| L'instantané de T053 | Dix fichiers dans `frontend/wall/test/__snapshots__/` (79 ko), écrits **avec le mur d'avant ce lot** (commit « Record how the wall draws a document of version 1.1 ») puis relus sans changement après. Chaque écran des deux documents (le fichier 1.1 de `tests/data/` et `script/example_screens.json`), éveillé et endormi, dix minutes après ; le même document passé en 1.2 (`rev`, `remind_lights: true`, `home: null`) donne le même dessin, comparé en direct. Le fuseau est fixé à UTC et l'heure aussi. | Un instantané enregistré après coup ne prouverait rien. Il couvre 32 des 33 domaines dans le document d'exemple. |

**Lu dans le code installé** (`homeassistant` 2026.12.3, `home-assistant-frontend` 20261125.7), pour préparer T054 : le serveur répond par la page de Home Assistant à `/zellige_wall/<n'importe quoi>` tant que le premier morceau est un panneau enregistré (`components/frontend/__init__.py`, `IndexView.resolve`) ; le frontend donne `route` à l'élément du panneau, et dans un iframe l'envoie par `registerIframe` puis `setProperties` (`ha-panel-custom`). Rien de cela ne dit ce que contient `route.path` : c'est ce que T054 regarde.

**Vu dans un navigateur, sans Home Assistant** (le mur construit, chargé dans une page d'essai avec un faux `hass`) : la page « Maison » propre et sa météo ; `route` à `/kitchen`, `/attic` et `?screen=kitchen` ; la veille avec et sans rappel ; et le mur **d'avant ce lot** devant un document 1.2 qui porte `home` et `remind_lights: false` : aucune erreur, la page commune, les lumières toujours dites. Ce n'est pas T054 ni T055 : il manque Home Assistant lui-même.

**Hors du lot, à savoir pour T055** : aucun des deux écrans de `script/example_screens.json` n'a de page « Maison » propre (`home`) ni de `remind_lights` à faux, alors que le « visible à la fin » du lot dit que l'écran d'exemple en a une. Le mur la dessine (vu et testé), mais le Home Assistant d'essai n'a rien à montrer tant qu'on n'a pas ajouté une page propre à un écran d'exemple (ou créé l'écran par l'éditeur, lots 8 et 9). Je n'ai pas touché au fichier : il est à `script/` et dans le périmètre d'un autre lot.

**Poids** (gzip, niveau 9) : script du mur 61 523 → 61 770 octets (+247), script de l'éditeur 41 206 → 41 219 (+13). Budget tenu de loin.


## R31. Lot 5 : ce que le plan laissait ouvert, et ce qui a été précisé

Écrit pendant le lot 5 (la coque de l'éditeur et la liste des écrans). Aucun contrat n'est changé ; les points ci-dessous sont des écarts ou des précisions, chacun avec sa raison.

| Point | Ce qui est fait | Raison |
| --- | --- | --- |
| Le filtre « Avec suggestions » (T064, T065) | **Écart au plan** : pas dans ce lot. La ligne dit « N écrans muraux » seulement ; la carte n'a ni état du panneau ni « Rien à signaler » ni « N suggestions ». | Un filtre sur des suggestions qui n'existent pas encore filtrerait toujours rien, et ses chiffres seraient faux. Le filtre, le nombre de suggestions en attente (FR-010) et la pastille de la carte arrivent avec les suggestions, au lot 13 (T149, T159) ; l'état du panneau, au lot 12. |
| Le thème sur la carte | La carte dit « Mode auto », « Mode clair » ou « Mode sombre », sans nom de thème. | Les maquettes disent « Citron · mode auto » ou « Lin · mode clair », mais le choix de thème est un écart déjà signalé (maquettes.md) : il n'y a qu'un thème, Citron. |
| Les six textes de l'onglet vide | Retirés de `config_panel` : `title`, `installed`, `menu`, `version`, `browser`, `size`. La version, le navigateur et la zone d'affichage restent dans un pied de page discret (`editor_common_version`, `_browser`, `_size`), et le bouton du menu a son texte (`editor_common_menu`). | La phrase « Zellige est installé. Aucun écran n'a été créé » n'a plus de sens quand l'éditeur existe ; les trois lignes du pied de page sont celles qu'a promises le socle (FR-008 de la spécification 001). Aucun autre code ne lisait les six clés. |
| Comment écrit le sauvegardeur (`saving.ts`) | Un seul envoi à la fois par objet ; ce qui arrive pendant un envoi part en un seul envoi après lui. Le serveur envoie l'événement de la nouvelle version **avant** sa réponse : un événement reçu pendant un envoi est ignoré, et à la réponse on regarde si la version du serveur dépasse celle qu'il vient de rendre (quelqu'un a écrit juste après : « a changé ailleurs »). `not_found` vaut « a changé ailleurs » (l'écran a été supprimé). Un code d'erreur inconnu donne « Non enregistré » avec la phrase générale. « Réessayer » renvoie la copie telle qu'elle est, geste en attente compris. | R19 disait l'ordre des choses sans dire le cas de l'événement qui précède la réponse, ni celui d'un écran supprimé ailleurs. Sans cela, l'éditeur se déclarerait en conflit avec lui-même à chaque écriture. |
| Hors connexion | À la coupure : l'état passe à `offline`, la copie revient à ce que le serveur avait, rien n'est gardé. Au retour : la copie n'est pas réécrite tant que le serveur n'a pas renvoyé l'état réel (ce que l'abonnement fait tout seul) ; un geste est refusé jusque-là. Une réponse qui arrive après la coupure est ignorée. | FR-008 : « ne garder aucun geste pour plus tard et revenir seul à l'état réel ». |
| Les routes | `list`, `create`, `screen` et `suggestions` (avec `id`), `settings`, `panels`. L'éditeur ouvre la copie de l'objet d'une route qui en écrit un (`screen`, `suggestions`, `settings`) et la ferme en la quittant ; si l'écran demandé n'existe pas (ou plus), il montre la liste. Les routes dont le lot n'est pas arrivé montrent une phrase simple et un bouton « Retour », jamais une page vide. | La route table est dans `views.ts`, un paragraphe par route, pour que chaque lot ne touche que le sien (plan.md). |
| L'indicateur et les bandeaux | L'indicateur (`zellige-ed-status`) est dans la barre du haut quand la route écrit un objet ; il se tait pour « Connexion perdue » et « a changé ailleurs », qui ont leurs bandeaux. Le bandeau « a changé ailleurs » est celui de la route ouverte, avec « Recharger » ; si l'objet a disparu, « Recharger » ramène à la liste. | Un seul endroit pour le dire, que les lots 7 et 10 n'ont qu'à déplacer dans leur en-tête. Le texte dit « cet écran » : le lot 10 ajoute le sien pour les réglages de l'installation. |
| Le brouillon (T063) | `store/draft.ts` : un écran sans `id` ni `rev`, un indicateur « touché », `edited` (rend un nouvel objet) et `needsConfirmation`. La coque ne le tient pas : le lot 6 (création) le tient dans sa vue et demande la confirmation en quittant, le lot 7 sait l'éditer. | Quitter demande une confirmation (FR-017) : celui qui tient le brouillon est celui qui sait ce qu'il quitte. |
| Les carreaux illisibles (T066) | La coque les dit à l'ouverture d'un écran (« N carreaux n'ont pas pu être lus. Ils seront retirés au prochain enregistrement de cet écran. », avec « Compris »), jamais deux fois pendant la même ouverture, et avant toute écriture puisqu'on ne peut rien écrire avant d'avoir ouvert. Ce n'est pas bloquant. Le nombre de la page « Maison » commune (`unreadable.home`) est lu par le store, mais pas dit : le lot 9 le dira de la même façon. | R20 : « l'éditeur le dit avant ». |
| L'aperçu (`zellige-ed-preview`) | Il dessine une page d'un écran avec `zellige-page` en lecture seule, dans le mode de l'écran. Il mesure sa largeur et se met à l'échelle de 480. Son en-tête est composé comme celui du mur (`lightsPhrase`, `measuresOf`, `openBadge`, `clockText`), **recopié** de `zellige-wall.ts` plutôt que partagé. L'heure de l'en-tête est celle du dernier dessin, elle n'avance pas. | `zellige-wall.ts` est le fichier du lot 4 (en cours en même temps) : le refactorer ici aurait forcé un conflit. À partager plus tard si on le veut. |
| « Une page Maison » sur la carte | Le nombre de pages dit « et la page Maison » si `pagesOf(layout, écran, écran)` rend une page `home` : la règle même du mur, pas une copie. | Le lot 4 a changé cette règle (page propre, carreau de la pièce retiré) : lire `pagesOf` évite qu'elles divergent. |
| La langue de la page | La langue de l'iframe est `fr` quand la langue de Home Assistant commence par `fr`, `en` pour toute autre : les textes de l'éditeur n'existent qu'en anglais et en français, et la page doit dire dans quelle langue elle est écrite. Les nombres et les noms viennent de Home Assistant. | T061, FR-057. |
| Le test des droits (T068) | `get_panels` d'un compte administrateur contient `zellige` et `zellige_wall` ; celui d'un compte sans droits ne contient que `zellige_wall`. Un compte sans droits n'a donc pas l'onglet. Le refus de l'adresse `/zellige` elle-même est fait par l'interface de Home Assistant, pas par le serveur (qui sert sa page à tous) : il n'est pas testé ici, et reste à voir dans le Home Assistant d'essai (T070). | Le serveur ne refuse pas `/zellige` : il sert la page d'index de Home Assistant à quiconque, et c'est l'interface qui ne montre pas un panneau réservé. |

**Vu dans un navigateur, sans Home Assistant** (l'éditeur construit, chargé dans une page d'essai avec un faux `hass` et un faux serveur qui répondent comme l'intégration ; la page n'est pas dans le dépôt) : l'état vide ; la liste de trois écrans (clair, sombre, automatique) ; clair et sombre, en anglais et en français ; « Connexion perdue » (la liste grisée, le retour tout seul) ; un téléphone de 390 px (le bouton du menu, les cartes l'une sous l'autre) ; un écran ouvert avec l'indicateur « Enregistrement… » puis « Enregistré », « Non enregistré » avec la raison et « Réessayer », le bandeau « a changé ailleurs » puis « Recharger », et le même quand l'écran est supprimé (retour à la liste) ; les carreaux illisibles ; aucun appel de `callService`. Ce n'est pas T070 : il manque Home Assistant lui-même, pour le rechargement de Zellige et le compte sans droits.

**Poids** (gzip, niveau 9) : script de l'éditeur 41 189 → 47 177 octets (+5 988) ; total de ce que l'éditeur télécharge (script, polices, licence) 105 383 → 111 371 octets. Limites : 100 000 pour les scripts, 200 000 en tout, avertissement à 90 000 : on est à 47 % et 56 %.

## R40. Lot 6 : ce que le plan laissait ouvert, et ce qui a été précisé

Écrit pendant le lot 6 (créer un écran depuis une pièce). Aucun contrat n'est changé : le lot n'ajoute ni commande ni code d'erreur, seulement des éléments, des événements internes et des textes (`contracts/names.md`). Les points ci-dessous sont des écarts ou des précisions, chacun avec sa raison.

| Point | Ce qui est fait | Raison |
| --- | --- | --- |
| Le départ « Écran vide » (T072) | **Écart au plan** : la carte est montrée, mais grisée, avec « Cette partie de l'éditeur n'est pas encore disponible ». Un seul endroit à changer pour l'allumer, l'appel de `renderStart('empty', …)` dans `create/new-screen.ts`, que le lot 11 remplace. | La maquette ED-2 montre deux départs. Cacher le second ferait une fenêtre différente de celle qu'on a validée ; l'allumer promettrait un écran qu'on ne sait pas encore créer. |
| La fenêtre « Nouvel écran » | Un `<dialog>` natif ouvert par `showModal()` : le fond, l'ordre du clavier et la touche Échap sont ceux du navigateur (le plancher de l'éditeur, Chrome 100, le gère). La liste reste dessinée derrière, comme sur ED-2. Échap, la croix, « Annuler » et un appui sur le fond font la même chose : retour à la liste, sans confirmation puisque rien n'a été fait. Les choix (départ, pièce, mode) sont de vrais boutons radio, rendus en pastilles : les flèches et Tab sont ceux du navigateur. | Pas de composant de fenêtre à écrire ni à tenir ; la fenêtre de confirmation en quittant (plus bas) est la même sorte de fenêtre. |
| Pas de choix de thème | La fenêtre ne demande que la pièce et le mode. | Déjà signalé dans `maquettes.md` : il n'y a qu'un thème, Citron. |
| Les pièces proposées | Celles dont aucun écran n'a le `area_id` ; celles qui ont leur écran sont nommées en une phrase (« Salon, Cuisine et Chambre ont déjà leur écran », la liste est écrite par `Intl.ListFormat` dans la langue de Home Assistant). La première pièce qui a au moins un appareil est choisie d'avance. Une pièce à « 0 appareil » se choisit mais « Générer l'écran » est grisé et la phrase dit pourquoi. Aucune pièce dans Home Assistant, ou toutes déjà prises : « Depuis une pièce » est grisé avec sa phrase. Catalogue pas encore arrivé, ou connexion coupée : « Chargement… » ou « Générer » grisé. | Les cas limites de la spécification, tous dits plutôt que cachés. |
| Ce que « Seront placés » dit avant la proposition | Lu dans le catalogue, avec les règles de `async_propose` : niveau 1 seulement, la colonne `find` de la table des domaines (`device` pour les appareils, `area` pour les scènes et actions, `hand` jamais), et « Tout éteindre » si la pièce a une lumière sans `why` ou avec `secondary`. Le nombre d'appareils d'une pièce est celui de `summary.devices` du serveur (les scènes et actions n'y sont pas). Tout est dans `create/rooms.ts`. | La phrase doit exister avant d'avoir demandé la proposition, et une proposition de plus par pièce survolée serait absurde. Les deux règles sont recopiées, pas partagées : un test compare la phrase au catalogue de la maison d'essai. |
| Les phrases de raison (T075) | Un texte par code. Deux disent le nombre (`adjusted_often`, `large_limit` : « Réglé 41 fois en 30 jours ») ; les cinq autres sont des phrases fixes (`state_glance`, `toggle_only`, `domain_shape`, `scene`, `lights_off`). Un nombre absent là où il en faut un, ou un code qu'un serveur plus récent enverrait, retombe sur la phrase de `domain_shape` (« Sans historique : la taille de ce genre d'appareil ») : aucun chiffre n'est inventé et aucun texte ne vient du serveur. | `state_glance` et `toggle_only` envoient un nombre (réglages, changements d'état) qui peut valoir 0 ou 1 : « Réglé 0 fois » serait vrai et trompeur. Si le mainteneur veut le nombre, il suffit d'ajouter `{count}` à deux textes et à `TEXT_VALUES`. |
| Ce que dit la proposition | Un aperçu par page (`zellige-ed-preview`, le dessin du mur), nommé « <nom> 1 », « <nom> 2 », avec « N cellules, page pleine » ou « N cellules, K places libres » (douze places, un grand carreau en prend quatre, un moyen deux). « Comment les tailles sont choisies » (grand, moyen, petit) et une phrase pour la qualité de l'historique (complet, partiel, aucun). « Pourquoi ces tailles » : les cinq premières lignes, puis « Voir les N » et « En voir moins » ; une ligne n'existe que si son carreau est sur une page. Le nom d'un appareil est celui que Home Assistant lui donne, sinon celui du catalogue, sinon son identifiant. `unplaced` est dit en une phrase qui nomme la limite de cinq pages et la place d'attente, « Pas encore placés ». | FR-016, FR-018, FR-019, maquette ED-8. |
| « Après validation » | Le texte dit seulement ce qui est vrai aujourd'hui : l'écran ne change plus sans toi. Il ne parle pas des suggestions. | Les suggestions arrivent au lot 13 ; une phrase qui les promet serait fausse jusque-là. Le lot 13 ajoute la sienne. |
| Le brouillon et « Retoucher d'abord » (T074) | `create.ts` tient le brouillon (`draftOf({ ...proposition.screen, mode })`) ; « Valider » envoie le brouillon tel qu'il est, pas la proposition telle qu'elle est venue. Quitter (« Annuler » ou la flèche de retour) après un changement du brouillon ouvre une fenêtre de confirmation (« Quitter sans créer cet écran ? », « Continuer à retoucher » / « Quitter ») ; sans changement, aucune question. **Le point d'accroche du lot 7** : `renderTouchUp()` dans `create/proposal.ts` (rend `nothing`, entre « Annuler » et « Valider ») et la propriété publique `draft` de `zellige-ed-create` ; le lot 7 écrit le bouton, ouvre l'éditeur d'écran sur le brouillon et le rend avec `edited`. | FR-017 : celui qui tient le brouillon est celui qui sait ce qu'il quitte (R31). |
| Qui voit la proposition avant « Valider » (T076, SC-004) | Personne : la proposition n'existe que dans la page. Le seul appel est `zellige/proposal/get`, qui ne garde rien (lot 3) ; `zellige/screens/create` part une fois, à « Valider ». Les tests montent l'éditeur entier sur un faux serveur et vérifient la liste des commandes envoyées, la disposition du serveur avant et après, et qu'« Annuler », la flèche, la croix, Échap et une réponse tardive n'écrivent rien. | SC-004. |
| Les réponses tardives | Chaque demande a un numéro ; une réponse arrivée après « Annuler » (ou après que la page a quitté) est ignorée. Pendant la création, « Annuler » et la flèche sont grisés et « Valider » devient « Enregistrement… » : un double appui n'écrit qu'une fois. | Sans cela, un écran apparaîtrait après que la personne a dit non. |
| Les erreurs | Proposition : `not_found` (« Cette pièce n'existe plus »), `empty_area` (« Cette pièce n'a aucun appareil à placer ») sans « Réessayer » ; `not_loaded` et `unauthorized` disent la phrase d'`errors.ts` ; tout autre échec : « La proposition n'a pas pu être faite », avec « Réessayer ». Création : `errorKey` (nom déjà pris, écran refusé, droits…), la proposition reste à l'écran et « Valider » reste possible. | FR-057 : une phrase par cause, jamais le message de Home Assistant. |
| Après « Valider » | Retour à la liste. L'écran créé y arrive par l'abonnement à la disposition (le serveur envoie l'événement avant sa réponse). On n'ouvre pas l'écran : la spécification dit seulement « l'écran est dans la liste, avec son aperçu ». | Quickstart, lot 6. |
| Les textes | 83 textes `editor_create_*` et 7 `editor_reason_*`, en anglais et en français (cellules, tutoiement). Les noms des domaines à placer (« 2 lumières », « 1 prise », « 1 chauffage ») sont 28 textes, un singulier et un pluriel par domaine de la table, écrits en toutes lettres pour que le test des textes les voie. Réemployés : `wall_lights_off`, `wall_close`, `editor_list_pages_*`, `editor_common_*`. | Le test des textes (`strings.test.ts`) : pas de pluriel ICU, chaque clé citée en clair dans le code, les mêmes valeurs dans les deux langues. |

**Vu dans un navigateur, sans Home Assistant** (l'éditeur construit, chargé dans une page d'essai avec un faux `hass` et un faux serveur qui répondent comme l'intégration ; la page n'est pas dans le dépôt, le port 8123 n'a pas été touché) : la fenêtre en anglais et en français, large et sur un téléphone de 375 px (le pied de la fenêtre reste à portée en défilant) ; six pièces (une avec écran, une à « 0 appareil », une de douze appareils, une de soixante-dix, deux de deux à quatre) ; Échap ; la proposition d'une pièce de douze appareils (trois pages dans la page d'essai, en mode sombre) ; celle de soixante-dix, avec la limite de cinq pages dite et les seize appareils nommés ; sans historique, en français ; « Annuler » (rien n'est écrit) ; « Valider » (un seul `screens/create`, l'écran est dans la liste avec son aperçu, aucun `callService`) ; la confirmation en quittant un brouillon touché. **Ce n'est pas T078** : le faux serveur de la page d'essai refait à peu près les règles du serveur (douze places, cinq pages, grands d'abord), il ne les exécute pas. Il manque Home Assistant lui-même : le vrai `--large-room`, l'absence réelle d'enregistreur, un panneau qui voit l'écran créé.

**Mesures (T077)** : côté page, sur la copie construite dans Chrome, du clic sur « Générer l'écran » à tous les aperçus dessinés : de 17 à 99 ms pour la pièce de douze appareils, de 92 à 135 ms pour celle de soixante-dix (cinq pages), sans délai du faux serveur (cinq essais chacune, volet du navigateur masqué, donc à prendre comme un ordre de grandeur). Côté serveur, le lot 3 a mesuré de 15 à 400 ms (SQLite en mémoire, R27) : SC-002 (moins de 3 s) a de la marge d'un facteur sept au pire, mais **la mesure de bout en bout sur un vrai Home Assistant n'est pas faite**.

**Poids** (gzip, niveau 9) : script de l'éditeur 51 788 → 59 271 octets (+7 483, après la fusion du lot 10) ; script du mur inchangé (62,65 ko selon Vite) ; total de ce que l'éditeur télécharge (script, polices, licence) 115 982 → 123 465 octets. Limites : 100 000 pour les scripts, 200 000 en tout, avertissement à 90 000 : on est à 59 % et 62 %. Les textes du lot pèsent 1 486 octets compressés (l'anglais seul est dans le paquet : le français vient de Home Assistant), le reste est du code et du style. Ce lot est le plus gros de l'éditeur jusqu'ici ; les lots 7, 8, 9, 11, 12 et 13 s'ajoutent encore : si l'avertissement de 90 000 se déclenche, il faudra regarder où va le poids avant de couper quoi que ce soit.

## R60. Lot 10 : ce que le plan laissait ouvert, et ce qui a été précisé

Écrit pendant le lot 10 (les réglages de l'installation). Aucun contrat n'est changé ; les points ci-dessous sont des précisions ou des écarts, chacun avec sa raison.

| Point | Ce qui est fait | Raison |
| --- | --- | --- |
| La liste de couleurs (T126, T129) | **Provisoire.** La valeur par défaut du plan, dans un seul fichier de valeurs, `frontend/shared/src/theme/palette.ts` : `yellow` (`#FFE14D`, en premier), `amber`, `coral`, `rose`, `violet`, `blue`, `teal`, `green`. T126 reste ouverte : le mainteneur choisira la liste ; pour la changer, on change ce fichier et les huit textes `editor_install_color_*`. | Le plan donnait une valeur par défaut à confirmer. Les identifiants ne s'écrivent jamais dans le document, qui garde la valeur `#RRGGBB`. |
| Le préfixe des textes | **Écart au plan** : `editor_install_*` et non `editor_installation_*` (T129). | La consigne du lot : un préfixe court, qui ne se confond pas avec `editor_common_*`. |
| Le dossier | `frontend/panel/src/installation/` (T128) : `installation.ts` (la page, élément `zellige-ed-installation`), `example.ts` (l'écran d'exemple et ses appareils inventés), `blend.ts` (la mise en garde). | Le plan nomme `installation/` ; la route reste `settings`. |
| La page | Une carte « Couleur » (huit pastilles, puis « Autre couleur » qui ouvre un code `#RRGGBB` et le sélecteur du navigateur), l'avertissement, deux aperçus côte à côte (mode clair et mode sombre) ; une carte « Style d'icônes » (deux choix, chacun avec six icônes d'exemple) ; « Revenir à l'origine ». Même cartes, mêmes marges, même bouton et mêmes bandeaux que la liste. Pas de bouton « Enregistrer » : chaque choix s'écrit, par le sauvegardeur, et l'indicateur de la barre dit « Enregistrement… » puis « Enregistré ». | Aucune maquette de cette page : elle reprend le style des cartes de ED-5. Un choix est un geste (une couleur, un style) : l'enregistrement automatique est la règle des autres vues. |
| L'aperçu avant enregistrement | L'aperçu dessine la **copie locale** du document (celle que le sauvegardeur tient déjà), qui change au geste ; il n'attend pas la réponse du serveur. Si l'écriture échoue, la copie revient à ce que le serveur a et l'indicateur le dit. | FR-044 : voir avant d'enregistrer ; le sauvegardeur a déjà ce comportement. |
| L'écran d'exemple | Un seul écran de sept appareils inventés (lampes, volet, prise, serrure, capteur), rendu deux fois par `zellige-ed-preview`, dans les deux modes. Il a son propre `hass` : seulement les états et les fonctions de mise en forme, **ni `callService` ni `callWS`**. | L'aperçu ne doit montrer ni la maison de la personne ni piloter quoi que ce soit. Le test vérifie que rien n'est appelé. |
| Le style d'icônes de l'aperçu | `iconBodyIn(style, nom)` dans `shared/src/icons.ts` dessine une icône dans un style donné ; `iconBody(nom)` reste le style de l'installation, inchangé. | Les deux choix montrent chacun leurs six icônes en même temps, alors que le style de l'installation n'est qu'un. |
| La mise en garde (« très claire ou très foncée ») | Une distance entre couleurs dans l'espace CIELAB (CIE76), de la couleur au papier et à une cellule du mode ; **moins de 25, on avertit** (`blend.ts`). L'avertissement dit le mode, reste permis et renvoie à l'aperçu. | Le contraste du texte est déjà garanti par le thème. Ici, la question est de distinguer une cellule allumée d'une cellule éteinte : le jaune de départ n'est qu'à 1,15 pour 1 du papier, donc un rapport de contraste le déclarerait invisible. La distance, elle, compte la teinte. Seuil calé : la plus petite distance de la liste est 48,9 ; un blanc cassé, un presque noir, `#CCCCCC` et `#444444` passent sous 25. |
| Le texte posé sur la couleur | Rien de nouveau : `accentOf(couleur).ink`, noir ou blanc à 4,5 pour 1 au moins. Un test le vérifie pour chaque couleur de la liste et pour des extrêmes. | FR-043. |
| « Revenir à l'origine » | Écrit `{ color: '#FFE14D', icons: 'zellige' }` en un geste ; grisé quand c'est déjà le cas. | FR-043. |
| Hors connexion et « a changé ailleurs » | Les choix sont grisés (`fieldset` désactivé). Le bandeau « a changé ailleurs » dit « Les réglages de l'installation ont changé ailleurs » au lieu de « cet écran » : `zellige-panel.ts` choisit la phrase selon la cible. | La phrase commune parle d'un écran. |
| Ce que le mur lit | Le mur lit déjà `layout.settings.color` et `.icons`. Un test monte un mur et l'éditeur sur le même faux serveur, change la couleur, le style et fait « Revenir à l'origine », et vérifie que le mur suit sans rechargement (`--accent`, le texte posé dessus, les icônes). | T130, FR-045. |
| `zellige/icons/get` depuis l'éditeur | La page demande les dessins de Home Assistant des six icônes d'exemple, une fois. C'est la seule question que l'éditeur pose en dehors du document ; `zellige-panel.test.ts` (« ne commande aucun appareil et n'écrit rien ») est ajusté pour la laisser passer et refuse toute autre commande. | Montrer le style « Home Assistant » demande ces dessins. |

**Vu dans un navigateur, sans Home Assistant** (l'éditeur et le mur construits, chargés ensemble dans une page d'essai avec un faux `hass` et un faux serveur ; la page n'est pas dans le dépôt, le port 8123 n'a pas été touché) : la page en anglais et en français, claire et sombre ; une pastille (l'aperçu et le mur changent, « Enregistrement… » puis « Enregistré ») ; « Autre couleur » avec un code, avec l'avertissement clair et sombre ; les deux styles d'icônes ; le bandeau « a changé ailleurs » avec les choix grisés ; une largeur étroite. Ce n'est pas T070 ni la vérification dans l'instance de développement partagée : il manque Home Assistant lui-même (les droits d'un compte réel, le rechargement de l'intégration), et un seul mur a été ouvert à côté de l'éditeur (tous les murs lisent le même flux). T131 (lisibilité sur un vrai panneau) reste à faire.

**Poids** (gzip, niveau 9) : script de l'éditeur 47 316 → 51 788 octets (+4 472) ; script du mur 61 754 → 61 753 (−1) ; total de ce que l'éditeur télécharge (script, polices, licence) 111 510 → 115 982 octets. Limites : 100 000 pour les scripts, 200 000 en tout, avertissement à 90 000 : on est à 52 % et 58 %.

[naming]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/entities/naming.md
[registry]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/entities/registry.md
[number]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/entities/number.md
[sensor]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/entities/sensor.mdx
[entries]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/config-entries.md
[dyn]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/quality-scale/dynamic-devices.md
[stale]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/quality-scale/stale-devices.md
[unavailable]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/quality-scale/entity-unavailable.md
