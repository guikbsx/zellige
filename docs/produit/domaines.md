# Les entités sur l'écran mural : fiche par domaine

État au 2026-12-21. Cette fiche dit, pour chaque domaine d'entité de Home Assistant, s'il a sa place sur un écran mural et sous quelle forme. Elle est la matière des spécifications : une spécification qui touche une cellule part de la ligne de son domaine.

## Ce qui change avec la 0.6.0

**Décidé le 2026-12-24** ([spécification](../../specs/008-screens-for-every-device/spec.md)). Les tableaux ci-dessous suivent le code : chaque vague de construction les met à jour avec sa table.

- La règle « il n'y a pas de cellule en lecture seule » est retirée.
- `sensor` et `binary_sensor` : cellules petite et large, ajoutées à la main ; les mesures de diagnostic restent exclues des cellules.
- `counter` et `update` passent de « jamais » à des cellules ajoutées à la main.
- Pas de cellule pour `person` ni `device_tracker` ; `person` et `event` (sonnette) paraissent dans la barre de capsules.
- Les mesures de diagnostic se lisent sur la page « Infos » de leur appareil.

## Résultat

- 59 domaines passés en revue : 38 retenus, 21 jamais, aucun « plus tard ».
- Sur les 38 retenus : 37 ont une cellule, `person` n'en a pas (il vit dans l'en-tête).
- Ce qui reste « plus tard », ce sont des pièces d'interface, pas des domaines (liste en fin de fiche).

## Statut des verdicts

- **Décidés un par un** (18) : `light`, `switch`, `cover`, `climate`, `scene`, `script`, `media_player`, `sensor`, `lock`, `select`, `input_select`, `binary_sensor`, `camera`, `alarm_control_panel`, `siren`, `valve`, `button`, `input_button`.
- **Appliqués d'office** (41) : les 18 autres domaines retenus en premier et les 23 alors « jamais ». Ils suivent les règles ci-dessous sans avoir été relus un par un : ils peuvent être corrigés.

## Règles

1. **La forme fixe le niveau de contrôle.** Petit 1×1 = appui ; large 2×1 = appui, état affiché et, quand l'appareil s'y prête, boutons ; haut 1×2 = jauge fine, là où le grand carreau existe ; grand 2×2 = jauge verticale à glisser ; appui long = sous-écran (plein écran) ; pas de curseur horizontal dans la grille ; un appareil sans simple marche/arrêt ouvre son sous-écran à l'appui.
2. **Tout ce qu'on sait dessiner entre en v1.**
3. **Quatre places** : la cellule (on agit), l'en-tête (on lit), la veille, l'alerte plein écran. Une cellule sert à agir ou à lire : depuis la 0.6.0, un capteur ou un détecteur a sa cellule en lecture seule.
4. **Sens sûr, sens risqué.** Le sens sûr part au premier appui (verrouiller, fermer, arrêter). Le sens risqué (déverrouiller, ouvrir un garage, un portail ou une vanne, déclencher une sirène, redémarrer) ouvre le sous-écran, où il faut pousser la jauge verticale jusqu'en haut. Désarmer une alarme passe par son code. Sur le grand carreau d'un garage, d'un portail ou d'une vanne fermés, le doigt poussé jusqu'en haut vaut cette confirmation, sans sous-écran. Les classes `garage`, `gate` et `door` d'un `cover` suivent le sens risqué ; toute autre classe est un volet.
5. **Pas de grande cellule quand il n'y a rien à doser.** La place reste vide, avec la mention « Pas de grande cellule, rien à régler ».
6. **Un sous-écran n'affiche que ce que l'appareil sait faire** (ses fonctions déclarées).
7. **Trois niveaux pour ce que l'éditeur propose** :
   - Niveau 1, généré et suggéré depuis une pièce : l'entité principale de chaque appareil, sans catégorie et non masquée, plus les capteurs de l'en-tête.
   - Niveau 2, ajouté à la main seulement : les domaines marqués « à la main » ci-dessous ; les entités de catégorie « configuration » ; les entités masquées ; les entités secondaires d'un appareil.
   - Niveau 3, jamais proposé : les entités de catégorie « diagnostic », les entités désactivées, les domaines « jamais ».
8. **États communs à toutes les cellules** : appareil injoignable grisé à sa place ; commande en attente (« Envoi… ») puis « Sans réponse » après 5 s.
9. **Sans sous-écran, l'appui long agit comme un appui.** C'est le cas de la prise, de la scène, de l'action, de l'interrupteur virtuel, de l'automatisation, de la télécommande et du bouton ordinaire. Le bouton à sens risqué (redémarrer, mettre à jour un micrologiciel) garde sa confirmation.
10. **Le rond de l'icône agit toujours.** Il allume ou éteint, ouvre ou ferme, lance ou arrête, selon le domaine, sans ouvrir de sous-écran : c'est vrai aussi là où un appui sur le reste de la cellule ouvre le réglage (chauffage, média). La règle 4 vaut pour lui. Exception depuis la 0.6.0 : chauffage et climatisation n'ont pas de rond marche/arrêt sur la grande cellule ni en plein écran, « Éteint » est un mode. Un domaine qui n'a rien de tel à proposer (liste de modes, nombre, heure, image, alarme) ouvre son sous-écran.

## Domaines avec cellule (37)

Colonnes : ce que fait ou montre chaque taille, puis le sous-écran. « — » veut dire que la taille n'existe pas. Les domaines sont rangés par gabarit : 17 gabarits pour 37 domaines, pour ne dessiner et ne coder chaque forme qu'une fois.

### Formes de base

| Domaine | Niveau | Petit | Moyen | Grand | Sous-écran |
|---|---|---|---|---|---|
| `light` lumière | 1 | Appui : allumer, éteindre | Pareil, avec l'intensité | Jauge d'intensité | Lumière plein écran |
| `switch` prise | 1 | Appui : allumer, éteindre | Pareil, avec l'état | — | Aucun |
| `cover` volet | 1 | Appui : ouvrir, fermer | Pareil, avec l'ouverture | Jauge de position | L'image de ce qui s'ouvre, qui se glisse au doigt, et les mouvements ; avec des lames, deux jauges fines, hauteur et lames |
| `cover` garage, portail, porte | 1 | Appui : fermer ; ouvrir passe par le sous-écran | Pareil, avec l'état | Jauge de position ; fermé, la cellule porte un chevron, l'appui ouvre le sous-écran et le doigt poussé jusqu'en haut ouvre | Jauge à pousser pour ouvrir, à côté de l'image ; ouvert, la position redevient libre |
| `climate` chauffage | 1 | Appui : ouvre le réglage | Mode et consigne | Jauge de consigne | Chauffage plein écran |
| `media_player` média | 1 | Appui : ouvre la télécommande | Ce qui joue, avec précédent, lecture, suivant, ou moins, plus, silence | Jauge de volume ; enceinte avec pistes : précédent, lecture, suivant ; télé : silence | Selon l'appareil : enceinte (lecture, groupe, bibliothèque), télé ou ampli (sources, ambiances) |
| `scene` scène | à la main si sans pièce | Appui : lancer | Nom et « Scène » ou « Active » | — | Aucun |
| `script` action | à la main si sans pièce | Appui : lancer | Nom | — | Aucun |

### Bascules (gabarit de la prise)

| Domaine | Niveau | Petit | Moyen | Grand | Sous-écran |
|---|---|---|---|---|---|
| `input_boolean` interrupteur virtuel | à la main | Appui : activer, désactiver | Pareil, avec l'état | — | Aucun |
| `automation` automatisation | à la main | Appui : activer, mettre en pause. Jamais de déclenchement | Pareil, avec « Active » ou « En pause » | — | Aucun |
| `remote` télécommande | à la main | Appui : allumer, éteindre l'appareil | Pareil, avec l'état | — | Aucun en v1 (le pavé directionnel est « plus tard ») |

### Déclencheurs (gabarit de l'action)

| Domaine | Niveau | Petit | Moyen | Grand | Sous-écran |
|---|---|---|---|---|---|
| `button`, `input_button` bouton | à la main | Appui : lancer | Nom | — | Aucun ; un bouton « Redémarrer » ou de mise à jour (classe `restart` ou `update`) ouvre une confirmation par la jauge |

### Bascule et jauge (gabarit de la lumière)

| Domaine | Niveau | Petit | Moyen | Grand | Sous-écran |
|---|---|---|---|---|---|
| `fan` ventilateur | 1 | Appui : allumer, éteindre | Pareil, avec la vitesse en % | Jauge de vitesse | Vitesse, oscillation, sens, modes |
| `humidifier` humidificateur | 1 | Appui : allumer, éteindre | Pareil, avec l'humidité cible en % | Jauge d'humidité cible | Cible, mode, humidité mesurée |

### Consigne (gabarit du chauffage)

| Domaine | Niveau | Petit | Moyen | Grand | Sous-écran |
|---|---|---|---|---|---|
| `water_heater` chauffe-eau | 1 | Appui : ouvre le réglage | Mode et consigne | Jauge de consigne | Consigne, mode, absence |

### Ouverture (gabarit du volet)

| Domaine | Niveau | Petit | Moyen | Grand | Sous-écran |
|---|---|---|---|---|---|
| `valve` vanne | 1 | Appui : fermer ; ouvrir passe par le sous-écran | Pareil, avec l'état | Jauge de position si la vanne la gère ; fermée, la cellule porte un chevron, l'appui ouvre le sous-écran et le doigt poussé jusqu'en haut ouvre | Jauge à pousser pour ouvrir, à côté de l'image ; ouvert, la position redevient libre |

### Verrou

| Domaine | Niveau | Petit | Moyen | Grand | Sous-écran |
|---|---|---|---|---|---|
| `lock` serrure | 1 | Appui : verrouille ; sur une serrure verrouillée, ouvre le sous-écran | Pareil, avec l'état écrit (« Verrouillée », « Bloquée ») | — | Jauge à pousser jusqu'en haut pour déverrouiller, bouton « Verrouiller », seconde jauge si la serrure ouvre la porte, auteur du dernier changement ; avec un code, le pavé |
| `siren` sirène | à la main | Appui : arrête la sirène ; silencieuse, ouvre le sous-écran | Pareil, avec l'état | — | Son, durée et volume si la sirène les accepte, puis jauge à pousser pour déclencher ; « Arrêter » quand elle sonne |

### Sélecteur

| Domaine | Niveau | Petit | Moyen | Grand | Sous-écran |
|---|---|---|---|---|---|
| `select`, `input_select` liste de modes | à la main | Icône, nom, option en cours ; appui : ouvre la liste | Option en cours écrite en grand (« Éco ») | — | Les options en grandes cases, deux par ligne ; jusqu’à quatre elles remplissent l’écran, au-delà la liste défile |

Les radiateurs au fil pilote, que certaines intégrations exposent comme une liste de modes, prennent cette forme avec une icône de radiateur. Libellés : ceux qu'affiche Home Assistant.

### Valeur

| Domaine | Niveau | Petit | Moyen | Grand | Sous-écran |
|---|---|---|---|---|---|
| `number`, `input_number` nombre | à la main | Icône et valeur ; appui : ouvre le réglage | Valeur en grand chiffre, avec son unité | Jauge, aux bornes et au pas de l'entité ; la valeur n'y est écrite qu'une fois | Les bornes sous le nom, jauge et deux grands boutons ; un nombre à saisir (mode `box`, ou plus de 256 pas) : la valeur seule entre ses deux boutons |

### Temps

| Domaine | Niveau | Petit | Moyen | Grand | Sous-écran |
|---|---|---|---|---|---|
| `timer` minuteur | à la main | Appui : lancer, mettre en pause | L'état (prêt, en cours, en pause) et le temps restant en grand | — | Un cadran : tourné puis lancé quand il est prêt ; en cours, l'heure de fin, une minute de plus ou de moins, pause, annuler, terminer |
| `time`, `input_datetime` heure | à la main | Icône et heure ; appui : ouvre le réglage | Heure en grand | — | Heure en grand ; heures et minutes réglées par pas (− et +), de 5 en 5 pour les minutes (2026-12-21, à revoir sur un vrai panneau) |

Un `input_datetime` qui porte une date n'est pas pris : il n'y a pas de sélecteur de date.

### Robot

| Domaine | Niveau | Petit | Moyen | Grand | Sous-écran |
|---|---|---|---|---|---|
| `vacuum` aspirateur | 1 | Appui : lance le nettoyage ; s'il nettoie, le renvoie à la base | Pareil, avec l'état écrit (« À la base », « Nettoie ») | — | Démarrer, pause, arrêt, un coin, le trouver, retour à la base, pièces à nettoyer, puissance |
| `lawn_mower` tondeuse | 1 | Appui : lance la tonte ; si elle tond, la renvoie à la base | Pareil, avec l'état écrit | — | Tondre, pause, retour à la base, arrêt |

« Nettoyer des pièces » n'apparaît que si l'aspirateur sait nettoyer par pièce et que des pièces lui sont associées ; celle de l'écran est cochée d'avance. Tous les aspirateurs ne déclarent pas pause et arrêt : la règle 6 s'applique.

### Image

| Domaine | Niveau | Petit | Moyen | Grand | Sous-écran |
|---|---|---|---|---|---|
| `camera` caméra | à la main | Icône et état ; appui : ouvre l'image | Icône et état écrit (« En direct », « Inactive ») | — | L'image plein cadre : image fixe rafraîchie, « Voir sur la télé », allumer et éteindre si la caméra le permet |
| `image` image | à la main | Icône ; appui : ouvre l'image | Icône et nom | — | L'image plein cadre |

Pas de vignette dans la grille. En mode sombre, l'image reste celle que fournit l'appareil : seuls le bouton Fermer et la légende changent.

### Alarme

| Domaine | Niveau | Petit | Moyen | Grand | Sous-écran |
|---|---|---|---|---|---|
| `alarm_control_panel` alarme | à la main | Icône et état ; appui : ouvre le sous-écran | État écrit (« Désarmée », « Armée, absent ») | — | Modes d'armement en gros boutons, jauge à pousser pour déclencher si l'alarme le permet sans code, pavé numérique pour désarmer ; déclenchée, plein écran corail |

Sans code côté Home Assistant, désarmer se fait par la jauge à pousser. Une alarme déclenchée reprend l'alerte plein écran.

### Listes

| Domaine | Niveau | Petit | Moyen | Grand | Sous-écran |
|---|---|---|---|---|---|
| `todo` liste | à la main | Icône et nombre restant ; appui : ouvre la liste | Nombre d'articles restants en grand chiffre | — | La liste, avec notes et échéances ; un appui coche ou décoche ; retirer les articles faits. Pas d'ajout |
| `calendar` agenda | à la main | Icône ; appui : ouvre l'agenda | Prochain événement et son moment (« Aujourd'hui, 14:00 ») ; rempli pendant un événement | — | L'agenda du jour, en lecture, l'événement en cours rempli ; sans rien, le prochain |
| `weather` météo | à la main | Pictogramme du temps ; appui : ouvre les prévisions | Pictogramme et température extérieure | — | Le temps qu'il fait, puis les jours ou les heures (ou le jour et la nuit) ; sans prévisions, les mesures |

### Lectures et mises à jour

Depuis la 0.6.0, tous ajoutés à la main : ni la génération d'un écran, ni la page « Maison », ni les suggestions n'en ajoutent. La recherche de l'éditeur replie les capteurs et les détecteurs d'une pièce tant qu'on ne cherche ni ne filtre.

| Domaine | Niveau | Petit | Moyen | Grand | Sous-écran |
|---|---|---|---|---|---|
| `sensor` capteur | à la main | Icône, nom et valeur avec son unité | La valeur en grand chiffre | — | La valeur en grand et l'heure de son dernier changement ; rien à toucher |
| `binary_sensor` détecteur | à la main | Icône et état (« Ouverte », « Détecté ») ; rempli quand il est actif, en couleur d'alerte pour la fumée, le gaz, le monoxyde, la fuite et la sécurité | Pareil | — | L'état en grand et depuis quand ; rien à toucher |
| `counter` compteur | à la main | Icône et nombre ; appui : ouvre le réglage | Le nombre en grand | — | Le nombre, moins, plus, « Remettre à zéro » |
| `update` mise à jour | à la main | Icône et état (« Disponible », « À jour ») ; appui : ouvre le sous-écran | Pareil, avec l'avancement pendant l'installation | — | Versions installée et nouvelle, nouveautés ; pour un administrateur, « Ignorer » et « Installer », qui demande la jauge poussée ; une explication pour les autres comptes |

## Domaines sans cellule (1, plus la météo, les ouvertures et la sécurité dans l'en-tête)

| Domaine | Place |
|---|---|
| `sensor` | En plus de sa cellule, en-tête de la pièce : température et humidité, plus une troisième mesure au choix dans l'éditeur (CO₂, puissance, luminosité). Une mesure de diagnostic n'a pas de cellule. |
| `binary_sensor` | Ouvertures (porte, fenêtre, garage) : une pastille dans l'en-tête, visible seulement quand quelque chose est ouvert (« 2 ouvertes ») ; sur la page « Maison », le compte de toute la maison. Sécurité (fumée, gaz, monoxyde, fuite d'eau) : alerte plein écran sur tous les écrans, qui les sort de veille (« Fumée détectée · Entrée »), fermée d'un appui, puis pastille dans l'en-tête tant que le capteur est actif. Mouvement, présence, batterie, problème, « en marche » : ni en-tête ni alerte, seulement leur cellule. |
| `person` | En-tête de la page « Maison » : qui est là. |
| `weather` | En-tête de la page « Maison » : pictogramme et température extérieure (en plus de sa cellule). |

Dans l'en-tête, les pastilles d'ouverture et de sécurité remplacent la phrase d'état sous le nom de la pièce. La troisième mesure tient avec un nom de pièce court ; pour un nom long, le nom passe en plus petit, puis les mesures perdent leur pastille. L'alerte plein écran est la même en clair et en sombre.

## Domaines jamais sur l'écran (21)

| Domaines | Raison |
|---|---|
| `text`, `input_text` | Pas de clavier sur un interrupteur. |
| `date`, `datetime` | Pas de sélecteur de date. |
| `schedule` | Se règle dans Home Assistant ; rien d'utile à toucher au mur. |
| `event` | Ce sont des télécommandes physiques : rien à afficher. |
| `sun`, `zone`, `device_tracker`, `geo_location` | Rien à toucher ; `sun` peut servir en coulisse au mode clair ou sombre. |
| `air_quality` | Déprécié par Home Assistant au profit des capteurs. |
| `infrared`, `radio_frequency` | Émetteurs utilisés par d'autres intégrations. |
| `notify`, `tts`, `stt`, `wake_word`, `conversation`, `assist_satellite`, `ai_task`, `image_processing` | Tuyauterie de voix, d'IA et de messages. |

## Ce qui reste « plus tard » (des pièces, pas des domaines)

- Bascule entre deux options désignées dans l'éditeur, pour le sélecteur.
- Pavé directionnel plein écran pour `remote`.
- Réveil de l'écran par un capteur de présence.
- Sélecteur de date ; ajout d'un article dans une liste (il faudrait un clavier).
- Graphique d'historique pour un capteur.
- Chaque écran expose un `notify`, pour qu'une automatisation y affiche un message.

## Pièces à dessiner pour Citron

Les trois cellules, la jauge, le signe d'état, l'en-tête, le plein écran, la veille, et les pièces nées de cette fiche : alerte plein écran, pastille d'en-tête, confirmation par la jauge, liste d'options, pavé numérique, image plein cadre, double jauge heures et minutes, liste à cocher, agenda du jour, prévisions.

## Points ouverts

- Les scènes et les actions n'ont souvent pas de pièce : la génération ne les trouvera pas. Règle de rattachement à définir (par la pièce des appareils commandés, ou à la main).
- Beaucoup de domaines manquent dans une installation donnée : prévoir des entités de démonstration pour tester caméra, alarme, sirène, vanne, ventilateur, humidificateur, chauffe-eau, tondeuse, minuteur, liste, agenda.
- Vidéo en direct : à mesurer sur un vrai panneau avant de la promettre.
- Code d'alarme saisi sur un panneau : jamais conservé ([spécification de l'affichage mural](../../specs/002-wall-display/spec.md), FR-012).
