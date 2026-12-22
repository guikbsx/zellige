# Feature Specification: Affichage mural

**Feature Branch**: `002-wall-display`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description: "L'affichage mural de Zellige : la fonction qui montre les écrans de carreaux sur un écran mural (grille 4 × 3, trois tailles, gestes, sous-écrans, navigation par pièces, thème Citron, deux styles d'icônes), à partir de docs/produit/decisions.md et docs/produit/domaines.md."

## Périmètre

Le mur est ce qu'on voit et touche sur un panneau accroché dans une pièce. Il montre des **écrans** : des grilles de carreaux qui commandent les appareils de Home Assistant.

Deux documents font foi et ne sont pas recopiés ici :

- [docs/produit/decisions.md](../../docs/produit/decisions.md) : la grille, la règle de geste, la jauge, la navigation, le thème ;
- [docs/produit/domaines.md](../../docs/produit/domaines.md) : pour chacun des 33 domaines qui ont un carreau, ses tailles, son geste et son sous-écran.

**Dedans** : montrer les écrans et la page « Maison », agir sur les appareils, les sous-écrans, l'en-tête, l'alerte, la veille, les états de panne, le choix de l'écran d'un panneau.

**Dehors**, pour les fonctions suivantes : créer, modifier ou supprimer un écran (éditeur) ; les suggestions ; le choix de la couleur, du style d'icônes, du mode et du délai de veille (les réglages vivent dans l'éditeur, le mur les applique) ; des entités Home Assistant pour les écrans ou les panneaux ; tout ce que [domaines.md](../../docs/produit/domaines.md) range dans « plus tard ».

## Clarifications

### Session 2026-12-21

- Q: Sur le grand carreau d'un garage, d'un portail ou d'une vanne fermés, un glissé vers le haut peut-il ouvrir, et jusqu'où faut-il glisser ? → A: Oui, mais seulement si le doigt monte jusqu'en haut ; relâché avant, rien. Le grand carreau vaut alors confirmation, sans plein écran. Le principe II de la constitution s'amende en conséquence, par une pull request à part.
- Q: Qu'éteint le carreau « Tout éteindre » ? → A: Les lumières seulement : celles de la pièce sur un écran de pièce, toutes sur la page « Maison ». Jamais les prises, les radiateurs ni les médias.
- Q: Comment un panneau apprend-il quel écran montrer ? → A: Au mur : la première fois, on touche le nom de l'écran dans une liste et le panneau s'en souvient. On en change par un appui long sur le nom de la pièce.
- Q: Quel style d'icônes par défaut, sachant que les dessins de Zellige deviennent publics dans le dépôt ? → A: Les icônes au trait de Zellige par défaut ; celles de Home Assistant restent au choix dans les paramètres.
- Q: Garde-t-on les choix dessinés et jamais confirmés (connexion perdue, « Sans réponse » après 5 s, veille après 1 minute, mode automatique au coucher du soleil, couleur pour toute l'installation, grands écrans, page « Maison » sans la pièce du panneau, écrans d'exemple avant l'éditeur) ? → A: Oui, tous.

## User Scenarios & Testing *(mandatory)*

Trois personnes s'en servent :

- **la personne devant le mur**, qui touche le panneau, sans avoir rien lu ;
- **l'administrateur**, qui met un panneau en service ;
- **le mainteneur**, qui relit ce qui s'affiche avant de publier.

### User Story 1 - Voir un écran et agir d'un appui (Priority: P1)

La personne devant le mur voit l'écran de sa pièce : son nom, l'heure, et une grille de carreaux. Elle touche un carreau, l'appareil réagit. Sur un grand carreau, elle glisse le doigt de bas en haut pour doser.

**Why this priority**: C'est la raison d'être du mur, et la plus petite tranche utile : voir et commander des lumières et des prises.

**Independent Test**: Sur un Home Assistant de développement avec des appareils de démonstration et un écran d'exemple, ouvrir le mur avec un compte sans droits d'administrateur, toucher les carreaux, glisser sur une jauge, puis changer un appareil depuis Home Assistant.

**Acceptance Scenarios**:

1. **Given** un panneau qui montre un écran, **When** la personne le regarde, **Then** elle voit en haut le nom de l'écran, une phrase d'état et l'heure, puis une grille de 4 colonnes sur 3 rangées dont les carreaux sont à la place et à la taille enregistrées. Les places libres restent vides.
2. **Given** une lumière éteinte, **When** la personne touche son carreau, **Then** la lumière s'allume et le carreau le montre.
3. **Given** un écran affiché, **When** un appareil change d'état ailleurs (interrupteur physique, automatisation, autre panneau), **Then** son carreau suit sans aucune action.
4. **Given** un grand carreau de lumière, **When** la personne glisse le doigt de bas en haut, **Then** la jauge et le chiffre suivent le doigt, et la lumière prend l'intensité choisie au relâcher.
5. **Given** un carreau dont le rond d'icône peut agir, radiateur compris, **When** la personne touche le rond, **Then** l'appareil s'allume ou s'éteint sans que le sous-écran s'ouvre.
6. **Given** un doigt qui se déplace après s'être posé, **When** il quitte le carreau ou glisse sur l'écran, **Then** aucun appui n'est pris en compte.
7. **Given** un compte sans droits d'administrateur, **When** il ouvre le mur, **Then** tout ce qui précède fonctionne.

---

### User Story 2 - Appui long : le contrôle en plein écran (Priority: P1)

La personne garde le doigt sur un carreau. Il s'agrandit jusqu'aux bords et montre tout ce que l'appareil sait faire. Elle règle, puis ferme : le plein écran revient dans son carreau.

**Why this priority**: La grille ne porte qu'un geste par carreau. Sans les sous-écrans, la couleur d'une lumière, les positions d'un volet ou le mode d'un chauffage sont hors d'atteinte.

**Independent Test**: Appuyer longuement sur chaque sorte de carreau, régler, fermer ; recommencer avec « moins de mouvement » activé sur l'appareil.

**Acceptance Scenarios**:

1. **Given** un carreau qui a un sous-écran, **When** la personne appuie longuement, **Then** le carreau s'agrandit jusqu'aux bords de l'écran et le contrôle apparaît dedans, avec le nom de l'appareil, sa pièce, son état et un bouton Fermer.
2. **Given** un sous-écran ouvert, **When** la personne le ferme, **Then** il revient dans son carreau.
3. **Given** un appareil qui ne déclare pas une fonction (pause d'un aspirateur, blanc d'une lumière), **When** son sous-écran s'ouvre, **Then** la commande correspondante n'apparaît pas.
4. **Given** une jauge à zéro ou un appareil éteint, **When** on la regarde, sur le grand carreau comme en plein écran, **Then** une bande grise reste en bas et porte la poignée.
5. **Given** un appareil sans sous-écran (prise, scène, action, interrupteur virtuel, automatisation, télécommande, bouton ordinaire), **When** la personne appuie longuement, **Then** le carreau agit comme à un appui.
6. **Given** un appareil qui demande moins de mouvement, **When** un sous-écran s'ouvre ou un état change, **Then** rien ne s'anime.

---

### User Story 3 - Le sens risqué demande un geste voulu (Priority: P1)

Verrouiller, fermer ou arrêter part au premier appui. Déverrouiller, ouvrir un garage, un portail ou une vanne, déclencher une sirène ou redémarrer demande de pousser une jauge jusqu'en haut.

**Why this priority**: Un panneau au mur est à portée de tous, enfants compris. Une porte ouverte par un doigt qui frôle est le pire défaut possible.

**Independent Test**: Avec des appareils de démonstration, essayer chaque sens risqué par un appui, un appui long, le rond de l'icône, un frôlement et un glissé interrompu.

**Acceptance Scenarios**:

1. **Given** une serrure déverrouillée, **When** la personne touche son carreau, **Then** elle se verrouille.
2. **Given** une serrure verrouillée, **When** la personne touche son carreau ou son rond d'icône, **Then** le sous-écran s'ouvre et la serrure reste verrouillée.
3. **Given** la jauge de déverrouillage, **When** la personne la pousse et relâche avant le haut, **Then** rien ne se passe et la jauge redescend.
4. **Given** la jauge de déverrouillage, **When** la personne la pousse jusqu'en haut, **Then** la serrure se déverrouille.
5. **Given** une sirène silencieuse, **When** la personne la touche, **Then** le sous-écran s'ouvre ; **Given** une sirène qui sonne, **When** elle la touche, **Then** la sirène s'arrête.
6. **Given** un garage, un portail ou une vanne fermés, **When** la personne touche le carreau (petit, moyen ou grand) ou son rond, **Then** le sous-écran s'ouvre et rien ne bouge.
7. **Given** le grand carreau d'un garage, d'un portail ou d'une vanne fermés, **When** la personne glisse vers le haut et relâche avant le haut, **Then** rien ne s'ouvre et la jauge revient à zéro ; **When** elle monte jusqu'en haut, **Then** l'appareil s'ouvre. Une fois ouvert, le même carreau règle librement la position.
8. **Given** un bouton « Redémarrer », **When** la personne le touche, **Then** une confirmation par la jauge s'ouvre.
9. **Given** une alarme armée protégée par un code, **When** la personne veut la désarmer, **Then** un pavé numérique le demande ; un code faux est signalé et effacé. Sans code dans Home Assistant, désarmer passe par la jauge à pousser.

---

### User Story 4 - Savoir quand ça ne va pas (Priority: P2)

Un appareil ne répond pas, le réseau tombe, Home Assistant redémarre. Le mur le montre sans mentir sur l'état réel, et se rétablit seul.

**Why this priority**: Un panneau est allumé des mois, sans personne pour le relancer. Un mur qui affiche un état faux est pire qu'un mur éteint.

**Independent Test**: Débrancher un appareil de démonstration, couper le réseau du panneau, redémarrer Home Assistant, recharger et supprimer des écrans d'exemple.

**Acceptance Scenarios**:

1. **Given** un appareil injoignable, **When** on regarde l'écran, **Then** son carreau est grisé, à sa place.
2. **Given** une commande envoyée, **When** la confirmation n'est pas arrivée, **Then** le carreau montre tout de suite l'état demandé, avec « Envoi… ».
3. **Given** une commande sans confirmation après 5 secondes, **When** le délai passe, **Then** le carreau revient à l'état précédent et dit « Sans réponse » quelques secondes.
4. **Given** un panneau qui perd la connexion, **When** on le regarde, **Then** le dernier état connu reste affiché, grisé, avec « Connexion perdue », l'heure de cet état et un bouton Réessayer ; aucune commande n'est gardée pour plus tard.
5. **Given** la connexion revenue, ou Home Assistant redémarré, **When** le panneau est resté ouvert, **Then** il revient à l'état réel sans qu'on le touche.
6. **Given** un carreau dont l'appareil a été supprimé de Home Assistant, **When** on regarde l'écran, **Then** il dit que l'appareil est introuvable, sans gêner les autres carreaux.
7. **Given** un compte à qui Home Assistant refuse une commande, **When** il touche le carreau, **Then** le carreau dit que la commande a échoué, sans message technique.

---

### User Story 5 - Mettre un panneau en service (Priority: P2)

L'administrateur ouvre l'adresse du mur sur un panneau, avec le compte du panneau. Le panneau apprend quel écran montrer et s'en souvient.

**Why this priority**: Sans cela, chaque redémarrage du panneau demande une manipulation.

**Independent Test**: Ouvrir le mur sur deux appareils différents, leur donner deux écrans différents, les redémarrer.

**Acceptance Scenarios**:

1. **Given** un panneau qui n'a jamais eu d'écran, **When** on y ouvre le mur, **Then** il affiche un écran d'attente avec l'heure, qui propose les écrans existants.
2. **Given** la liste des écrans, **When** on en touche un, **Then** le panneau le montre et le remontre après chaque redémarrage, sans compte d'administrateur.
3. **Given** aucun écran dans Home Assistant, **When** on ouvre le mur, **Then** il dit qu'aucun écran n'existe encore.
4. **Given** un panneau dont l'écran a été supprimé, **When** on le regarde, **Then** il revient à l'écran d'attente.
5. **Given** un panneau qui a un écran, **When** on garde le doigt sur le nom de la pièce, **Then** la liste des écrans revient et un autre peut être choisi.

---

### User Story 6 - Passer d'une page et d'une pièce à l'autre (Priority: P2)

Un écran peut avoir plusieurs pages. La page « Maison » montre les autres pièces, des scènes et des actions, qui est là et le temps dehors.

**Why this priority**: Une page tient 12 places. Une pièce chargée en demande deux, et on veut parfois agir sur la pièce d'à côté.

**Independent Test**: Avec deux écrans d'exemple de deux pages et une page « Maison », feuilleter, ouvrir une autre pièce, revenir.

**Acceptance Scenarios**:

1. **Given** un écran de deux pages, **When** la personne fait glisser le doigt sur le côté, **Then** l'autre page arrive, et des points en bas disent où l'on est.
2. **Given** la page « Maison », **When** on la regarde, **Then** elle montre les carreaux de pièce qu'on y a placés, avec le nom de la pièce, ce qui y est allumé et sa température ; le carreau de la pièce du panneau n'y est pas.
3. **Given** un carreau de pièce, **When** la personne le touche, **Then** le panneau montre l'écran de cette pièce, avec un bouton pour revenir au sien.
4. **Given** un panneau qui montre une autre pièce, un sous-écran ou la page « Maison », **When** la veille commence, **Then** au réveil il montre la première page de son écran.
5. **Given** la page « Maison », **When** on lit son en-tête, **Then** on y voit les personnes présentes, la température extérieure avec son pictogramme et le nombre d'ouvertures de la maison.
6. **Given** un carreau « Tout éteindre » sur l'écran d'une pièce, **When** la personne le touche, **Then** les lumières de la pièce s'éteignent et rien d'autre ; **Given** le même carreau sur la page « Maison », **Then** toutes les lumières de la maison s'éteignent.

---

### User Story 7 - Lire la pièce et être alerté (Priority: P2)

L'en-tête dit la température, l'humidité, une troisième mesure au choix et ce qui est resté ouvert. Une fumée ou une fuite prend tout l'écran, sur tous les panneaux.

**Why this priority**: Une alerte de fumée sur tous les écrans est la seule chose que le mur impose à qui ne le regarde pas.

**Independent Test**: Avec des capteurs de démonstration, ouvrir une fenêtre, déclencher un détecteur de fumée pendant la veille, puis un second capteur.

**Acceptance Scenarios**:

1. **Given** une pièce avec des capteurs, **When** on lit l'en-tête, **Then** on y voit les mesures, mises en forme avec les unités et la langue du compte.
2. **Given** toutes les portes et fenêtres fermées, **When** on lit l'en-tête, **Then** la phrase d'état est là ; **Given** deux ouvertures, **Then** une pastille « 2 ouvertes » la remplace.
3. **Given** un détecteur de fumée, de gaz, de monoxyde ou de fuite d'eau qui se déclenche, **When** un panneau est en veille ou sur n'importe quel écran, **Then** une alerte plein écran dit quoi et où.
4. **Given** l'alerte affichée, **When** la personne touche « J'ai vu », **Then** l'alerte se ferme et une pastille reste dans l'en-tête tant que le capteur est actif.
5. **Given** une alerte fermée, **When** un autre capteur se déclenche, **Then** l'alerte revient.
6. **Given** une alarme déclenchée, **When** on regarde un panneau, **Then** la même alerte s'affiche.
7. **Given** un nom de pièce long, **When** l'en-tête manque de place, **Then** le nom passe en plus petit, puis les mesures perdent leur pastille ronde.

---

### User Story 8 - Tous les appareils, chacun sous sa forme (Priority: P3)

Au-delà des lumières et des prises, les 33 domaines de [domaines.md](../../docs/produit/domaines.md) ont chacun leur carreau : volet, chauffage, média, ventilateur, aspirateur, minuteur, liste, agenda, météo, caméra et les autres.

**Why this priority**: Tout ce qu'on sait dessiner entre dans la première version (décidé). La forme des carreaux est fixée par les histoires précédentes ; celle-ci la remplit.

**Independent Test**: Placer chaque domaine, à chacune de ses tailles, sur des écrans d'exemple, et comparer à sa ligne.

**Acceptance Scenarios**:

1. **Given** un appareil de chaque domaine, **When** on le place à chacune de ses tailles, **Then** le carreau montre et fait ce que dit sa ligne, et son sous-écran aussi.
2. **Given** une liste de modes, un nombre, une heure, une image ou une alarme, **When** la personne touche le rond ou le carreau, **Then** le sous-écran s'ouvre.
3. **Given** une liste de courses, **When** la personne coche un article dans le sous-écran, **Then** il est coché dans Home Assistant. Elle ne peut pas en ajouter.
4. **Given** une caméra ou une image, **When** la personne ouvre son sous-écran, **Then** l'image remplit le cadre ; aucune vignette n'apparaît dans la grille.
5. **Given** un aspirateur qui sait nettoyer par pièce et la pièce de l'écran qui lui est associée, **When** la personne ouvre son sous-écran, **Then** « Cette pièce » est proposé, sinon non.

---

### User Story 9 - La veille et l'apparence (Priority: P3)

Le panneau laissé seul affiche l'heure sur fond noir. Il s'affiche en clair ou en sombre, dans la couleur de l'installation, avec l'un des deux styles d'icônes, et remplit aussi un écran plus grand ou en hauteur.

**Why this priority**: Le confort du mur. Rien d'autre n'en dépend.

**Independent Test**: Ouvrir des écrans d'exemple réglés différemment sur des zones de 480 × 480, 720 × 720, 1280 × 800 et 480 × 854.

**Acceptance Scenarios**:

1. **Given** un panneau que personne ne touche, **When** le délai de veille passe (1 minute par défaut), **Then** il affiche l'heure, la date et la température sur fond noir, avec le nombre de lumières restées allumées.
2. **Given** un panneau en veille, **When** la personne le touche, **Then** il se réveille, et ce toucher n'agit sur aucun appareil.
3. **Given** un écran réglé en clair, en sombre ou en automatique, **When** un panneau le montre, **Then** il suit ce réglage, quel que soit celui du compte connecté. En automatique, il est sombre du coucher au lever du soleil.
4. **Given** une couleur d'installation claire ou foncée, **When** on lit un texte posé dessus, **Then** il est noir ou blanc selon sa clarté, et reste lisible.
5. **Given** le style d'icônes « Zellige » ou « Home Assistant », **When** on regarde un écran, **Then** tous les carreaux, l'en-tête et les sous-écrans suivent ce style.
6. **Given** un carré de 720 × 720, **When** il montre un écran, **Then** la même page est agrandie ; **Given** un paysage ou un portrait assez grand, **Then** deux pages sont côte à côte ou l'une sous l'autre.
7. **Given** un compte en français, en anglais ou dans une autre langue, **When** il ouvre le mur, **Then** les textes de Zellige sont en français, en anglais, et en anglais.

### Edge Cases

- **Deux appuis rapprochés** sur le même carreau avant la confirmation : la dernière volonté l'emporte, et le carreau ne clignote pas entre les deux.
- **Un glissé** commencé sur un grand carreau : vertical, il règle la jauge ; horizontal, il change de page. Il ne fait jamais les deux.
- **Un frôlement sur une jauge** ne règle rien. La jauge ne saute pas à l'endroit touché : elle part de sa valeur et suit le déplacement du doigt, passé les premiers millimètres. La « pousser jusqu'en haut » veut dire l'amener en haut, depuis là où elle est.
- **Deux panneaux** commandent le même appareil : les deux montrent le même état.
- **L'écran change** (éditeur) pendant qu'un panneau le montre : le panneau suit sans rechargement. Un sous-écran ouvert dont le carreau a disparu se ferme.
- **Zellige est rechargé** pendant que le mur est ouvert : aucune erreur technique, le mur revient seul.
- **Zellige est mis à jour** : un panneau en veille se recharge seul pour prendre la nouvelle version.
- **Une donnée d'écran invalide** (taille que le domaine n'a pas, deux carreaux sur la même place) est refusée à l'enregistrement. Lue malgré tout, elle laisse la place vide sans casser la page.
- **Un nom trop long** est coupé proprement, sans pousser le reste.
- **Une valeur trop longue** pour son carreau (l'option d'une liste, un mode) est écrite plus petit, jusqu'à la moitié de sa taille ; si cela ne suffit pas, elle passe sur deux lignes, puis est coupée. Le nom du carreau garde sa place, et le texte entier reste lisible dans le sous-écran.
- **Un écran d'une seule page** sur un grand panneau est centré.
- **Une alerte pendant un sous-écran** ou un glissé : l'alerte passe devant, et le geste en cours n'envoie rien.
- **Un panneau sans accès à Internet** affiche tout : polices et icônes comprises.
- **Les icônes de Home Assistant** ne peuvent pas être dessinées : le mur montre celles de Zellige.

## Requirements *(mandatory)*

### Functional Requirements

**Écran et grille**

- **FR-001**: Le mur DOIT montrer une page comme une grille de 4 colonnes sur 3 rangées de carreaux carrés, avec les tailles 1 × 1, 2 × 1 et 2 × 2, aux places enregistrées. Il NE DOIT jamais réorganiser un écran.
- **FR-002**: Sur une zone de 480 × 480 px, la page DOIT tenir en entier sans défilement, avec son en-tête, des carreaux d'environ 104 px et des gouttières d'environ 10 px.
- **FR-003**: Sur un grand carreau à jauge, le chiffre DOIT être aussi près du bas du carreau que le rond de l'icône l'est du haut.
- **FR-004**: Un carreau DOIT suivre l'état réel de son appareil sans action de la personne.

**Gestes et jauges**

- **FR-005**: Chaque domaine DOIT avoir les tailles, le geste à l'appui, le contenu et le sous-écran de sa ligne dans [domaines.md](../../docs/produit/domaines.md), et suivre ses règles (la règle 7 concerne l'éditeur).
- **FR-006**: Un appui long DOIT ouvrir le sous-écran quand il existe, et agir comme un appui sinon.
- **FR-007**: Le rond de l'icône DOIT agir sur chaque carreau dont le domaine a quelque chose à allumer, ouvrir ou lancer, sans ouvrir de sous-écran, sauf vers un sens risqué.
- **FR-008**: Une jauge DOIT toujours montrer sa poignée, bande grise comprise à zéro ou éteinte, et n'envoyer la valeur qu'au relâcher.
- **FR-009**: La grille et les sous-écrans NE DOIVENT contenir aucun curseur horizontal.
- **FR-010**: Un doigt qui se déplace NE DOIT PAS compter comme un appui.

**Sens sûr, sens risqué**

- **FR-011**: Déverrouiller, ouvrir un garage, un portail ou une vanne fermés, déclencher une sirène et redémarrer NE DOIVENT PAS pouvoir partir d'un appui, d'un appui long, du rond de l'icône ou d'un frôlement. Ils DOIVENT demander une jauge poussée jusqu'en haut : dans le sous-écran, ou, pour une ouverture fermée, sur son grand carreau.
- **FR-012**: Un code d'alarme NE DOIT jamais être conservé ni écrit dans un journal, et DOIT être effacé de l'écran dès son envoi ou à la fermeture.

**Domaines et sous-écrans**

- **FR-013**: Un sous-écran NE DOIT montrer que les fonctions que l'appareil déclare.
- **FR-014**: Le nom et les valeurs d'un appareil DOIVENT être ceux que Home Assistant affiche, sauf un nom ou une icône choisis pour le carreau.
- **FR-015**: Un carreau « Tout éteindre », de petite taille, DOIT pouvoir être posé sur un écran. Il éteint les lumières de la pièce, ou toutes celles de la maison sur la page « Maison » : les lumières sans catégorie et non masquées, jamais les prises, les radiateurs ni les médias.

**En-tête et alertes**

- **FR-016**: L'en-tête d'une pièce DOIT montrer le nom, la phrase d'état ou la pastille d'ouvertures, les mesures choisies et l'heure.
- **FR-017**: Un capteur de sécurité actif ou une alarme déclenchée DOIT afficher une alerte plein écran sur tous les panneaux, veille comprise, en moins de 2 secondes, identique en clair et en sombre.
- **FR-018**: Les capteurs de mouvement, de présence dans une pièce, de batterie, de signal, de problème et d'énergie cumulée NE DOIVENT PAS apparaître dans l'en-tête ni en alerte.

**Navigation**

- **FR-019**: Un écran DOIT pouvoir avoir plusieurs pages, feuilletées par un glissé horizontal.
- **FR-020**: La page « Maison » DOIT être commune à tous les écrans, masquer sur chaque panneau sa propre pièce, et permettre d'ouvrir l'écran d'une autre pièce puis de revenir.

**États du mur**

- **FR-021**: Un appareil injoignable DOIT être grisé à sa place.
- **FR-022**: Une commande DOIT s'afficher tout de suite, puis revenir en arrière avec « Sans réponse » si rien ne la confirme en 5 secondes.
- **FR-023**: Connexion perdue, le mur DOIT garder le dernier état grisé, le dire, et se rétablir seul. Il NE DOIT PAS mettre de commandes en attente pour les envoyer plus tard.
- **FR-024**: Aucun message technique NE DOIT apparaître sur le mur.

**Panneau, comptes et données**

- **FR-025**: Le mur DOIT avoir sa propre adresse, ouverte à tous les comptes et absente de la barre latérale.
- **FR-026**: Un panneau sans écran DOIT afficher un écran d'attente qui propose les écrans existants, et DOIT se souvenir du choix sans compte d'administrateur. Un appui long sur le nom de la pièce DOIT rouvrir la liste.
- **FR-027**: Le mur NE DOIT modifier aucun écran ni aucun réglage de l'installation. Il agit sur les appareils avec les droits du compte connecté.
- **FR-028**: Les écrans, la page « Maison » et les réglages communs DOIVENT être gardés dans Home Assistant, survivre aux redémarrages et aux mises à jour, et disparaître quand Zellige est supprimé.
- **FR-029**: Le mur DOIT suivre sans rechargement un écran ou un réglage modifié.
- **FR-030**: Le dépôt DOIT fournir de quoi remplir un Home Assistant de développement avec des écrans d'exemple qui couvrent les 33 domaines, leurs tailles et les cas de cette spécification.

**Veille et apparence**

- **FR-031**: Le mur DOIT passer en veille après le délai de l'écran (1 minute si rien n'est réglé, ou jamais), sur fond noir, et se réveiller d'un toucher qui n'agit sur rien.
- **FR-032**: Le mur DOIT appliquer le thème Citron, en clair ou en sombre selon le réglage de l'écran, avec la couleur de l'installation (jaune par défaut), sans dépendre du thème du compte connecté.
- **FR-033**: Le texte posé sur la couleur DOIT passer en noir ou en blanc selon sa clarté, avec un contraste d'au moins 4,5 pour 1, quelle que soit la couleur choisie.
- **FR-034**: Le mur DOIT offrir deux styles d'icônes pour toute l'installation : les icônes au trait de Zellige, par défaut, et celles de Home Assistant.
- **FR-035**: Les changements d'état et l'ouverture des sous-écrans DOIVENT être animés avec des ressorts, sur la seule taille, la position, l'opacité et la couleur, sans flou, et rester immobiles quand l'appareil demande moins de mouvement.

**Textes, poids et matériel**

- **FR-036**: Les textes de Zellige DOIVENT exister en anglais et en français et suivre la langue du compte, avec l'anglais pour toute autre langue.
- **FR-037**: Le mur NE DOIT rien charger depuis Internet. La police et les icônes sont livrées avec l'intégration.
- **FR-038**: À son ouverture avec les icônes de Zellige, le mur DOIT télécharger au plus 200 ko compressés, dont au plus 100 ko de code. Le style « Home Assistant » ne DOIT charger en plus que les icônes affichées.
- **FR-039**: Le mur DOIT s'afficher et fonctionner sur les navigateurs embarqués depuis 2018.
- **FR-040**: Chaque carreau et chaque commande DOIVENT avoir un nom et un état lisibles par un lecteur d'écran, et une zone de toucher d'au moins 44 px de côté.

### Key Entities

- **Écran** : ce qu'un panneau montre. Un nom, une pièce, une ou plusieurs pages, les mesures de son en-tête, son mode (clair, sombre, auto), son délai de veille.
- **Page** : une grille de 4 × 3 places.
- **Carreau** : une place et une taille sur une page, avec un appareil (ou une pièce, ou une action intégrée), et au besoin un nom et une icône choisis.
- **Page « Maison »** : une page commune à tous les écrans.
- **Réglages communs** : la couleur et le style d'icônes de l'installation.
- **Panneau** : l'appareil au mur, et l'écran qu'il a retenu.
- **Alerte** : un capteur de sécurité ou une alarme qui se déclenche, avec son lieu.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Le mur montre son écran en moins de 3 secondes après l'ouverture de son adresse, sur un ordinateur de développement ; la mesure sur un vrai panneau reste à prendre.
- **SC-002**: Un carreau réagit à l'œil en moins de 0,2 seconde après le doigt.
- **SC-003**: Un changement fait ailleurs apparaît sur le mur en moins d'une seconde.
- **SC-004**: Les 33 domaines sont vérifiés à chacune de leurs tailles, en clair et en sombre, avec leur sous-écran.
- **SC-005**: Aucune action risquée ne part d'un seul appui ou d'un frôlement, dans 100 % des essais.
- **SC-006**: Une personne qui n'a jamais vu le mur allume une lumière et règle son intensité sans explication.
- **SC-007**: Après une coupure du réseau ou un redémarrage de Home Assistant, le panneau revient à l'état réel dans les 30 secondes qui suivent le retour, sans qu'on le touche.
- **SC-008**: À son ouverture, le mur télécharge au plus 200 ko compressés et n'envoie aucune requête vers Internet.
- **SC-009**: Aucun identifiant de texte brut ni message technique n'apparaît sur le mur.

## Assumptions

- **Le socle est là.** L'intégration, son onglet et ses contrôles viennent de [001-foundation](../001-foundation/spec.md).
- **Pas encore d'éditeur.** Les écrans se font avec l'éditeur, spécifié ensuite. D'ici là, le mur se construit et se vérifie avec des écrans d'exemple (FR-030), et rien n'est publié.
- **Page « Maison ».** Elle est commune à tous les écrans. La maquette de l'éditeur propose aussi une page propre à un écran : la spécification de l'éditeur en décidera.
- **Aucun panneau de test.** La fluidité des ressorts, l'agrandissement d'un carreau, ce qui s'affiche autour du mur et la version réelle du navigateur se regardent sur un vrai panneau dès qu'il y en a un. D'ici là, rien n'est figé sur ces points.
- **Caméra.** La première version montre une image fixe rafraîchie. La vidéo en direct se décidera après mesure sur un vrai panneau.
- **Icônes.** Les icônes au trait de Zellige entrent dans le dépôt avec cette fonction (accepté par le mainteneur). Comment dessiner celles de Home Assistant sans Internet se résout au plan ; toute dépendance nouvelle se demande au mainteneur.
- **Police.** Onest est livrée avec l'intégration ; le plan vérifie sa licence.
- **Météo de l'en-tête « Maison ».** Celle qu'indiquent les données de l'écran, choisie dans l'éditeur ; à défaut, la première météo de l'installation.

### Décisions prises avec cette spécification

Les questions ouvertes 9 à 13 de l'architecture, que cette fonction devait régler, sont tranchées par délégation du mainteneur et notées dans le cadre technique d'[AGENTS.md](../../AGENTS.md) : le stockage des écrans, qui rassemble les pièces, les données en direct, les gestes et le mode sombre du mur.
