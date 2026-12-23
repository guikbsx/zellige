# Feature Specification: Recherche filtrée, tableaux de bord et navigation animée

**Feature Branch**: `007-search-dashboards-motion` (les documents ; puis une branche par lot)

**Created**: 2026-12-23

**Status**: codée (lots 1 à 9) et essayée dans un Home Assistant de développement ; restent le plus vieux navigateur, un vrai panneau et la publication

**Input**: demandes après l'essai de la 0.4.0, validées sur maquettes le 2026-12-23. Les maquettes sont hors dépôt. La spécification l'emporte sur elles ; elles guident l'allure. Les images « côté Home Assistant » sont des dessins, pas des captures.

Version visée : 0.5.0. Aucune donnée enregistrée par la 0.4.0 ne change de forme.

Les choix marqués **Proposé** n'ont pas été demandés ni montrés : ils sont à confirmer. Ils sont rassemblés dans [« Propositions à confirmer »](#propositions-à-confirmer).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Trouver un appareil avec la recherche et les filtres (Priority: P1)

La personne ajoute un appareil à un écran. La pièce de l'écran est déjà cochée. Elle tape quelques lettres, choisit un type, ou ouvre les filtres, comme dans Home Assistant.

**Why this priority**: c'est le geste le plus fréquent de l'éditeur, et celui qui devient pénible quand la maison est grande.

**Independent Test**: sur un écran « Salon » d'une maison de plusieurs pièces, trouver une prise de la Cuisine sans retirer le filtre à la main, puis toutes les lumières d'un étage portant une étiquette.

**Acceptance Scenarios**:

1. **Given** un écran attaché au Salon, **When** on ouvre « Ajouter un appareil », **Then** la pastille « Salon » est posée et seuls ses appareils sont listés, avec « N autres dans d'autres pièces · Tout afficher ».
2. **Given** cet écran, **When** on tape « bouilloire », qui est dans la Cuisine, **Then** la liste dit « Rien dans Salon. » et la montre sous « Ailleurs dans la maison ».
3. **Given** le panneau des filtres, **When** on coche un étage, **Then** toutes ses pièces sont cochées, et une seule pastille porte le nom de l'étage.
4. **Given** « Salon » et l'étiquette « Ambiance », **When** on lit la liste, **Then** seuls les appareils du Salon qui portent cette étiquette y sont.
5. **Given** un appareil masqué dans Home Assistant, **When** « Cachée » n'est pas cochée, **Then** il n'est listé nulle part, même en tapant son nom.
6. **Given** des filtres posés, **When** on règle une case puis qu'on revient à l'ajout, **Then** les filtres sont les mêmes ; **When** on revient à la liste des écrans et qu'on rouvre l'écran, **Then** ils repartent des pièces de l'écran.
7. **Given** la rangée d'actions, **When** on la choisit, **Then** la même recherche et les mêmes filtres servent, limités à ce qui peut y aller ; une scène ou une action se pose en case par « Ajouter un appareil », sans fenêtre à part.

---

### User Story 2 - Un réglage de case sans « Déplacer vers… » (Priority: P3)

Le réglage d'une case ne porte plus ce bouton. On déplace une case en la tirant, ou par un appui long au téléphone.

**Why this priority**: demande simple et sans risque ; elle passe avant les deux histoires suivantes dans les lots.

**Independent Test**: choisir une case à l'ordinateur puis au téléphone : le bouton n'y est plus ; la tirer, l'appui long et la touche M la déplacent toujours.

**Acceptance Scenarios**:

1. **Given** une case choisie, **When** on lit son réglage (colonne ou feuille du téléphone), **Then** il n'y a pas de « Déplacer vers… ».
2. **Given** une case qui a le focus, **When** on appuie sur M, **Then** le déplacement au clavier commence comme avant.

---

### User Story 3 - En faire un tableau de bord de Home Assistant (Priority: P2)

Un administrateur fait d'un écran un tableau de bord : il apparaît dans les tableaux de bord de Home Assistant, s'ajoute à la barre latérale, se réserve aux administrateurs, se renomme et se supprime là-bas, comme les autres.

**Why this priority**: elle ouvre les écrans, surtout les adaptatifs, aux téléphones et ordinateurs de toute la maison.

**Independent Test**: depuis les réglages d'un écran « Salon », créer le tableau, l'ouvrir avec un compte sans droits d'administrateur et allumer une lumière.

**Acceptance Scenarios**:

1. **Given** les réglages d'un écran, **When** on touche « Créer », remplit la fenêtre et confirme, **Then** le tableau existe dans Home Assistant, avec « Ouvrir » et « Le gérer dans Home Assistant », et la liste des écrans porte la pastille « Tableau de bord ».
2. **Given** « Ajouter un tableau de bord » dans Home Assistant, **When** on choisit « Zellige » sous « Tableaux de bord communautaires » puis un écran, **Then** le tableau montre cet écran.
3. **Given** le tableau ouvert, **When** on le regarde, **Then** l'écran y est comme au mur, sur toute la vue, sous la barre du haut de Home Assistant ; il ne s'endort pas et ne recharge pas la page.
4. **Given** le tableau ouvert sur un téléphone, **When** on regarde la liste des panneaux dans Zellige, **Then** ce téléphone n'y est pas.
5. **Given** un écran qui a un tableau, **When** on supprime l'écran, **Then** on propose de supprimer aussi le tableau.
6. **Given** un tableau supprimé dans Home Assistant, **When** on revient dans Zellige, **Then** la pastille a disparu.
7. **Given** Home Assistant qui refuse la création depuis Zellige, **When** on confirme, **Then** une phrase dit comment le faire par « Ajouter un tableau de bord ».

---

### User Story 4 - Aller et venir avec des transitions (Priority: P2)

Comme sur un iPhone : la vue ouverte pousse la précédente, un retour porte le nom d'où l'on vient, menus et fenêtres arrivent en douceur et repartent de même.

**Why this priority**: c'est du confort ; elle touche toutes les vues, donc elle vient en dernier.

**Independent Test**: parcourir liste, écran, réglages, panneaux et revenir, à l'ordinateur et au téléphone ; refaire avec « moins de mouvement ».

**Acceptance Scenarios**:

1. **Given** la liste des écrans, **When** on touche un écran, **Then** son aperçu grandit jusqu'à l'éditeur ; **When** on revient, **Then** il retourne à sa carte.
2. **Given** un écran, **When** on ouvre ses réglages, **Then** ils poussent la vue précédente, qui recule et s'assombrit, et le retour dit « ‹ Salon ».
3. **Given** « Panneaux » ouvert depuis les réglages du Salon, **When** on touche le retour, **Then** on revient à ces réglages.
4. **Given** les suggestions du Salon, **When** on touche le retour, **Then** on revient à l'écran du Salon, pas à la liste.
5. **Given** « moins de mouvement », **When** on change de vue, **Then** rien ne bouge et les retours fonctionnent de même.
6. **Given** un navigateur ancien, **When** on change de vue, **Then** la vue change sans animation et sans erreur.

### Edge Cases

- **Recherche** : un écran sans pièce n'a aucune pièce cochée ; une pièce supprimée de Home Assistant est ignorée ; une maison sans étage liste les pièces à plat ; des pièces sans étage sont rangées sous « Sans étage » ; des filtres qui ne laissent rien disent « Aucune ligne ne correspond aux filtres actuels. » avec « Effacer le filtre » ; une liste longue se coupe en morceaux comme aujourd'hui.
- **Recherche, capteurs** : les capteurs et les détecteurs d'ouverture n'ont pas de case (décision de produit) ; ils ne sont donc ni listés ni comptés, contrairement à ce que dessinent les maquettes.
- **Tableau de bord, écran supprimé** : un tableau où la personne a ajouté autre chose n'est jamais supprimé par Zellige.
- **Tableau de bord, écran renommé** : le titre du tableau ne suit pas.
- **Tableau de bord, écran disparu** : un tableau qui montre un écran supprimé dit « Cet écran n'existe plus », sans proposer la liste des écrans.
- **Tableau de bord, Zellige désinstallé** : le tableau reste, en erreur ; le README le dit.
- **Tableau de bord, mise à jour** : une page de Home Assistant déjà ouverte prend la nouvelle version à son prochain chargement.
- **Administrateur uniquement** : cela masque le tableau aux autres comptes ; cela ne protège pas les appareils, que chacun pilote selon ses droits dans Home Assistant.
- **Vieux appareil** : le mode mural `/zellige_wall` reste le choix pour un panneau au mur.
- **Navigation** : changer de vue pendant une transition la termine et passe à la suivante ; un geste n'est jamais perdu.

## Requirements *(mandatory)*

### Functional Requirements

#### Recherche et filtres

- **FR-001** L'ajout d'un appareil offre, de haut en bas : une recherche (« Rechercher parmi N entités »), un bouton « Filtres » avec le nombre de filtres actifs, les pastilles des filtres posés, une ligne de types qui défile sur le côté, puis la liste.
- **FR-002** Sur un écran attaché à des pièces, elles sont cochées à l'ouverture. Chaque pastille se retire d'un appui ; « Effacer le filtre » retire tout ; « Pièce de l'écran » ou « Pièces de l'écran » les remet quand elles ne sont plus toutes cochées.
- **FR-003** La pièce ne cache rien à la recherche : ce qu'on tape est aussi cherché hors des pièces cochées, sous « Ailleurs dans la maison ». Sans texte, la liste se termine par « N autres dans d'autres pièces · Tout afficher ».
- **FR-004** La recherche ignore majuscules et accents ; chaque mot doit se trouver dans le nom, l'appareil, la pièce, l'étage, le domaine, l'intégration, une étiquette ou l'identifiant.
- **FR-005** La ligne de types porte « Tout » puis Lumières, Interrupteurs, Volets, Thermostats, Multimédia, Scènes, puis les autres domaines présents, chacun avec son nombre ; un type sans rien n'y est pas.
- **FR-006** Le panneau des filtres remplace la liste, en sections à déplier : **Pièces** (par étage, la case de l'étage à trois états ; « Aucune pièce »), **Dans Zellige** (Pas encore placées, Sur cette page, Sur une autre page, Nouvelles), **Domaines**, **Classe d'appareil**, **Appareils** (avec une recherche au-delà de 8), **Intégrations**, **Étiquettes** (avec leur couleur), **État** (Disponible, Indisponible, Cachée). En bas, « Effacer » et « Afficher N résultats ».
- **FR-007** Chaque choix porte le nombre de lignes qu'il donnerait avec les autres filtres ; un choix à zéro est grisé (ou absent, dans les listes longues : domaines, classes d'appareil, appareils, intégrations).
- **FR-008** Les filtres se cumulent : **et** entre deux filtres, **ou** à l'intérieur d'un filtre.
- **FR-009** Une entité masquée dans Home Assistant ne sort que si « Cachée » est cochée.
- **FR-010** Dès deux lettres qui ressemblent au nom d'une pièce, d'un étage, d'un domaine, d'une intégration ou d'une étiquette, la recherche propose « Filtrer par … » (trois au plus) ; le choisir pose le filtre et vide le texte.
- **FR-011** Une ligne montre l'icône, le nom, « Nouveau » s'il est arrivé depuis moins de 14 jours, l'appareil (et la pièce hors des pièces cochées), l'état, et un « + ».
- **FR-012** Les lignes sont groupées par pièce. Ce qui n'est pas sur la page vient d'abord ; ce qui y est déjà est coché, atténué et dit « déjà sur cette page » ; le toucher montre sa case.
- **FR-013** Une entité placée sur une autre page de l'écran le dit (« sur la page Salon 2 ») ; son bouton la montre au lieu de l'ajouter une deuxième fois (**Proposé**).
- **FR-014** Les filtres tiennent tant que l'écran reste ouvert, réglages et suggestions compris ; ils repartent des pièces de l'écran à la réouverture.
- **FR-015** Les scènes et les actions se posent en case par la recherche de « Ajouter un appareil », comme le reste. La même recherche sert au choix d'un bouton de la rangée, limitée à ce qui peut y aller ; les actions composées (tout éteindre, volets, musique) restent au-dessus. La règle de la rangée ne change pas : jamais d'action à sens risqué. Dans la rangée, « Aucune pièce » est cochée avec les pièces de l'écran (une scène ou un script n'en a souvent pas), et ce qui y est coché n'est pas gardé. Les fenêtres « Scène ou action » et « Appareils d'autres pièces » disparaissent, avec leurs boutons.
- **FR-016** Les mots sont ceux de Home Assistant : pièce, étage, domaine, classe d'appareil, appareil, intégration, étiquette, état.
- **FR-017** La recherche s'utilise au téléphone, au clavier et par un lecteur d'écran (constitution, spécification 003 FR-056).

#### Le réglage d'une case

- **FR-020** Le bouton « Déplacer vers… » disparaît du réglage d'une case, dans la colonne et dans la feuille du téléphone. Le glissé, l'appui long et la touche M restent.

#### Le tableau de bord

- **FR-030** Les réglages d'un écran ont un groupe « Tableau de bord Home Assistant », et le menu « … » de l'écran une entrée « En faire un tableau de bord ».
- **FR-031** La fenêtre demande : **Titre** (le nom de l'écran), **Icône**, **Ajouter à la barre latérale** (coché), **Administrateur uniquement** (décoché), puis « Créer le tableau de bord ». Elle dit que le tableau se gère ensuite dans Home Assistant.
- **FR-032** Une fois créé : « Ouvrir », « Le gérer dans Home Assistant », et une pastille « Tableau de bord » sur la carte de l'écran dans la liste. Ce que Zellige affiche suit ce qui existe dans Home Assistant.
- **FR-033** « Ajouter un tableau de bord » de Home Assistant propose « Zellige » sous « Tableaux de bord communautaires » et demande l'écran avant le titre ; « Maison » est un choix.
- **FR-034** Le tableau montre l'écran comme au mur, dans une vue qui occupe toute la page sous la barre du haut de Home Assistant : mêmes cases, mêmes gestes, mêmes sens sûr et sens risqué.
- **FR-035** Dans un tableau, l'écran ne se met pas en veille, ne recharge pas la page, n'est pas compté comme un panneau et ne retient rien.
- **FR-036** Tout compte qui a accès au tableau peut s'en servir ; seul un administrateur en crée depuis Zellige.
- **FR-037** À la suppression d'un écran, on propose de supprimer aussi les tableaux qui ne montrent que lui, case décochée (**Proposé**) ; les autres sont nommés et gardés.
- **FR-038** Si Home Assistant ne permet pas la création depuis Zellige, une phrase explique le chemin par « Ajouter un tableau de bord », et rien d'autre ne casse.
- **FR-039** Le README dit qu'un tableau reste en erreur après la désinstallation de Zellige, et que « Administrateur uniquement » masque sans protéger.

#### La navigation

- **FR-040** De la liste à un écran, l'aperçu grandit depuis sa carte jusqu'à l'éditeur, et y retourne.
- **FR-041** Une vue qui s'ouvre pousse la précédente, qui recule d'environ 30 % et s'assombrit ; l'inverse au retour.
- **FR-042** Toute vue atteinte a un retour qui porte le nom d'où l'on vient (« ‹ Écrans », « ‹ Salon ») et y ramène.
- **FR-043** Les menus se déplient depuis leur bouton ; les fenêtres arrivent avec un ressort ; « Nouvel écran » monte depuis le bas pendant que la page recule ; les feuilles du téléphone montent ; le réglage d'une case glisse dans la colonne. Les fermetures sont animées aussi.
- **FR-044** Mêmes courbe et durée que la navigation du mur (une demi-seconde). Rien n'est flou.
- **FR-045** Rien ne bouge quand l'appareil demande moins de mouvement, ni sur un navigateur qui ne sait pas le faire : tout reste utilisable.
- **FR-046** Le mur garde ses transitions.

### Key Entities

- **Filtres** : ce qui est coché dans la recherche d'un écran ouvert. Jamais enregistré.
- **Étage**, **étiquette**, **intégration** : ceux de Home Assistant, lus, jamais modifiés.
- **Tableau de bord** : un tableau de Home Assistant qui montre un écran. Il appartient à Home Assistant ; Zellige ne garde rien à son sujet.
- **Vue précédente** : d'où l'on vient dans l'éditeur, le temps de la visite.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** : dans une maison de 200 entités, on ajoute à un écran du Salon un appareil d'une autre pièce en tapant cinq lettres au plus et un appui.
- **SC-002** : la liste répond à chaque lettre sans attente visible, avec 300 entités.
- **SC-003** : aucune action à sens risqué ne peut entrer dans une rangée par la nouvelle recherche.
- **SC-004** : un tableau de bord se crée depuis Zellige en moins de 30 secondes et s'utilise avec un compte sans droits d'administrateur.
- **SC-005** : ouvrir un tableau Zellige n'ajoute aucun panneau à la liste.
- **SC-006** : toute vue autre que la liste et la création a un retour nommé.
- **SC-007** : avec « moins de mouvement », aucun élément de l'éditeur ne bouge.
- **SC-008** : le mur reste sous 100 ko de scripts, l'éditeur sous 160 ko.

## Assumptions

- Home Assistant donne les étages, les pièces, les étiquettes et les intégrations tels que la personne les a réglés.
- Aucun panneau physique n'est disponible : les essais se font dans un navigateur.
- Le navigateur qui ouvre un tableau de bord est assez récent pour l'interface de Home Assistant.

## Propositions à confirmer

| Sujet | Proposition |
| --- | --- |
| Capteurs et détecteurs | Pas listés : ils n'ont pas de case. Les maquettes en montraient ; en placer serait une autre demande. |
| « Sur une autre page » | Une autre page du **même écran**. Une entité d'un autre écran compte comme « Pas encore placées » pour celui-ci. |
| Entité déjà sur une autre page | Son bouton la montre, au lieu du « + » des maquettes : un appareil n'est qu'une fois par écran. |
| Étiquettes | Celles de l'entité et celles de son appareil. |
| Nombre sur « Filtres » | Le nombre de filtres utilisés (deux pièces cochées comptent pour un), comme sur les maquettes. |
| Ordre des groupes | Les pièces de l'écran d'abord, dans leur ordre, puis les autres comme Home Assistant les range, « Aucune pièce » à la fin. |
| Icône proposée pour un tableau | La mosaïque de Zellige (`mdi:view-grid`), modifiable. |
| Titre proposé par « Ajouter un tableau de bord » | « Zellige » : Home Assistant demande le titre proposé avant de connaître l'écran choisi. |
| Suppression d'un écran | Case « Supprimer aussi son tableau de bord » décochée ; jamais un tableau où autre chose a été ajouté. |
| « Maison » | Sa page dans l'éditeur a le même groupe « Tableau de bord Home Assistant ». |
| Luminosité de l'écran | L'assombrissement réglé pour un panneau ne s'applique pas dans un tableau. |
| Alertes | La fumée, le gaz et les fuites s'affichent aussi dans un tableau, comme au mur. |
| Carte dans le choix des cartes | Pas proposée : on crée un tableau entier, pas une carte à poser ailleurs. |

## Hors périmètre

- Le geste de retour et le bouton retour du téléphone ou du navigateur : l'éditeur n'a ni adresses ni historique de navigateur (**Proposé**).
- De nouvelles animations sur le mur.
- Enregistrer des filtres, ou filtrer la liste des écrans.
