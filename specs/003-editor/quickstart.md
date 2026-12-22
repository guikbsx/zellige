# Vérifier l'éditeur

Ce guide se suit lot après lot : chaque lot de [tasks.md](./tasks.md) renvoie à ses lignes ci-dessous. Il montre l'éditeur et le mur côte à côte, dans un Home Assistant de développement, avec ses propres comptes d'essai.

## Préparer

```bash
script/setup
```

```bash
script/build
```

```bash
script/develop
```

Puis, Home Assistant lancé, dans un autre terminal :

```bash
script/examples
```

`script/examples` crée les comptes d'essai (administrateur et panneau), ajoute Zellige, crée les pièces, les appareils de démonstration des 33 domaines et enregistre des écrans d'exemple. Les mots de passe sont dans `config/test-accounts.txt` de la copie principale du dépôt, hors git. À partir des lots 2 et 3 il sait aussi :

| Option | Ce qu'elle prépare |
| --- | --- |
| `--no-screens` | aucun écran : l'état vide (histoire 1) |
| `--legacy` | un document de la version 1.1, tel que la version publiée l'écrit, pour essayer la migration |
| `--unreadable` | un écran dont deux carreaux ne peuvent pas être lus |
| `--large-room` | une pièce de douze appareils, et une pièce de soixante-dix |
| `--rich` | une maison de taille réelle à la place des exemples : voir ci-dessous |

Les pièces d'exemple couvrent : une pièce avec écran, une pièce sans écran, une pièce vide, une pièce de douze appareils, un écran sans pièce, un écran avec page « Maison » propre, des appareils de niveau 2 (masqué, catégorie « configuration », seconde entité d'un appareil) et de niveau 3 (diagnostic, désactivé), et des scènes avec et sans pièce.

### Une maison de taille réelle (`--rich`)

Pour essayer l'éditeur et le mur sur autre chose que quelques exemples, `script/examples --rich` charge une maison inventée (Alix et Sam : aucun nom réel) à la place des exemples :

- 14 pièces sur deux étages (rez-de-chaussée, étage, plus le jardin et la terrasse sans étage) et 237 entités, des 33 domaines. 49 viennent de l'intégration de démonstration de Home Assistant, qui garde ses identifiants et reçoit un nom français et une pièce ; les 188 autres sont inventées, faites avec les assistants de Home Assistant (modèles, groupes, thermostat et hygrostat génériques, interrupteur « vu comme » une vanne ou une sirène, caméras sur fichier, entrées `input_*`, minuteurs) et avec des fichiers de scènes, de scripts et d'automatisations.
- Cinq écrans (Salon, Chambre, Entrée, Jardin, Chambre de Sam) et une page « Maison » ; les neuf autres pièces attendent que l'éditeur fasse leur écran.
- Les cas difficiles : un salon de 21 appareils (quatre pages proposées), une cuisine de 17 appareils, une cave où rien n'est à proposer (appareil masqué, appareil désactivé, scène), des noms longs et accentués, des capteurs sans pièce, des scènes et des scripts avec et sans pièce, quatre appareils « injoignables » depuis plusieurs jours (état `unavailable`), une lampe arrivée il y a trois jours, des appareils qui ont plusieurs entités. Pour les suggestions (lot 13) : sur l'écran de la chambre de Sam, l'enceinte et la console sont injoignables depuis six et quatre jours et la nouvelle lampe n'a pas de carreau ; sur celui du salon, un carreau montre une suspension qui n'existe plus.

Le même document sert à donner **un passé de 30 jours** aux appareils : `script/history`, **Home Assistant arrêté**, écrit dans l'enregistreur de Home Assistant (avec ses propres tables) des états plausibles : lampes allumées le soir, volets le matin et le soir, chauffages programmés ou réglés à la main, capteurs qui suivent la journée, appareils très utilisés ou jamais. Tout ce passé est **simulé** (graines fixes : deux passages donnent la même maison) ; ce qui est réel, c'est qu'il est lu par le lecteur même de l'éditeur, comme celui d'une vraie installation. Les pièces annoncent un historique complet (`complete`) ; la chambre de Sam, où une lampe vient d'arriver, un historique partiel (`partial`). Les dates de création des entités sont reculées dans le passé, sauf pour la lampe arrivée récemment. Les quatre appareils injoignables ne sont faits que par `script/history` : une entité de modèle repasserait par l'état « inconnu » à chaque démarrage, et l'éditeur ne saurait plus depuis quand l'appareil se tait ; l'historique les met donc dans le registre comme les verrait Home Assistant si l'intégration d'un appareil n'arrivait plus à le joindre.

Pour l'appliquer au Home Assistant d'essai partagé, dans cet ordre (il faut le redémarrer une fois) :

```bash
script/examples --rich   # Home Assistant lancé : pièces, appareils, écrans
# arrêter Home Assistant (Ctrl+C dans le terminal de script/develop), puis :
script/history           # le passé de 30 jours ; ajoute `recorder:` à configuration.yaml
script/develop           # relancer
script/examples --rich   # une seconde fois : place les scènes et les scripts dans leurs pièces
```

Le premier passage ajoute à `configuration.yaml` les lignes qui chargent les scènes, scripts et automatisations (un Home Assistant neuf ne les charge pas, et Home Assistant ne lit ce fichier qu'au démarrage) et le dit ; le second passage ne refait rien de ce qui existe. `--rich` remplace les écrans enregistrés, comme les exemples le font. Pour repartir de zéro : arrêter Home Assistant, supprimer le dossier `config/` de la copie principale (les comptes d'essai y sont, ils seront refaits), puis reprendre « Préparer » avec `--rich`. Pour ne refaire que le passé : arrêter Home Assistant, supprimer `config/home-assistant_v2.db` (et ses fichiers `-wal` et `-shm`), relancer `script/history`. Les variables `ZELLIGE_DEV_ADDRESS` et `ZELLIGE_DEV_CONFIG` aiguillent `script/examples` et `script/history` vers un autre Home Assistant d'essai, lancé à la main sur un autre port et dans un autre dossier : c'est ainsi que la maison a été essayée sans toucher à celui du port 8123.

Ce que cette maison ne fait pas : pas d'entité de catégorie « configuration » (l'API du registre de Home Assistant ne permet pas d'en fixer une), pas de calendrier, de caméra ni de télécommande de la démonstration dans une pièce (elles n'ont pas d'identifiant unique), pas de calendrier local ni de liste de tâches locale (leurs paquets ne sont pas installés), pas de statistiques pour le tableau de bord Énergie.

**Deux fenêtres.** L'éditeur dans une fenêtre, connecté avec le compte d'administrateur, sur `http://127.0.0.1:8123/zellige`. Le mur dans une seconde fenêtre, d'un autre profil ou de navigation privée, connectée avec le compte du panneau, sur `http://127.0.0.1:8123/zellige_wall`, dans une zone de 480 × 480 px. Un changement fait dans la première doit se voir dans la seconde en moins de 2 secondes.

N'utiliser ni l'installation réelle d'une personne, ni le connecteur Home Assistant de l'assistant : tout se fait dans le Home Assistant d'essai.

## Regarder

### Lot 1 (dessin partagé)

| Essai | Attendu |
| --- | --- |
| Ouvrir chaque page de chaque écran d'exemple sur le mur, en clair et en sombre, avant et après le lot | aucune différence |
| Ouvrir l'onglet « Zellige » | l'aperçu provisoire du premier écran, en lecture seule : toucher un carreau ne fait rien |
| `npm run build` puis `script/check frontend` | le poids du mur à 0,5 ko près de celui d'avant ; celui de l'éditeur est relevé |

### Lot 2 (écritures), sans interface

Depuis une console WebSocket de l'essai, ou par `pytest` : `zellige/screens/save` avec un `base_rev` périmé répond `conflict` ; avec le bon, rend `rev` + 1 ; le mur suit. Pas d'écran à regarder : ce lot se vérifie par ses tests.

Pour la migration : `script/examples --legacy` écrit le fichier d'une version 1.1 dans `config/.storage/zellige.layout` ; **redémarrer Home Assistant** (recharger l'entrée ne suffit pas : Zellige garde les écrans en mémoire, A-19) ; le fichier est alors en 1.2, avec `rev` 1 partout, et le mur montre les mêmes écrans qu'avant. `--unreadable` fait de même avec un écran dont deux carreaux ne se lisent pas (`unreadable` les compte dans l'événement de `layout/subscribe`).

### Lot 3 (catalogue, tailles, proposition), sans interface

`script/examples` charge, en plus de « Salon » et « Chambre » (qui ont un écran), « Cuisine » (douze appareils, une scène, trois capteurs d'en-tête) et « Cave » (un appareil masqué, un désactivé, une scène : rien à proposer). Un appareil de la démonstration a une seconde entité (« Night mode », sur « Bed Light »), et une scène et un script n'ont pas de pièce. `script/examples --large-room` ajoute « Atelier », soixante-dix interrupteurs.

| Essai | Attendu |
| --- | --- |
| `zellige/catalog/subscribe` depuis une console WebSocket, avec le compte d'administrateur | les appareils de niveau 1 et 2 de chaque pièce, jamais ceux de niveau 3 ni un appareil désactivé ; chaque pièce d'exemple a son compte |
| La même commande avec le compte du panneau | `unauthorized` |
| `zellige/proposal/get` sur la pièce de douze appareils | deux pages, une raison par carreau, « 12 appareils, 2 pages », en moins de 3 secondes |
| La même commande, enregistreur arrêté ou absent | la même proposition, `history: "none"`, les tailles de la forme du domaine |
| `zellige/proposal/get` sur une pièce sans appareil de niveau 1 | `empty_area` |
| Deux appels de suite sur la même pièce | la même proposition |

### Lot 4 (le mur lit le document enrichi)

| Essai | Attendu |
| --- | --- |
| Écrire un écran avec `home` propre (par les tests ou la console) et ouvrir le mur sur cet écran | sa page « Maison » est la sienne ; les autres écrans gardent la commune |
| `remind_lights: false` puis attendre la veille | l'heure, sans point de couleur ni nombre de lumières |
| Ouvrir `/zellige_wall/<id d'un écran>` | le mur s'ouvre sur cet écran ; recharger `/zellige_wall` ouvre l'écran que ce navigateur avait retenu |
| Ouvrir `/zellige_wall/inconnu` | l'écran d'attente |
| **(T054)** Sur `/zellige_wall/<id>`, ouvrir les outils du navigateur, choisir le contexte de l'iframe de la page (le menu « top » de la console), puis taper `document.querySelector('zellige-wall').route` | `{ prefix: "/zellige_wall", path: "/<id>" }` : Home Assistant transmet le sous-chemin, l'adresse en `/` est la bonne. Si `path` est vide, ou si le mur ne s'est pas ouvert sur l'écran demandé, Home Assistant ne le transmet pas : passer à la ligne suivante |
| **(T054)** Ouvrir `/zellige_wall?screen=<id d'un écran>` | le mur s'ouvre sur cet écran, sans rien écrire (`localStorage.getItem('zellige.wall.screen')` garde sa valeur) : le repli marche. Le mur lit déjà les deux adresses ; ce que l'essai décide est celle que l'éditeur écrira (lot 7) et celle qu'on retire de [names.md](./contracts/names.md) |
| **(T054)** Toujours dans la console de l'iframe, `window.open(location.origin + '/zellige_wall/<id>', '_blank', 'width=480,height=480')` | une fenêtre de 480 × 480 s'ouvre sur le mur de cet écran, à l'origine de Home Assistant |
| Charger `--legacy` (un document 1.1) | le mur montre les mêmes écrans qu'avant, page commune, lumières toujours montrées |
| Une fois, à la main : construire le mur d'avant le lot 4 (commit précédent), le servir à la place du nouveau, l'ouvrir sur un document 1.2 | aucune erreur, page commune, lumières montrées |

### Lot 5 (liste)

| Histoire | Essai | Attendu |
| --- | --- | --- |
| 1 | `--no-screens`, ouvrir l'éditeur | « Aucun écran mural pour l'instant », « Créer mon premier écran » et trois étapes |
| 1 | Se connecter avec le compte du panneau | pas d'onglet « Zellige » dans la barre latérale ; l'adresse `/zellige` est refusée |
| 3 | Trois écrans d'exemple | « 3 écrans muraux · N suggestions en attente », une carte par écran avec son aperçu dans son mode |
| 3 | Filtre « Avec suggestions » | seuls les écrans qui en ont restent (avec le lot 13) |
| — | Couper Home Assistant | « Connexion perdue » ; au retour, l'état réel, sans erreur technique |
| — | Recharger Zellige (Paramètres, Appareils et services) | l'éditeur revient seul |

### Lot 6 (créer depuis une pièce)

| Histoire | Essai | Attendu |
| --- | --- | --- |
| 1 | « Nouvel écran », « Depuis une pièce » | les pièces sans écran avec leur nombre d'appareils, celles qui ont le leur nommées, les trois modes |
| 1 | Choisir une pièce, « Générer l'écran » | la proposition : pages, raison par carreau, « 12 appareils, 2 pages » ; le mur n'a rien reçu |
| 1 | « Annuler » | aucun écran créé |
| 1 | « Valider » | l'écran est dans la liste, avec son aperçu ; le mur le propose dans sa liste d'écrans |
| 1 | Une pièce de douze appareils | la proposition s'affiche en moins de 3 s |
| 1 | `--large-room` : la pièce de soixante-dix appareils | cinq pages, le reste dans « Pas encore placés », dit |
| 1 | Pièce sans appareil de niveau 1 | « 0 appareil », « Générer » grisé |
| 1 | Installation sans historique (recorder absent) | la proposition dit « sans historique » et propose les tailles de la forme du domaine |

### Lot 7 (retoucher) : l'éditeur est utilisable

| Histoire | Essai | Attendu |
| --- | --- | --- |
| 2 | Ouvrir un écran | trois zones ; « Glisse une cellule pour la déplacer, clique pour la régler » |
| 2 | Toucher un carreau, une jauge, un rond d'icône de l'aperçu | le carreau est sélectionné ; **aucun appareil ne bouge** (le regarder dans les Outils de développement de Home Assistant, onglet États) |
| 2 | Changer la taille d'un carreau avec des places libres, puis sans | il change sur l'aperçu et sur le mur ; sans places libres, la taille est grisée avec la raison |
| 2 | Glisser un carreau sur une place libre, sur un carreau de même taille, sur un carreau d'une autre taille | pose, échange, refus |
| 2 | Glisser un carreau sur l'onglet d'une autre page | il y passe s'il y a de la place |
| 2 | « + » sur un appareil de « Pas encore placés » | il se pose à la première place libre |
| 2 | « + » sur une page pleine | la fenêtre « page pleine » et ses trois choix |
| 2 | « Retirer de la page », puis « Annuler » dans les 10 s | le carreau revient à sa place |
| 2 | Vider le nom affiché | le nom de Home Assistant revient |
| 2 | Ouvrir le même écran dans deux fenêtres d'administrateur, changer dans l'une, changer dans l'autre | la seconde dit « Cet écran a changé ailleurs » et n'écrase rien |
| 1 | Sur une proposition, « Retoucher d'abord » | l'éditeur s'ouvre sur un brouillon ; rien n'est enregistré ; quitter demande une confirmation ; « Valider » crée l'écran |
| 2 | « Voir sur le panneau » | le mur s'ouvre dans une nouvelle fenêtre sur cet écran |
| 2 | Au clavier : Tab jusqu'à un carreau, M, flèches, Entrée | le carreau se déplace ; l'annonce est dite |
| 2 | Chaque geste | « Enregistré » ; le mur suit en moins de 2 s |
| 2 | Écran avec deux carreaux illisibles (`--unreadable`) | « 2 carreaux n'ont pas pu être lus », une seule fois |

### Lot 8 (pages et « Maison »)

| Histoire | Essai | Attendu |
| --- | --- | --- |
| 4 | « + Page » jusqu'à cinq | « + Page » grisé, avec la raison |
| 4 | Supprimer une page qui porte des carreaux ; la dernière page | confirmation avec le nombre de carreaux ; la dernière ne se supprime pas |
| 4 | Glisser un onglet | l'ordre des pages change ; le mur suit |
| 4 | Onglet « Maison » | « Sur cette page », « Masquée sur cet écran », « Pas encore placées » ; une pièce sans écran marquée « Sans écran » |
| 4 | « Propre à cet écran », puis changer la météo, puis « Commune » | copie au départ ; confirmation au retour |
| 4 | Remplir la page « Maison » | l'ajout suivant est refusé, avec la phrase |

### Lot 9 (réglages, dupliquer, régénérer, supprimer)

| Histoire | Essai | Attendu |
| --- | --- | --- |
| 5 | Mode, veille, rappel des lumières, en-tête | enregistrés sans bouton ; le mur suit |
| 5 | Une veille de 90 secondes écrite à la main | « Personnalisé », inchangée |
| 3 | « Dupliquer l'écran » | « Salon (copie) », sans panneau |
| 3 | « Régénérer depuis la pièce » puis « Annuler » | l'écran n'a pas changé |
| 3 | « Régénérer depuis la pièce » puis « Valider » | seules les pages sont remplacées |
| 3 | « Supprimer l'écran » | la confirmation dit ce qui est perdu ; ses carreaux de page « Maison » sont retirés ; le panneau qui le montrait revient à l'écran d'attente |

### Lot 10 (installation)

| Histoire | Essai | Attendu |
| --- | --- | --- |
| 6 | Une couleur de la liste, puis une très claire, puis une très foncée | l'aperçu clair et sombre ; un avertissement pour les deux dernières ; le mur suit sans rechargement |
| 6 | Le style « Home Assistant », puis retour | les icônes du mur changent ; une icône sans équivalent garde celle de Zellige |
| 6 | « Revenir à l'origine » | jaune et style « Zellige » |

### Lot 11 (scènes, actions, appareils d'ailleurs, écran vide)

| Histoire | Essai | Attendu |
| --- | --- | --- |
| 7 | « Écran vide », nom, sans pièce | une page vide ; « Appareils d'autres pièces » sert de liste |
| 7 | « Scène ou action » | deux onglets, recherche, « Déjà sur … » marqué ; « Tout éteindre » absent d'un écran sans pièce |
| 7 | Chercher un appareil masqué, de catégorie « configuration », puis un diagnostic | les deux premiers sont trouvés, le dernier jamais |
| 7 | Poser deux fois le même appareil | l'éditeur le dit et propose de le montrer |

### Lot 12 (panneaux)

| Histoire | Essai | Attendu |
| --- | --- | --- |
| 8 | « Brancher un panneau » | les quatre étapes ; le compte dit si un compte sans droits existe |
| 8 | Ouvrir le mur avec le compte du panneau et choisir un écran | la fenêtre du guide le dit sans rechargement, nomme l'écran ; « Panneau 1 » à renommer |
| 8 | La liste et les réglages | « En ligne · vu il y a 12 s » |
| 8 | Fermer le mur et attendre 2 minutes | « Hors ligne depuis … » |
| 8 | Deux fenêtres de mur sur le même écran | « 2 panneaux en ligne » |
| 8 | « Voir sur le panneau » ne compte pas comme un panneau | la fenêtre d'aperçu n'apparaît pas dans le guide |

### Lot 13 (suggestions)

| Histoire | Essai | Attendu |
| --- | --- | --- |
| 9 | Ajouter une lumière dans la pièce d'un écran (Paramètres, Appareils) | « 1 suggestion pour cet écran », « Voir » ; la carte dit quand elle est arrivée, où elle irait, en quelle taille ; la place visée est en pointillés |
| 9 | « Ajouter », « Autre taille », « Ignorer » | pose, change de taille, retire de la liste ; « N suggestions ignorées » la rend |
| 9 | Rendre un appareil injoignable plus de trois jours (avancer l'heure du Home Assistant d'essai) | la suggestion « ne répond plus depuis … » ; « Retirer de la page » ou « Garder » |
| 9 | Enlever un appareil de la pièce | la suggestion « a quitté la pièce » |
| 9 | Le même appareil, ignoré, puis qui revient joignable, puis retombe | la suggestion revient |
| 9 | Tout au long | **aucun carreau ne bouge sans un geste** |

### Lot 14 (téléphone, accessibilité)

À 390 px, 360 px, 800 px de large : cartes empilées, barre du bas (« Page », « Appareils », « Suggestions », « Réglages »), feuille du carreau, appui long qui déplace, aucun défilement horizontal. Avec le thème sombre de Home Assistant : l'éditeur est sombre, l'interrupteur de l'aperçu dit le mode de l'écran. Avec « réduire les animations » du système : rien ne s'anime. Un lecteur d'écran lit chaque commande.

### Lot 16 (l'écran comme appareil), seulement si le mainteneur le confirme

| Histoire | Essai | Attendu |
| --- | --- | --- |
| 11 | Créer un écran | un appareil « Écran Salon » avec « Luminosité », « Veille » et « Page affichée » |
| 11 | Renommer l'écran, le supprimer | l'appareil suit, puis disparaît avec ses entités |
| 11 | Aucun écran | aucun appareil, aucune entité |
| 11 | Changer « Luminosité » depuis une automatisation | le mur s'assombrit ; les réglages disent que ce n'est pas la luminosité du matériel |
| 11 | Fermer le mur | « Veille » et « Page affichée » deviennent indisponibles |

## Vérifier

```bash
script/check
```

`hassfest` demande Docker, `hacs` ne tourne que sur GitHub. `script/check frontend` lance aussi le budget de poids du mur et de l'éditeur.

## Mesures

Elles se prennent à la fin de chaque lot qui les touche et s'écrivent ici, avec leur date, au lot 15. Aucune n'est prise avant le lot qui les rend possibles.

| Critère | Où | Limite |
| --- | --- | --- |
| Poids de l'éditeur : script, polices, total | lots 1, 5, 7, 14 | 260 ko, dont 160 ko de code ; alerte à 144 ko (le mur : 200 ko, 100 ko, 90 ko) |
| Poids du mur après l'extraction du dessin | lot 1 | pas plus de 0,5 ko de plus qu'avant |
| SC-002 : proposition d'une pièce de douze appareils | lot 6 | 3 s |
| SC-003 : enregistrement et suivi du mur | lot 7 | 1 s et 2 s |
| SC-013 : ouverture avec vingt écrans et cinq cents appareils | lot 15 | 3 s |
| SC-012 : requêtes vers Internet à l'ouverture et à l'usage | lot 15 | aucune |

## Ce que seule la personne ou un vrai panneau peut vérifier

Ces points restent **à faire** tant qu'ils n'ont pas été vus, et aucun lot ne les déclare faits.

- Le ressenti du glissé d'un carreau au doigt sur un vrai téléphone, et le défilement de la page pendant ce temps (lots 7 et 14).
- Le poids et la fluidité de l'éditeur sur un vrai téléphone (SC-013).
- Une vraie tablette au mur : le signal de présence, la coupure, le rechargement en veille après une mise à jour, ce qui entoure le mur.
- « Voir sur le panneau » depuis le navigateur d'un vrai panneau.
- L'effet de l'assombrissement de l'histoire 11 sur un vrai panneau.
- Le choix de la liste de couleurs, la lisibilité du texte sur chacune, et les mots des libellés.
- L'essai dans le Home Assistant de la personne : installer l'archive d'une release d'essai par HACS et reprendre « Regarder » en entier.
