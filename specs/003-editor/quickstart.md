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

- 14 pièces sur deux étages (rez-de-chaussée, étage, plus le jardin et la terrasse sans étage), une pièce « Essais » (voir plus bas) et environ 380 entités. Celles de l'intégration de démonstration de Home Assistant gardent leurs identifiants et reçoivent un nom français et, quand la démonstration leur donne un identifiant unique, une pièce. Les autres sont inventées : assistants de Home Assistant (modèles, groupes, thermostat et hygrostat génériques, interrupteur « vu comme » une vanne ou une sirène, caméras sur fichier, entrées `input_*`, minuteurs, compteurs, liste de tâches et calendrier locaux), entités de modèle écrites en YAML (`script/rich_essais.py`, copiées dans `config/zellige_dev_templates.yaml`) et fichiers de scènes, de scripts et d'automatisations.
- Six écrans (Salon, Chambre, Entrée, Jardin, Chambre de Sam, Essais) et une page « Maison » ; les neuf autres pièces attendent que l'éditeur fasse leur écran.
- Les cas difficiles : un salon de 21 appareils (quatre pages proposées), une cuisine de 17 appareils, une cave où rien n'est à proposer (appareil masqué, appareil désactivé, scène), des noms longs et accentués, des capteurs sans pièce, des scènes et des scripts avec et sans pièce, quatre appareils « injoignables » depuis plusieurs jours (état `unavailable`), une lampe arrivée il y a trois jours, des appareils qui ont plusieurs entités. Pour les suggestions (lot 13) : sur l'écran de la chambre de Sam, l'enceinte et la console sont injoignables depuis six et quatre jours et la nouvelle lampe n'a pas de carreau ; sur celui du salon, un carreau montre une suspension qui n'existe plus.

Le même document sert à donner **un passé de 30 jours** aux appareils : `script/history`, **Home Assistant arrêté**, écrit dans l'enregistreur de Home Assistant (avec ses propres tables) des états plausibles : lampes allumées le soir, volets le matin et le soir, chauffages programmés ou réglés à la main, capteurs qui suivent la journée, appareils très utilisés ou jamais. Tout ce passé est **simulé** (graines fixes : deux passages donnent la même maison) ; ce qui est réel, c'est qu'il est lu par le lecteur même de l'éditeur, comme celui d'une vraie installation. Les pièces annoncent un historique complet (`complete`) ; la chambre de Sam, où une lampe vient d'arriver, un historique partiel (`partial`). Les dates de création des entités sont reculées dans le passé, sauf pour la lampe arrivée récemment. Les quatre appareils injoignables ne sont faits que par `script/history` : une entité de modèle repasserait par l'état « inconnu » à chaque démarrage, et l'éditeur ne saurait plus depuis quand l'appareil se tait ; l'historique les met donc dans le registre comme les verrait Home Assistant si l'intégration d'un appareil n'arrivait plus à le joindre.

#### Ce qu'elle permet d'essayer

| Famille | Dans la maison |
| --- | --- |
| Lumières | marche/arrêt seul, intensité, blancs, teinte, XY, RVB, RVBW, RVBWW, blanc pur, effets, bande à cinq segments et son groupe |
| Volets et accès | position, sans position, lames, rideau, banne, pergola, fenêtre de toit, porte, portail, garage, vitesses |
| Climat | chaud, froid, automatique, deux consignes, humidité visée, ventilation, balayage vertical et horizontal, préréglages, sans consigne ; chauffe-eau avec et sans consigne ; ventilateurs ; humidificateurs et déshumidificateur à modes |
| Sécurité | serrures (loquet, code, porte qui coince), alarmes (à code, sans code, deux modes, déclenchée), sirènes (sons, durée, volume), vannes (position, eau, gaz), caméras, aspirateurs (pièces, en panne), tondeuse |
| Média | volume, sources, modes de son, lecture aléatoire, répétition, file d'attente, pochette ; regroupement et bibliothèque avec les lecteurs de la démonstration |
| Autres | météo (par jour, par heure, matin et soir, sans prévisions), listes avec échéances, agenda, minuteurs, compteurs, nombres, choix, heures, mises à jour avec progression, réglages et diagnostics d'un même appareil |
| Personnes et énergie | Alix, Sam et Camille avec les zones Travail et École ; soleil, batterie, réseau, gaz, eau, coûts et neuf appareils, avec trente et un jours de statistiques et le tableau de bord Énergie réglé |

**La pièce « Essais »** déclenche à la main ce qui arrive tout seul dans une maison ; son écran se montre sur le mur comme les autres.

| Geste | Effet |
| --- | --- |
| Interrupteurs « Essai : … » | fuite, fumée, monoxyde, fenêtre ouverte, porte ouverte, pluie, pile faible ; le même toucher arrête |
| « Essai : capteurs muets » | les capteurs de l'en-tête de l'écran Essais deviennent indisponibles |
| Curseurs « Essai : température, humidité, CO₂ » | les valeurs de ce même en-tête, pour les signalements |
| « Sonner à la porte » | un événement de la sonnette |
| « Pâtes », « Thé » | lancer un minuteur de 3 minutes ou de 20 secondes, le mettre en pause |
| « Déclencher l'alarme », « Faire sonner la sirène » | l'alarme sans code passe à « déclenchée » |
| « Situation énergie » | l'heure du jour, ou un cas fixe : revente, batterie en charge, sur batterie, tout au réseau, capteur solaire muet… |
| « Où est Alix, Sam, Camille » | déplacer quelqu'un : maison, travail, école, ailleurs |
| « Tout remettre au calme » | tout revient au repos |

Les alarmes et la serrure à code de la maison acceptent le code à quatre chiffres que les modèles ne vérifient pas ; l'alarme « Alarme de la maison » est celle de la démonstration, avec le sien.

#### Charger

Depuis la copie du dépôt à essayer, après `script/setup` et `script/build`, dans cet ordre :

```bash
script/develop            # dans un terminal, à laisser ouvert
script/examples --rich    # pièces, appareils, écrans ; ajoute des lignes à configuration.yaml
# arrêter Home Assistant (Ctrl+C), puis :
script/history            # le passé de 30 jours ; ajoute `recorder:`
script/develop            # relancer
script/examples --rich    # termine : scènes, scripts, personnes, compteurs, listes, énergie
```

Le premier passage dit ce qui attend le redémarrage (Home Assistant ne lit `configuration.yaml` qu'au démarrage) ; les suivants ne refont rien de ce qui existe et remettent les états de départ. Au premier lancement, Home Assistant télécharge depuis PyPI les paquets de ses composants ; ensuite la maison n'a plus besoin d'Internet. `--rich` remplace les écrans enregistrés, comme les exemples le font. Pour repartir de zéro : arrêter Home Assistant, supprimer le dossier `config/` de la copie principale (les comptes d'essai y sont, ils seront refaits), puis reprendre ci-dessus. Pour ne refaire que le passé : arrêter Home Assistant, supprimer `config/home-assistant_v2.db` (et ses fichiers `-wal` et `-shm`), relancer `script/history` puis, Home Assistant relancé, `script/examples --rich`. Les variables `ZELLIGE_DEV_ADDRESS` et `ZELLIGE_DEV_CONFIG` aiguillent `script/examples` et `script/history` vers un autre Home Assistant d'essai, lancé à la main sur un autre port et dans un autre dossier.

#### Ce qu'on ne peut pas imiter

- Les flux vidéo en direct des caméras (`camera/stream`) : il faut une vraie source et ffmpeg ; seules les images sont là.
- La prévision solaire et l'intensité carbone du tableau de bord Énergie : leurs intégrations interrogent des services sur Internet.
- Les lecteurs, la caméra et le calendrier de la démonstration n'ont pas d'identifiant unique : aucune pièce ne les range ; on les pose à la main sur un écran.
- Le regroupement d'enceintes et la bibliothèque ne marchent qu'avec ces lecteurs de démonstration, pas avec les enceintes de modèle.
- La catégorie « configuration » ou « diagnostic » d'une entité : l'API du registre ne permet pas de la fixer.
- Les changements d'un volet ou d'un aspirateur sont immédiats pour les entités de modèle : pas de mouvement progressif.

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

**Vu dans un vrai Home Assistant (T175, 2026-12-22)** : toutes les lignes sauf « Aucun écran ». Le nom de l'appareil est dans la langue du serveur (« Screen Salon » quand Home Assistant est en anglais et l'éditeur en français : voir R140 et R150). « Luminosité » à 40 donne un voile de 0,21 sur le mur, qui reste lisible ; à 100 il disparaît. « Ouvrir l'appareil » (réglages d'un écran) mène à la page de l'appareil. Le retour du niveau après un redémarrage n'a pas été regardé ici (R140 l'a vu).

## Vérifier

```bash
script/check
```

`hassfest` demande Docker, `hacs` ne tourne que sur GitHub. `script/check frontend` lance aussi le budget de poids du mur et de l'éditeur.

## Mesures

Prises au lot 15, le 2026-12-22, sur un ordinateur de développement (puce Apple, Chrome récent) ; **seules figurent ici les mesures prises pendant ce lot**, celles des lots précédents restent dans `research.md`. Ce sont des **ordres de grandeur** : le volet du navigateur d'essai est caché pendant qu'on mesure, ce qui suspend l'animation et ralentit les minuteries, et le serveur est faux (ou, pour la proposition, le vrai code dans le harnais de tests). Ils disent « loin de la limite » ou « près de la limite » ; ils ne remplacent ni un vrai panneau ni un vrai téléphone.

| Critère | Limite | Résultat | Mesuré avec |
| --- | --- | --- | --- |
| Poids de l'éditeur : script (gzip, niveau 9) | 160 000 octets, alerte à 144 000 | **102 709 octets** (64 %) | `script/check frontend`, `npm run size` |
| Poids de l'éditeur : total (script, deux polices, licence) | 260 000 octets | **166 903 octets** (64 %) | idem |
| Poids du mur : script | 100 000 octets, alerte à 90 000 | **62 330 octets** (62 %), inchangé par ce lot | idem |
| Poids du mur : total | 200 000 octets | **126 524 octets** (63 %) | idem |
| SC-002 : proposition d'une pièce de douze appareils, côté serveur | 3 s | **20 ms** (une pièce de douze appareils et une trentaine de jours d'historique léger, 270 lignes par appareil) ; **45 ms** avec 2 000 lignes par appareil ; **540 ms** en médiane (835 ms au premier appel) avec 20 000 lignes par appareil, soit 240 000 lignes, un historique de lumière qui change vingt-huit fois par heure | `zellige/proposal/get` par WebSocket, dans le harnais de tests (base de données du dépôt, historique fabriqué), six appels de suite, sans garder le banc |
| SC-002 : proposition d'une pièce de douze appareils, côté page | 3 s | **de 5 à 18 ms** du clic sur « Générer l'écran » aux deux pages dessinées (sept essais) | l'éditeur construit dans Chrome, faux serveur sans délai |
| SC-013 : ouverture de la liste avec 20 écrans et 500 appareils | 3 s | **de 145 à 209 ms** de la navigation à la liste dessinée, vingt cartes et leurs 240 carreaux (sept essais, chargement du script et des textes compris) | l'éditeur construit dans Chrome, faux serveur sans délai |
| SC-013 : ouverture d'un écran, avec ses vingt appareils et ses zones | 3 s | **de 5 à 26 ms** (cinq écrans) ; la fenêtre « Appareils d'autres pièces » sur 500 appareils s'ouvre en 6 ms (lignes par tranches de 50) | idem |
| SC-012 : requêtes vers Internet à l'ouverture et à l'usage | aucune | **aucune** : le navigateur n'a demandé que le script, les deux fichiers de textes et la police, tous servis par la page ; `check:built` vérifie de plus qu'aucun fichier construit ne contient d'adresse `http(s)://` | liste des requêtes du navigateur ; `npm run check:built` |
| SC-012 : aucun texte brut ni message technique à l'écran | aucun | **tenu** pour toutes les vues, dans les deux langues : `every-view-text.test.ts` (liste avec et sans écran, création, écran et page « Maison », réglages de l'écran, installation, panneaux, suggestions, perte de connexion) et `domains-text.test.ts` (les 33 gabarits) ; les erreurs du serveur passent par une table de phrases (`errors.ts`) | vitest |

### Mesures de T175 : un vrai Home Assistant, l'éditeur et le mur dans deux onglets

Prises le 2026-12-22 (Home Assistant 2026.12.3, Chrome 156, même machine, boucle locale, volet du navigateur d'essai parfois caché). Ce sont des ordres de grandeur : ils disent « très loin de la limite », pas « la limite sera tenue sur une vraie tablette en Wi-Fi ».

| Critère | Limite | Résultat | Mesuré avec |
| --- | --- | --- | --- |
| SC-003 : « Enregistré » après un geste | 1 s | **de 6 à 54 ms** | l'éditeur, compte administrateur, sur `localhost:8123` |
| SC-003 : le mur suit un geste | 2 s | **de 3 à 6 ms** après le clic (changer la taille d'un carreau, le mode, le nom affiché, la couleur de l'installation) | le mur, compte sans droits, sur `127.0.0.1:8123` |
| SC-002 de bout en bout : de « Générer l'écran » à la proposition | 3 s | **57 ms** (Cuisine, 17 appareils) ; 36 ms pour régénérer le Salon | l'éditeur, vrai Home Assistant |
| `zellige/catalog/subscribe`, `zellige/proposal/get` | — | **2 ms** et **de 9 à 18 ms** | console WebSocket |
| Un panneau « hors ligne » | 3 minutes de silence | **« Hors ligne depuis 2 min » 116 s après le départ du mur** ; « 2 panneaux en ligne » avec deux murs ouverts | éditeur et deux onglets de mur |
| SC-008, FR-059 : un redémarrage de Home Assistant | tout retrouvé | **identique** : cinq écrans (`rev`, pages, cellules), « Maison », panneau et son nom, marques « Ignorer » et « Garder », version 1.2 du fichier ; le mur retrouve son écran seul, sans rechargement puis après un rechargement à froid | `config/.storage/zellige.layout` et `zellige.editor` avant et après (un petit script de comparaison), les deux onglets |

Non comparables : le Salon et la couleur de l'installation, que la personne a modifiés dans l'éditeur pendant l'essai. L'éditeur n'a envoyé aucun appel de service (0 sur 186 messages WebSocket pendant l'essai des suggestions).

### Ce qui n'est pas mesuré

- **SC-003** (l'enregistrement et le suivi du mur, 1 s et 2 s) : **mesuré à T175** (voir plus haut) sur la même machine ; pas mesuré sur un vrai réseau, avec une vraie tablette.
- **SC-002 de bout en bout**, du clic au mur qui montre l'écran : non mesuré. Les deux parts prises ici (le serveur, la page) s'additionnent à moins d'une seconde dans tous les cas, mais leur somme n'est pas une mesure.
- **Le poids du mur après l'extraction du dessin** (cible de 0,5 ko de plus au lot 1, qui n'avait pas été tenue : +1,4 ko, R26) : non remesuré ici, il faudrait reconstruire le mur d'avant l'éditeur.
- Le poids de l'éditeur et sa fluidité sur un vrai téléphone, et le temps d'ouverture sur la ligne réelle d'un Home Assistant : seul un vrai appareil le dit (voir plus bas).
- La taille réelle d'un message WebSocket pour vingt écrans et cinq cents appareils : le faux serveur ne passe pas par un vrai WebSocket.
- Le temps de `zellige/proposal/get` sur la base de données d'une vraie maison (des années d'historique, une base MariaDB ou PostgreSQL) : ce banc tourne sur SQLite avec un historique fabriqué.

## Ce que seule la personne ou un vrai panneau peut vérifier

Ces points restent **à faire** tant qu'ils n'ont pas été vus, et aucun lot ne les déclare faits.

- Le ressenti du glissé d'un carreau au doigt sur un vrai téléphone, et le défilement de la page pendant ce temps (lots 7 et 14).
- Le poids et la fluidité de l'éditeur sur un vrai téléphone (SC-013).
- Une vraie tablette au mur : le signal de présence, la coupure, le rechargement en veille après une mise à jour, ce qui entoure le mur.
- « Voir sur le panneau » depuis le navigateur d'un vrai panneau.
- L'effet de l'assombrissement de l'histoire 11 sur un vrai panneau.
- Le choix de la liste de couleurs, la lisibilité du texte sur chacune, et les mots des libellés.
- L'essai dans le Home Assistant de la personne : installer l'archive d'une release d'essai par HACS et reprendre « Regarder » en entier.
