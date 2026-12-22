# Recherche de l'affichage mural

Les règles citées (`A-…`, `B-…`, `C-…`) sont dans [docs/home-assistant/](../../docs/home-assistant/). « Lu dans le code » veut dire : dans les paquets installés par `uv.lock` (`homeassistant` 2026.12.3, `home-assistant-frontend` 20261125.7), le 2026-12-21. Les pages de documentation citées ont été lues le même jour, au commit de [sources.md](../../docs/home-assistant/sources.md).

## R1. L'adresse du mur, absente de la barre latérale

**Décision.** Un second panneau, `zellige_wall`, enregistré par `panel_custom.async_register_panel` **sans titre ni icône de barre latérale**, avec `require_admin=False`, `embed_iframe=True`, `handle_safe_area=False`.

**Raisons.** FR-025 demande une adresse ouverte à tous et absente de la barre latérale. Lu dans le code : la barre latérale n'affiche que les panneaux qui ont un titre (et `show_in_sidebar` non faux) ; `panel_custom` ne transmet pas `show_in_sidebar`. Le chemin n'a pas de trait d'union (A-29). Les marges de sécurité restent à Home Assistant (A-30, B-28) : à revoir sur un vrai panneau.

**Non documenté.** La doc ne dit pas qu'un panneau sans titre reste hors de la barre. Le choix reste dans `panel.py`, avec un test. Si Home Assistant change, le mur apparaît dans la barre latérale, sans rien casser.

**Écarté.** Masquer le panneau par `frontend/update_panel` : c'est un réglage d'administrateur, écrit à part. Une stratégie de tableau de bord : écartée par décision.

## R2. Le stockage des écrans

**Décision.** Un seul `Store` de clé `zellige.layout`, version 1.1, qui tient un seul document : écrans, page « Maison », réglages communs ([data-model.md](./data-model.md)). Chargé une fois, gardé dans `hass.data` sous une `HassKey` (A-19), validé avec le même schéma à l'écriture et à la lecture (A-20, A-39).

**Lecture d'un document abîmé.** Un document dont la forme générale est fausse arrête la mise en place avec une erreur traduite (A-15). Un carreau invalide (place prise, taille que le domaine n'a pas, domaine inconnu) est écarté et noté dans le journal : sa place reste vide (cas limite de la spécification).

**Écarté.** Un fichier par écran : plus de fichiers à effacer et à migrer, pour quelques écrans.

## R3. Les commandes WebSocket

**Décision.** Quatre commandes, détaillées dans [contracts/websocket.md](./contracts/websocket.md) :

| Commande | Qui | Fait |
| --- | --- | --- |
| `zellige/layout/subscribe` | tout compte | envoie le document et l'empreinte du mur, puis à chaque changement |
| `zellige/layout/save` | administrateurs | remplace le document, validé |
| `zellige/rooms/subscribe` | tout compte | envoie ce que le mur montre des pièces, puis à chaque changement |
| `zellige/icons/get` | tout compte | rend les tracés d'icônes de Home Assistant demandés |

**Pourquoi une écriture avant l'éditeur.** Le mur doit suivre un écran modifié sans rechargement (FR-029) et les écrans d'exemple doivent entrer dans un Home Assistant qui tourne (FR-030). Les tests passent par les interfaces de Home Assistant (constitution, principe V) : il faut une commande. L'éditeur la reprendra et pourra en ajouter de plus fines.

**Écarté.** Écrire le fichier de `.storage` à la main : Home Assistant ne le relit pas en marche, et rien ne le validerait.

## R4. Les pièces

**Décision.** `zellige/rooms/subscribe` rend d'un bloc les noms des pièces et, avec leur pièce, les lumières à éteindre, les ouvertures, les capteurs de sécurité, les alarmes, les personnes et les météos. Le mur n'interroge aucun registre (décidé).

- La pièce d'une entité est la sienne, sinon celle de son appareil (`DeviceEntry.area_id`, A-34). Le cas des appareils enfants est à vérifier dans le code au moment d'écrire `rooms.py`.
- Ouvertures : `binary_sensor` de classe `door`, `window`, `garage_door` ou `opening`, ni masqués ni de diagnostic.
- Sécurité : classes `smoke`, `gas`, `carbon_monoxide`, `moisture`, masqués compris ; seules les entités désactivées manquent.
- Lumières : sans catégorie et non masquées (FR-015).
- Une entité absente des registres (définie en YAML sans identifiant) compte aussi, sans pièce.
- Le bloc suit les droits de lecture du compte, entité par entité (décidé le 2026-12-21, choix délégué). Cela ne joue que pour un compte restreint. Les écrans enregistrés ne sont pas filtrés : ce sont ceux que l'administrateur a composés pour les murs.
- L'envoi est recalculé quand un registre change ou qu'une entité de ces domaines apparaît ou disparaît, avec un léger délai pour grouper.

## R5. Rester abonné

**Constat.** `hass.connected` est documenté ([objet `hass`][hass]). `subscribeMessage` rend une fonction de désabonnement ([données][data]). La bibliothèque `home-assistant-js-websocket` se réabonne seule après une coupure, mais une commande envoyée avant que Zellige soit rechargé échoue sans bruit.

**Décision.** Un seul module s'abonne, avec l'option `resubscribe: false` de la bibliothèque. Il surveille `hass.connected` : au retour de la connexion, il se réabonne, et réessaie tant que Home Assistant répond `not_loaded` ou `unknown_command` (B-18, B-19, SC-007).

**Non documenté.** L'option `resubscribe` n'est pas dans la doc de Home Assistant : elle reste dans ce module, avec un test. Sans elle, le pire est un abonnement en double.

**Vérifié** (2026-12-22, Home Assistant 2026.12.3 d'essai, T082). Zellige retire ses panneaux quand il est déchargé (A-13), et rien ne disait que l'interface de Home Assistant reste sur `/zellige_wall` pendant que le panneau manque. En rechargeant l'entrée de Zellige avec le mur ouvert, la page reste en place, ses carreaux aussi, et le mur reçoit ensuite un changement d'écrans sans être rechargé : il s'est réabonné seul.

## R6. Agir sur un appareil

**Décision.** `hass.callService(domaine, service, données, undefined, false)` : le dernier argument coupe le message d'erreur de Home Assistant, puisque le carreau montre l'échec (B-15). Lu dans le code : `(domain, service, serviceData, target, notifyOnError, returnResponse)`.

**Jamais de commande en attente.** La bibliothèque peut garder des messages pendant une coupure. Le mur n'appelle donc rien quand `hass.connected` vaut faux (FR-023).

**Affichage immédiat.** Le carreau montre l'état demandé jusqu'à ce que Home Assistant le confirme ; après 5 secondes, il revient à l'état précédent (FR-022). Une seconde commande remplace la première : la dernière volonté l'emporte.

## R7. La table des domaines

**Décision.** Un fichier `custom_components/zellige/domains.json` : pour chacun des 33 domaines, son gabarit et ses tailles. Le Python le lit pour refuser une taille impossible, le TypeScript l'importe à la construction. Un test le compare aux tableaux de [domaines.md](../../docs/produit/domaines.md) (constitution, principe III).

**Écarté.** Deux tables, une par langage : elles dériveraient.

## R8. Les gabarits

**Décision.** Chaque gabarit est une fonction sans effet : à partir du carreau, de l'état et de la langue, elle rend ce qu'il faut montrer (nom, mot d'état, chiffre, jauge) et ce que font l'appui, le rond et l'appui long. Un seul élément dessine les trois tailles.

**Raisons.** Chaque domaine se teste sans écran. SC-005 (aucune action risquée d'un appui) se vérifie pour tous les domaines et tous les états d'un coup.

## R9. Les icônes au trait

**Décision.** Les 297 dessins entrent dans `frontend/shared/icons/` tels quels, avec leur correspondance. La construction les met dans le script du mur.

**Raisons.** Mesuré : 46 ko de tracés, 10 ko compressés, dix fois sous le budget de code. Aucune requête de plus, aucun fichier à tenir en double.

**Écarté.** Un fichier d'icônes chargé à part : une requête et une empreinte de plus pour 10 ko.

## R10. Les icônes de Home Assistant sans Internet

**Décision.** La commande `zellige/icons/get` lit les fichiers d'icônes du paquet `hass_frontend`, que Home Assistant a déjà, et ne rend que les tracés demandés. Le mur n'en charge aucun autre (FR-038). Aucune dépendance nouvelle.

**Constat.** Lu dans le code : `hass_frontend/static/mdi/` contient un index (`iconMetadata.json`) et 52 paquets « nom → tracé ».

**Non documenté.** Cette disposition reste dans un module (`mdi.py`), avec un test sur le paquet installé. Si elle change, ou si l'icône manque, le mur dessine la sienne (cas limite de la spécification).

**Écarté.** Embarquer `@mdi/js` : une dépendance et plusieurs milliers d'icônes, pour en afficher vingt. Lire `/static/mdi/` depuis le mur : le même risque, côté vieux navigateur.

## R11. La police Onest

**Constat.** Licence SIL Open Font License 1.1 ([OFL.txt][ofl]) : la police peut être livrée avec le logiciel, avec son texte de licence. Le seul fichier du dépôt de Google Fonts est un TTF variable de 193 ko, trop lourd pour le budget.

**Décision.** Livrer les versions réduites (latin et latin étendu, au format WOFF2) que sert Google Fonts, avec `OFL.txt`. Le mainteneur a accepté le téléchargement le 2026-12-21 (deux fichiers de 34 ko et 28 ko, et la licence de 4 ko) ; ils sont dans `frontend/wall/fonts/`, tels que Google Fonts les sert, polices variables de graisse 100 à 900.

**Comment.** Les déclarations `@font-face` s'écrivent dans la page, pas dans l'ombre de l'élément (une police déclarée dans une ombre ne s'applique pas) : `font.ts` les ajoute une fois à `<head>`, avec les plages de caractères de Google Fonts, chacune sur son fichier. Les adresses des fichiers sont celles où l'intégration sert le dossier (`base` de `vite.config.ts`, égale à `STATIC_URL` et au dossier du mur de `const.py`) : `import.meta.url` les rendrait relatives au script, mais le script construit est contrôlé comme de l'ES2019, qui ne le connaît pas. La licence part dans la construction, à côté des polices (`assets/OFL.txt`). Le poids compte dans le budget (R15) ; la mesure à jour, la seule, est dans le guide de démarrage rapide (SC-008).

## R12. Les vieux navigateurs

**Décision.** Cible Chrome 67, comme l'onglet. En plus de ce que la construction abaisse, le code du mur évite ce que ce navigateur n'a pas : en JavaScript `toggleAttribute`, `flat`, `flatMap`, `fromEntries`, `at`, `matchAll`, `replaceAll`, `allSettled`, les liaisons `?attr=` et les `static styles` en tableau de Lit ; en CSS `gap` hors grille, `inset`, `aspect-ratio`, `min()`, `max()`, `clamp()`, `:is()`, `:where()`, `:focus-visible`, `linear()`.

**Contrôle.** ESLint refuse les appels interdits ; un test lit les feuilles de style du mur. Rien de cela ne remplace l'essai sur un vrai panneau.

## R13. Gestes et mouvements

**Décision.** Un module à nous sur les événements de pointeur (décidé). Appui long à 450 ms ; un doigt qui bouge de plus de 8 px n'appuie plus ; sur un grand carreau, le premier sens du glissé décide entre la jauge et la page. La jauge part de sa valeur et bouge du déplacement du doigt, au-delà d'une zone morte de 24 px ; une jauge qui n'a pas bougé n'envoie rien (décidé le 2026-12-21, choix délégué). Écarté : prendre la valeur à l'endroit du doigt, qui faisait d'un frôlement un réglage, et aurait ouvert un garage d'un geste de quelques millimètres près du haut. Les ressorts sont calculés en JavaScript (pas de `linear()` en CSS), et tout s'arrête sous `prefers-reduced-motion` (B-35).

## R14. La taille de l'écran

**Décision.** La page se dessine à 480 × 480 et s'agrandit ou se réduit à la zone disponible. Sur une zone assez large ou haute, deux pages se placent côte à côte ou l'une sous l'autre (tranche de l'apparence).

**Raisons.** Les mesures des maquettes restent exactes partout, et un carré de 720 × 720 montre la même page agrandie (décidé).

## R15. Le budget de poids

**Décision.** Le budget du socle vaut **par surface** : ouvrir le mur ou l'onglet coûte chacun au plus 200 ko compressés, dont 100 ko de code. Le contrôle compte les copies `.gz`, et la taille brute des fichiers qu'on ne compresse pas (polices).

## R16. Le Home Assistant d'essai et les écrans d'exemple

**Décision.** `script/examples` remplit un Home Assistant lancé par `script/develop`, par les mêmes portes qu'un utilisateur : création du compte administrateur et d'un compte de panneau sans droits, ajout de Zellige, pièces, puis `zellige/layout/save` avec les écrans d'exemple du dépôt. Les mots de passe sont tirés au hasard et écrits dans le `config/` de la copie principale, hors git ; sur une instance qui a déjà des comptes, le script reprend ceux qu'on y a écrits.

**Écarté.** Fabriquer les comptes dans les fichiers de `.storage` : fragile, et propre à une version.

## R17. Les textes et les valeurs

**Décision.** Les mots d'état et les noms viennent de `hass.formatEntityState` et `hass.formatEntityName` (B-31) ; le nom est celui de l'appareil puis de l'entité, et à défaut `friendly_name` ; les textes de Zellige, de `translations/`, section `config_panel` (B-30), avec l'anglais en repli. L'heure suit `hass.locale` quand il le dit, sinon le navigateur.

## R18. À vérifier avec les tranches qui les portent

Rien de ce qui suit n'est nécessaire à la première histoire ; chaque point se vérifie dans la documentation au moment de l'écrire :

- « Cette pièce » d'un aspirateur : l'action `vacuum.clean_area` et la correspondance des pièces ;
- la liste de courses, l'agenda et les prévisions : leurs commandes WebSocket ;
- l'image d'une caméra ou d'une entité `image` : son adresse signée.

## R19. Les sous-écrans

**Décision.** Comme un gabarit (R8), le contenu d'un sous-écran est une fonction sans effet : à partir de l'état, elle rend les choix que l'appareil déclare (FR-013). La jauge et la marche sont celles du carreau, un seul élément dessine tous les sous-écrans, et le test de sécurité essaie aussi leurs boutons.

**Mouvement.** Le sous-écran est posé sur toute la page et découpé à la taille du carreau (`clip-path: inset()`), puis la découpe s'ouvre avec un ressort : rien n'est remis en page pendant l'animation. Il se referme sans rebond.

**Valeurs** (décidé le 2026-12-21, choix délégué ; des maquettes et de l'essai jetable) :

- blanc : chaud 2700 K, neutre 4000 K, froid 6000 K, ramenés dans ce que la lampe déclare ;
- couleur : six pastilles (rouge, orange, vert, cyan, bleu, violet), sans roue ni curseur ;
- niveaux : plein 100 %, tamisé 30 %, veilleuse 5 % ;
- deux cartes au plus à côté de la jauge : avec le blanc et la couleur, les niveaux cèdent la place, la jauge les couvre ;
- une lumière qui ne fait que s'allumer et s'éteindre garde un sous-écran, avec un grand bouton.

## R26. La veille et l'apparence

**Décision** (2026-12-22, choix délégué ; FR-031 à FR-034, FR-037, scénarios 1 à 6 de l'histoire 9).

- **Veille.** Le mur dessine lui-même son écran noir (l'heure, la date, la température de la pièce, les lumières restées allumées) : il ne pilote ni la luminosité ni l'écran de la tablette, qu'il ne peut pas toucher. Le délai est celui de l'écran du panneau (60 s si rien n'est réglé, jamais si `null`) ; chaque appui, glissé ou touche le remet à zéro.
- **Le toucher qui réveille n'agit sur rien.** L'écran noir est devant tout : le toucher lui arrive, à lui seul. Réveillé, il reste là, transparent, jusqu'à ce que le doigt se lève : le `click` qui suit n'atteint aucun carreau. Une souris qui passe sans cliquer ne réveille pas.
- **À son réveil, le panneau montre la première page de son écran** : à l'endormissement, un sous-écran se ferme, la visite d'une autre pièce et le choix d'un écran s'annulent, la page revient à la première.
- **L'alerte passe devant la veille** (R24) : tant qu'une alerte est à lire, le panneau ne s'endort pas ; une alerte qui arrive pendant la veille le réveille.
- **Une mise à jour de Zellige** (cas limite de la spécification). Le serveur donne dans chaque envoi des écrans l'empreinte du script du mur (`wall`). Le mur retient la première qu'il voit ; si une autre arrive, le panneau se recharge tout de suite s'il dort, et sinon au premier moment où personne n'y a touché depuis le délai (ou 60 s si l'écran ne s'endort jamais). Le rechargement passe par un seul module, `parent.ts`, qui recharge la page de Home Assistant autour de l'iframe (non documenté, B-24) et, à défaut, la sienne.
- **La couleur.** `theme/accent.ts` choisit le texte posé dessus parmi le noir doux du thème, le blanc, et à défaut le noir pur ou le blanc, jusqu'à 4,5 pour 1 au moins (le noir doux seul échoue sur les couleurs moyennes) ; les rayures sont la couleur assombrie d'autant que le texte reste lisible dessus, le texte discret est l'encre rapprochée de la couleur sous la même condition, et le halo est la couleur en transparence. Le jaune par défaut garde ses valeurs des maquettes. Une couleur illisible pour le programme revient au jaune. Un test parcourt une grille de couleurs et tous les gris.
- **Les deux styles d'icônes.** Les icônes de Zellige sont toutes dans le script. Le style « Home Assistant » associe à chacune une icône de Material Design (`frontend/shared/icons/home-assistant.json`, vérifiée contre le paquet installé par `tests/test_icon_mapping.py`) et demande à `zellige/icons/get` (R10) seulement celles qui sont dessinées, en une question par rafale. Tant qu'une icône n'est pas là, ou si elle manque ou si la commande échoue (une nouvelle tentative après 30 s), le mur montre celle de Zellige. Ce que le serveur répond entre dans la page : seul un tracé est accepté. Les icônes que l'utilisateur a choisies dans Home Assistant (attribut `icon` d'une entité) ne sont pas lues : une icône par domaine et par classe, comme dans le style de Zellige.
- **Deux pages à la fois.** Une page garde ses 480 × 480 ; la place donnée se mesure à ce que serait une page seule (le petit côté de l'écran divisé par 480). Deux pages se partagent la place si chacune reste au moins aux trois quarts de cette taille : côte à côte (1280 × 800, 1024 × 600, 800 × 480), l'une sous l'autre (480 × 854). Un carré, même de 720 × 720, garde une page agrandie. L'une sous l'autre n'existe que pour deux pages exactement : un glissé vertical est celui des jauges (FR-019), rien ne doit glisser dans ce sens. Côte à côte, les pages défilent d'une à la fois, les deux dernières se voient ensemble à la fin ; les points montrent les pages en vue ; un écran d'une seule page reste au milieu. Le sous-écran s'ouvre sur une carte de 480 × 480 au milieu de la place, les pages restent de chaque côté ; l'alerte et la perte de connexion prennent toute la place.

## R25. Tous les appareils

**Décision** (2026-12-21, choix délégué ; FR-013, FR-030). Les 33 domaines ont chacun leur gabarit et, quand ils ont un sous-écran, ses boutons : seulement ce que l'appareil déclare (`supported_features`, listes d'options). Chaque gabarit reste une fonction sans effet (R8), et le test SC-004 (`domains.test.ts`) les essaie tous, un appareil de chaque domaine, à chaque taille permise.

- **Ce qui a été vérifié dans Home Assistant installé**, pas écrit de mémoire : les drapeaux de fonctions du ventilateur, de l'humidificateur, du chauffe-eau, du lecteur, de l'aspirateur et de la tondeuse ; les services `set_percentage`, `set_humidity`, `set_operation_mode`, `set_away_mode`, `vacuum.clean_area` (`cleaning_area_id`), `todo.update_item`, `calendar.get_events` et `weather.get_forecasts` (réponse demandée à l'appel) ; la commande `todo/item/list`.
- **« Nettoyer cette pièce »** : Home Assistant garde la correspondance dans les options du registre de l'entité (`vacuum` → `area_mapping`, pièce → segments). Le serveur la lit et la donne au mur dans le bloc des pièces (`cleaners` : l'aspirateur et ses pièces), pour qu'un compte sans droits d'administrateur n'ait pas à lire un registre (A-34). Le bouton n'apparaît que si l'aspirateur sait nettoyer par pièce **et** que la pièce de la page est dans sa correspondance ; sur la page « Maison » il n'apparaît pas.
- **Ce que le sous-écran demande à Home Assistant** (liste de courses, agenda du jour, prévisions) passe par un seul module, `sheets/remote.ts` : la liste est lue au moment où le sous-écran s'ouvre, relue seulement quand l'état de l'entité change (un article coché change le compte), et la dernière réponse est la seule retenue. Sans réponse, l'écran le dit (« Impossible de charger »).
- **Image d'une caméra ou d'une image** : l'adresse est celle que Home Assistant met dans `entity_picture` (elle porte déjà son jeton, que Home Assistant renouvelle), avec un paramètre en plus : l'heure pour une caméra, rafraîchie toutes les 5 s tant que le sous-écran est ouvert ; l'état (l'heure de l'image) pour une entité `image`. Aucune vignette dans la grille. Le direct n'est pas pris (spec, « Caméra »).
- **Minuteur** : le décompte part de `finishes_at` et la tuile se redessine chaque seconde tant qu'il court (un seul intervalle par tuile, arrêté dès qu'il ne court plus ni à la sortie de la page). La jauge du sous-écran est la durée, de 1 à 60 minutes : la relâcher le lance pour cette durée.
- **Heure** : la fiche prévoyait deux jauges (heures, minutes). Le sous-écran ne dessine qu'une jauge à la fois ; plutôt que de défaire cette pièce pour une seule horloge, l'heure se règle par pas : − et + pour les heures, − et + pour les minutes (de 5 en 5), avec l'heure en grand dans la carte. Elle reste réglable au doigt sans viser, sur un vieux panneau ; la fiche est mise à jour. À revoir sur un vrai panneau.
- **Un `input_datetime` qui porte une date** : lu, jamais touché (aucun appui).
- **Automatisation** : « Active » ou « En pause » ; un appui l'allume ou la met en pause, jamais ne la déclenche. **Lecteur** : le rond allume ou éteint ; sans bouton d'alimentation, il lance et met en pause ; un lecteur éteint ne montre ni boutons de piste ni ce qu'il jouait.
- **Cycle d'import** (trouvé par le test des 33 domaines) : `templates/room.ts` prenait `NOTHING` dans `shown.ts`, qui prend les gabarits ; selon l'ordre de chargement, un gabarit pouvait être `undefined`. `NOTHING` vit maintenant dans `templates/types.ts`.
- **Exemples** (FR-030) : tous les domaines sont montrés, sauf `image` — la démonstration n'en fait aucune, et un exemple qui irait chercher son image sur Internet n'en serait pas un. Les aides (interrupteur virtuel, bouton, heure, nombre, liste, minuteur), l'automatisation, le script et la scène sont créés par `script/examples`, la liste de courses par l'intégration `shopping_list`, qui n'a besoin de rien d'Internet.

## R24. L'en-tête d'une pièce et l'alerte

**Décision** (2026-12-21, choix délégué ; FR-016 à FR-018).

- **Mesures.** Jusqu'à trois, à droite du nom, avant l'heure : température (rond de la couleur de l'écran), humidité (rond lavande), puis une troisième au choix (rond neutre, dessin selon la classe de l'entité : CO₂, particules, pression, puissance, vent, éclairement ; sinon une pastille d'information). Chacune est écrite par `hass.formatEntityState` : unités et langue du compte, jamais un format maison ; seul le signe degré est resserré (« 21,5° »). Une mesure qui ne répond pas (`unavailable`, `unknown`) ou qui est absente est omise sans un mot.
- **Ce qui n'est pas une mesure** (FR-018). Seules les entités `sensor` sont lues, et les classes `battery`, `signal_strength`, `timestamp`, `date`, `enum`, ainsi qu'un compteur d'énergie (`energy` avec `state_class` `total` ou `total_increasing`) sont refusées : même une disposition qui les nommerait ne serait pas obéie. Les capteurs de mouvement, de présence, de problème sont des `binary_sensor` : jamais lus pour l'en-tête. L'éditeur ne les proposera pas non plus.
- **Ouvertures.** Quand une porte ou une fenêtre de la pièce (`area_id` de l'écran) est ouverte, la pastille « 2 ouvertes » prend la place de la phrase d'état ; elle redonne la place à la phrase quand tout est refermé. Les ouvertures des autres pièces ne comptent pas ; la page « Maison » garde son compte pour toute la maison, dans sa phrase.
- **Nom long.** Le nom perd d'abord de sa taille (34 px à 26 px), puis les mesures perdent leur rond (le dessin reste, sans fond) ; au-delà il est coupé par des points de suspension, dans 72 px au moins. Seul le navigateur sait la largeur d'un nom : elle est mesurée après le dessin (`scrollWidth` contre `clientWidth` du titre) et refaite quand ce qui est écrit dans l'en-tête change (l'heure comprise), pas à chaque état de Home Assistant.
- **L'alerte** vient des seuls capteurs que le serveur a rangés « sécurité » (`smoke`, `gas`, `carbon_monoxide`, `moisture`, même cachés) quand leur état vaut `on`, et des tableaux d'alarme dont l'état vaut `triggered`. Une classe inconnue n'alerte jamais. Elle prend toute la page, **devant tout** : un sous-écran, une page tournée, la liste des écrans, un panneau sans écran encore choisi. Elle dit quoi (« Fumée détectée ») et où : la pièce du capteur, sinon son nom. Plusieurs : l'alarme d'abord, puis fumée, monoxyde, gaz, eau ; les suivantes sont listées dessous (trois au plus, puis « et n autres »).
- **Identique en clair et en sombre** : ses couleurs sont écrites dans sa feuille de style (rouge `#C62828`, texte blanc, bouton blanc), pas lues du thème, et un test refuse tout `var(` dedans.
- **« J'ai vu »** ferme l'alerte et la mémorise, capteur par capteur, dans la mémoire du panneau seulement (un rechargement la montre de nouveau : le côté sûr). Tant qu'un capteur sonne, une petite pastille rouge reste dans l'en-tête de toutes les pages (son dessin ; avec le nombre quand il y en a plusieurs) : la toucher rouvre l'alerte. Un capteur qui s'arrête est oublié : s'il sonne de nouveau, l'alerte revient. Un autre capteur qui se déclenche fait revenir l'alerte, avec tous ceux qui sonnent.
- **Le geste en cours est lâché** : à l'arrivée d'une alerte, `cancelGestures()` (dans `gestures.ts`) relâche tous les doigts posés comme s'ils s'étaient levés — ni appui, ni appui long, ni commande de jauge ; le glissé de pages revient à sa page. Pendant l'alerte, les pages ne se tournent pas. Le bouton « J'ai vu » prend le focus.
- **Veille** (histoire 9) : l'alerte est indépendante de la veille ; la veille devra se lever à l'arrivée d'une alerte et ne jamais passer devant elle.
- **Connexion perdue.** L'alerte reste montrée avec le dernier état connu : mieux vaut un doute de trop sur une fumée qu'un détecteur effacé parce que le réseau a coupé.

## R23. Plusieurs pages, la maison et « Tout éteindre »

**Décision** (2026-12-21, choix délégué ; FR-015, FR-019, FR-020).

- **Les pages d'un écran** sont posées côte à côte sur une piste de 480 px par page, que le doigt fait glisser. Seule la page en face est visible et lisible (`visibility: hidden` et `aria-hidden` pour les autres) : on ne tabule pas dans une page cachée. La piste suit le doigt pendant qu'il est posé ; au relâchement elle va à la page la plus proche, ou à la suivante si le doigt a passé 20 % de la page ou filé plus vite que 0,45 px/ms (un coup de doigt court suffit). Au-delà de la première ou de la dernière page, elle résiste (30 % du mouvement) et revient. Un geste qui monte ou descend plus qu'il ne glisse de côté n'est pas un glissé de pages. Les flèches gauche et droite font la même chose au clavier.
- **Points** : un par page, au bas de l'écran, la page en face est une pastille allongée ; absents quand il n'y a qu'une page. Le tout est une image (`role="img"`) qui dit « Page 2 sur 3 ».
- **La page « Maison »** vient après les pages de l'écran, comme la dernière page du glissé (maquette `M-Maison`). Elle n'existe que si elle porte au moins un carreau autre que la pièce du panneau : un panneau dont l'écran est le seul de la maison n'a pas de page vide. Elle est la même pour tous les écrans (`layout.home`) et ne montre jamais la pièce du panneau lui-même.
- **Visiter une autre pièce.** Toucher le carreau d'une pièce sur « Maison » montre l'écran de cette pièce à la place, avec ses seules pages (pas de « Maison » : on la retrouve en revenant), et une pastille « ‹ Salon » (le nom de l'écran du panneau) à côté de l'heure pour revenir. Revenir ramène à la première page de l'écran du panneau ; changer d'écran par la liste, ou la disparition de la pièce visitée, aussi. L'écran visité n'est pas retenu : au rechargement, le panneau revient chez lui.
- **Carreau de pièce** (`kind: screen`, moyen) : le rond montre une lumière allumée quand la pièce en a, le nom, « 1 lumière allumée » ou « Tout est éteint », la température du capteur de l'en-tête de la pièce en grands chiffres, et un chevron. Toucher, appui long ou rond font la même chose : visiter. Une pièce supprimée reste à sa place, grisée, et dit « Pièce introuvable ».
- **En-tête de « Maison »** : le titre « Maison », sous lui qui est là (« Alix, Sam à la maison », « Personne à la maison ») et le nombre d'ouvertures ouvertes dans toute la maison (« · 1 ouverte »), la météo dehors avec son dessin (l'entité `weather` de `layout.home.weather`, sinon la première de la maison), la pastille de retour, l'heure. Les noms ne sont pas coupés : l'en-tête rétrécit son titre avant tout (histoire 7).
- **« Tout éteindre »** (`kind: lights_off`, petit) éteint les lumières allumées de la pièce (`area_id` de l'écran), ou de toute la maison sur « Maison ». Seules comptent les lumières du backend (`rooms.lights`), qui écarte déjà les entités cachées et celles qui ont une catégorie : jamais une prise, un radiateur ou un lecteur. Un seul appel `light.turn_off` avec la liste des entités allumées. Rien n'est envoyé quand aucune ne l'est ; une pièce sans zone (`area_id` vide) ne contient aucune lumière. Il dit « Envoi… » puis se tait quand toutes sont éteintes, « Sans réponse » sinon, comme un appareil.
- **Commande sur plusieurs entités** : `Command.confirm` remplace le test d'un seul état. Le mur garde la commande tant qu'une lumière du lot est encore allumée.

## R22. Choisir un écran sur place

**Décision** (2026-12-21, choix délégué ; FR-026, FR-027).

- Un panneau qui ne se souvient d'aucun écran montre la liste de ceux qui existent, avec l'heure, même quand il n'y en a qu'un : il n'en prend jamais un « par défaut ». Le tester sur un panneau tout neuf, c'est voir ce que l'administrateur verra.
- Toucher une ligne montre l'écran et le retient dans le navigateur du panneau (`localStorage`, `zellige.wall.screen`, l'`id` de l'écran) : rien n'est écrit dans Home Assistant, donc un compte sans droits d'administrateur suffit.
- Un écran supprimé ramène à la liste, sans en prendre un autre. L'identifiant retenu n'est pas effacé : un écran qui disparaît un instant (liste vide transitoire) n'oblige pas à tout redemander.
- Un appui long sur le nom de la pièce (le titre et sa ligne d'état) ramène la liste. L'écran en cours y est marqué d'une coche et le toucher revient à lui ; un autre ligne le remplace. Un appui court ne fait rien.
- Sans aucun écran dans Home Assistant : « En attente d'un écran », « Aucun écran n'a encore été créé. » et où en créer un.
- Quand le navigateur refuse son stockage (un kiosque le fait parfois), le choix est gardé en mémoire pour la durée de la page : mieux que de redemander à chaque appui. Au redémarrage, la liste revient.
- La liste défile au doigt, sans barre de défilement (Chrome 67 : `::-webkit-scrollbar`).

## R21. Quand ça ne va pas

**Décision** (2026-12-21, choix délégué ; FR-021 à FR-024).

- Un appareil `unavailable` ou `unknown`, ou absent de Home Assistant, est grisé à sa place et dit « Injoignable » (« Appareil inconnu » quand il a disparu) ; un appui ne fait rien. Il reprend sa forme dès qu'il répond.
- Une commande montre tout de suite ce qui est demandé avec « Envoi… ». Sans confirmation en 5 secondes, le carreau revient à l'état précédent et dit « Sans réponse » 3 secondes ; un refus de Home Assistant dit « Échec ». Le texte de l'erreur n'est jamais montré.
- Connexion perdue (`hass.connected` vaut faux) : le mur garde le dernier état, grisé et hors d'atteinte, sous une carte « Connexion perdue » qui donne l'heure du dernier état connu (relevée une fois, à la perte) et un bouton « Réessayer ». Les commandes en attente sont oubliées : le carreau montre l'état réel, pas celui qu'on avait demandé. Rien n'est envoyé tant que la connexion manque, et rien ne l'est à son retour (FR-023). Le retour est seul : le premier `hass` qui dit « connecté » efface la carte.
- « Réessayer » appelle `connection.reconnect(true)` de la bibliothèque de Home Assistant quand elle l'offre, pour sauter son attente, et ne dit rien si l'appel échoue : la bibliothèque réessaie déjà d'elle-même. Le bouton dit « Nouvel essai… » 3 secondes. **Non documenté** : `reconnect` n'est pas dans la documentation de Home Assistant ; l'appel reste dans `connection.ts`, avec un repli (rien) et un test.

## R20. Le sens risqué

**Décision.** Un appui, le rond et l'appui long ne font jamais le sens risqué : ils font le sens sûr, ou ouvrent le sous-écran. Le sens risqué se confirme par une jauge poussée jusqu'en haut (`zellige-push`) ou, pour une alarme qui a un code, par le pavé (`zellige-keypad`). Le test de sécurité (SC-005) essaie chaque domaine, chaque état et chaque classe, et refuse tout ce qui part sans cette confirmation.

**La jauge à pousser** (décidé le 2026-12-21, choix délégué ; de la maquette de la serrure) :

- elle repose en bas, suit le doigt, et ne demande rien tant que le doigt ne se lève pas tout en haut (98 % de la course) ; plus bas, elle revient en ressort et rien ne part ; un appui simple ne fait rien ;
- au clavier, ce sont les flèches : quatre pas vers le haut valent une poussée, et perdre le focus la ramène en bas ; Entrée et Espace ne font rien ;
- la zone d'arrivée reste dessinée au-dessus du remplissage, pour lire où l'on va jusqu'au bout.

**Serrure.** Verrouillée, un appui ouvre le sous-écran, où la poussée déverrouille. Déverrouillée, ouverte, bloquée ou en cours, un appui verrouille. Le sous-écran d'une serrure déverrouillée est un grand bouton « Verrouiller ». Zellige n'utilise jamais `lock.open` (le pêne) et ne demande pas de code : une serrure dont Home Assistant exige un code sans code par défaut répond par une erreur, que le mur montre comme un échec. `code_format` d'une serrure est une expression régulière, non un mot (lu dans `lock/entity.py`).

**Sirène.** Silencieuse, un appui ouvre le sous-écran, où la poussée la déclenche ; elle sonne, un appui l'arrête. Sans les fonctions `TURN_ON` ou `TURN_OFF`, le sens manquant n'existe pas. Ni tonalité, ni volume, ni durée.

**Ouvertures.** Les classes `garage`, `gate` et `door` d'un `cover`, et toute vanne (`valve`), suivent le sens risqué ; les autres classes (volet, store, rideau, fenêtre, auvent…) sont des volets, où ouvrir part au premier appui. Fermé, un garage, un portail, une porte ou une vanne ouvre par la poussée du sous-écran, ou par le doigt poussé jusqu'en haut du grand carreau ; ouvert, la jauge est libre. Un appareil sans position ouvre en haut de la jauge et ferme en bas. En mouvement, un appui arrête (s'il sait), et rouvrir ne part jamais sans poussée pour une ouverture risquée.

**Actions.** Une scène, une action, un bouton et un bouton d'entrée se lancent d'un appui. Un bouton de classe `restart` demande la poussée. Un script est « En cours » tant qu'il tourne ; un lancement est confirmé quand l'état ou `last_triggered` change.

**Alarme** (lu dans `alarm_control_panel/const.py` et `entity.py`). L'appui ouvre toujours le sous-écran. Les modes sont ceux que `supported_features` déclare (absent, présent, nuit, vacances, personnalisé). `code_format` vaut `number`, `text` ou rien ; `code_arm_required` vaut vrai quand il n'est pas dit. Avec un code : un pavé numérique, ou un champ pour un code à lettres ; le code tapé sert à désarmer (la coche) et à armer quand Home Assistant le demande (un bouton de mode le prend, une fois). Sans code dans Home Assistant : désarmer passe par la jauge à pousser. Le code vit dans l'élément du pavé seul ; il rejoint l'appel au moment de l'envoi (`Commands.send(…, secret)`), jamais la commande gardée en attente, ni l'écran, ni le journal, et s'efface à l'envoi et à la fermeture. Un code faux est refusé par Home Assistant : le pavé le dit (« Code refusé ») et le code est déjà effacé.

[hass]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/reference/hass-object.md
[data]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/frontend/architecture/data.md
[ofl]: https://github.com/google/fonts/blob/main/ofl/onest/OFL.txt
