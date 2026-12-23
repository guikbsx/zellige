# Feature Specification: Actions, pièces, « Maison », formes et panneaux

**Feature Branch**: `006-home-screens` (un lot de fondations, puis le mur et l'éditeur)

**Created**: 2026-12-22

**Status**: fondations codées ; restent le mur, l'éditeur et la vérification ([tasks.md](./tasks.md))

**Input**: demandes après l'essai en vrai de la 0.3.0, validées sur maquettes le 2026-12-22 (« lance »). Les maquettes sont hors dépôt.

Version visée : 0.4.0. Des écrans enregistrés par la 0.3.0 existent : ils doivent s'ouvrir sans rien perdre.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Mettre à jour sans rien perdre (Priority: P1)

La personne passe de la 0.3.0 à la 0.4.0. Ses écrans, ses cases, ses noms, ses couleurs et ses panneaux sont toujours là. Sa page « Maison » retouchée est devenue un écran à elle, et ses cases « Tout éteindre » sont devenues la première capsule de la rangée.

**Why this priority**: des écrans existent chez elle. Les perdre ruinerait tout le reste.

**Independent Test**: ouvrir avec la 0.4.0 un fichier écrit par la 0.3.0, avec une page « Maison » retouchée et une case « Tout éteindre », et comparer.

**Acceptance Scenarios**:

1. **Given** des écrans enregistrés par la 0.3.0, **When** la 0.4.0 démarre, **Then** chaque écran a les mêmes cases aux mêmes places, sa pièce, son format, sa couleur et ses réglages.
2. **Given** une page « Maison » retouchée, commune ou propre à un écran, **When** la 0.4.0 démarre, **Then** elle est devenue un écran à part, avec ses cases.
3. **Given** un écran qui avait une case « Tout éteindre » renommée, **When** la 0.4.0 démarre, **Then** la capsule de la rangée porte ce nom, et la place de la case est libre.
4. **Given** la mise à jour faite, **When** la personne redémarre Home Assistant une deuxième fois, **Then** rien ne change plus.

---

### User Story 2 - Agir sur la pièce depuis la rangée d'actions (Priority: P1)

En haut de chaque écran, des capsules : « Tout éteindre », une scène, un script. Un appui agit. Dans l'éditeur, on touche la rangée pour choisir ce qu'elle porte.

**Why this priority**: c'est la demande la plus directe après l'essai, et la « Maison » s'appuie dessus.

**Independent Test**: sur un écran d'une pièce éclairée, « Tout éteindre » éteint ses lumières et devient « Tout allumer » ; une scène ajoutée dans l'éditeur se lance depuis le mur.

**Acceptance Scenarios**:

1. **Given** un écran dont la pièce a des lumières et dont la rangée n'a jamais été réglée, **When** on le regarde, **Then** il porte « Tout éteindre ».
2. **Given** « Tout éteindre » et toutes les lumières éteintes, **When** on regarde la rangée, **Then** elle dit « Tout allumer ».
3. **Given** un écran sans pièce, **When** on appuie sur « Tout éteindre », **Then** toutes les lumières de la maison s'éteignent.
4. **Given** l'éditeur, **When** on cherche à ajouter une serrure, un garage, un portail, une vanne, une alarme ou une sirène à la rangée, **Then** ils ne sont pas proposés et un enregistrement qui en porte un est refusé.
5. **Given** une rangée vidée par la personne, **When** on regarde l'écran, **Then** aucune place n'est prise.

---

### User Story 3 - Voir toute la maison d'un coup d'œil (Priority: P1)

L'application fabrique un écran « Maison » : par pièce, ce qui sert. Sur le panneau carré, un résumé par pièce qu'on feuillette ; sur une tablette, un ordinateur ou un téléphone, des sections qu'on fait défiler.

**Why this priority**: elle remplace la page « Maison » faite à la main, qui disparaît.

**Independent Test**: sur une maison de trois pièces, l'écran « Maison » montre les trois sans que personne n'ait rien composé.

**Acceptance Scenarios**:

1. **Given** des pièces avec des appareils, **When** on ouvre « Maison », **Then** chaque pièce y est, avec ses lumières, son chauffage, ses volets, sa musique, ses ouvertures et ce qui sert le plus.
2. **Given** le panneau carré, **When** on ouvre « Maison », **Then** chaque pièce est une carte : nom, température, un bouton pour ses lumières, deux lignes au plus, ce qui ne va pas d'abord.
3. **Given** une tablette, **When** on fait défiler « Maison », **Then** aucune valeur ne change sous le doigt : il n'y a ni grande jauge ni forme haute.
4. **Given** une pièce masquée, **When** on ouvre « Maison », **Then** elle n'y est pas.
5. **Given** « Maison » dans l'éditeur, **When** on la duplique, **Then** un écran ordinaire est créé, qu'on peut retoucher.

---

### User Story 4 - Aller d'une pièce à « Maison » et revenir (Priority: P2)

Un bouton « maison » dans l'en-tête de chaque écran de pièce ouvre « Maison ». Toucher une pièce l'ouvre avec une flèche de retour. L'écran glisse comme sur iOS.

**Why this priority**: sans elle, « Maison » ne s'atteint pas ; le glissement est la demande de confort.

**Independent Test**: depuis le Salon, ouvrir « Maison », la Cuisine, revenir deux fois ; sans toucher, l'écran revient tout seul au Salon.

**Acceptance Scenarios**:

1. **Given** l'écran du Salon, **When** on touche le bouton « maison », **Then** « Maison » entre par la droite, l'ancienne vue recule et s'assombrit.
2. **Given** « Maison », **When** on touche une pièce qui n'a pas d'écran, **Then** elle s'ouvre, composée avec ses appareils recommandés.
3. **Given** une pièce ouverte depuis « Maison », **When** on ne touche plus rien pendant le délai de veille, **Then** on revient à son écran.
4. **Given** un appareil qui demande moins de mouvement, **When** on change de vue, **Then** rien ne bouge.

---

### User Story 5 - Un écran pour aucune, une ou plusieurs pièces (Priority: P2)

À la création, « Quelles pièces ? » est à choix multiple. « Salon et salle à manger » fait une page par pièce ; sans pièce, c'est un écran libre.

**Why this priority**: plusieurs demandes en dépendent (pièces ouvertes, écran d'entrée).

**Independent Test**: créer un écran depuis deux pièces, puis un sans pièce.

**Acceptance Scenarios**:

1. **Given** deux pièces cochées, **When** on demande la proposition, **Then** chaque pièce a au moins une page, les noms gardent ce qui les distingue, et le nom proposé se modifie.
2. **Given** un écran de plusieurs pièces, **When** un appareil arrive dans l'une d'elles, **Then** il est suggéré.
3. **Given** aucune pièce cochée, **When** on crée l'écran, **Then** il est libre, pour toute la maison, et n'a pas de suggestion.
4. **Given** une pièce qui a déjà un écran, **When** on ouvre la liste, **Then** elle reste proposée.

---

### User Story 6 - Des formes et des boutons adaptés (Priority: P2)

Une forme haute, jauge fine ; une forme large avec des boutons ; l'éditeur ne propose que ce qui sert à l'appareil.

**Why this priority**: le confort de tous les jours.

**Independent Test**: placer un plafonnier en haut, un volet en large, et les utiliser au mur.

**Acceptance Scenarios**:

1. **Given** une lumière à variateur, **When** on choisit sa forme, **Then** petit, large, haut et grand sont proposés.
2. **Given** une lumière sans variateur, **When** on choisit sa forme, **Then** les formes à jauge ne le sont pas.
3. **Given** un volet en large, **When** on appuie sur « descendre », **Then** il descend, sans curseur.
4. **Given** une case haute, **When** on glisse dessus, **Then** la poignée, à droite, suit le doigt.

---

### User Story 7 - Changer la taille d'une case avec des poignées (Priority: P2)

Dans l'éditeur, la case choisie montre quatre poignées ; on tire un côté.

**Why this priority**: plus direct que le choix par boutons, qui reste.

**Independent Test**: agrandir une case à droite, puis la réduire par le haut ; essayer d'empiéter sur une autre.

**Acceptance Scenarios**:

1. **Given** une case choisie, **When** on tire un côté, **Then** elle s'accroche à une forme permise.
2. **Given** une place prise, **When** on tire vers elle, **Then** rien ne bouge et la case qui gêne s'entoure.
3. **Given** une poignée, **When** on la touche d'un appui simple, **Then** la dimension bascule.

---

### User Story 8 - Supprimer ou dissocier un panneau (Priority: P2)

Un panneau se supprime même branché ; on peut aussi le renvoyer à la liste des écrans.

**Why this priority**: aujourd'hui, un panneau branché ne se retire pas.

**Independent Test**: supprimer un panneau branché, regarder le mur, le rebrancher ; dissocier un autre.

**Acceptance Scenarios**:

1. **Given** un panneau en ligne, **When** l'administrateur confirme « Supprimer », **Then** le mur dit « Panneau supprimé », avec « Le rebrancher », et le panneau ne revient pas tout seul dans la liste.
2. **Given** « Panneau supprimé », **When** on touche « Le rebrancher », **Then** le panneau revient à la liste des écrans et dans la liste des panneaux.
3. **Given** un panneau sur le Salon, **When** on le dissocie, **Then** il revient à la liste des écrans et reste connu.

### Edge Cases

- Un panneau éteint au moment de la suppression ou de la dissociation l'apprend à son retour.
- Un écran qui ne tient pas dans cinq pages avec ses pièces : les appareils de trop sont annoncés, comme aujourd'hui.
- Plus de cinq pièces : les premières ont chacune leur page, les suivantes partagent les places libres.
- Une pièce supprimée de Home Assistant : l'écran reste, sa pièce absente ne gêne pas.
- Une pièce sans aucun appareil : elle n'est pas dans « Maison ».
- Une rangée d'actions plus longue que la largeur d'un écran carré : les trois premières sont montrées, le reste reste enregistré.
- Une action dont l'entité a disparu : sa capsule n'est pas montrée.
- Retour à la 0.3.0 : voir [plan.md](./plan.md#revenir-à-030).

## Requirements *(mandatory)*

### Functional Requirements

#### La rangée d'actions

- **FR-001** Entre le titre et les cases, chaque écran peut porter une rangée d'actions en **capsules** : icône et nom côte à côte. Au plus trois sur un écran carré, davantage quand la largeur le permet. Les cases gardent leur taille.
- **FR-002** Par défaut, un écran qui a des lumières porte « Tout éteindre », qui devient « Tout allumer » quand tout est éteint. Elle vaut pour les lumières des pièces de l'écran, ou de toute la maison s'il n'en a aucune. La petite case « Tout éteindre » existante devient cette capsule.
- **FR-003** On peut y mettre : cette action sur les lumières, une scène, un script, une automatisation (la lancer), un bouton, ouvrir ou fermer les volets des pièces de l'écran, mettre la musique en pause. L'éditeur propose ce qui va avec les pièces de l'écran.
- **FR-004** Jamais d'action à sens risqué dans la rangée : ni serrure, ni garage, portail ou vanne à ouvrir, ni alarme à désarmer, ni sirène.
- **FR-005** Une rangée vide ne prend aucune place.

#### Les pièces d'un écran

- **FR-010** Un écran se crée depuis **aucune, une ou plusieurs pièces**. Sans pièce, c'est un écran libre pour toute la maison.
- **FR-011** Avec plusieurs pièces, la proposition fait au moins une page par pièce, et les noms d'appareils gardent ce qui les distingue. L'en-tête montre le nom de l'écran ; température, humidité et CO₂ ne viennent que de capteurs choisis.
- **FR-012** La liste « Quelles pièces ? » est à choix multiple ; une pièce qui a déjà un écran reste proposée. Le nom de l'écran est proposé d'après les pièces et se modifie.
- **FR-013** Les suggestions suivent toutes les pièces de l'écran ; un écran sans pièce n'en a pas.

#### L'écran « Maison »

- **FR-020** La page « Maison » disparaît des écrans. À sa place, l'application génère **un écran « Maison »**, géré toute seule : on ne le retouche pas. On peut y masquer une pièce, ou le dupliquer pour en faire un écran à soi.
- **FR-021** Il montre, par pièce, ses appareils recommandés : ce qui sert le plus d'après l'usage, les lumières, le chauffage, les volets, la musique, les ouvertures. En-tête : qui est à la maison, la météo, l'heure. Rangée d'actions de la maison.
- **FR-022** Sur un petit écran fixe (le panneau carré), un **résumé par pièce** : nom, température, les lumières en un seul bouton, puis deux lignes au plus, ce qui ne va pas d'abord. Chaque carte porte un chevron et ouvre la pièce ; les cartes se feuillettent sur le côté.
- **FR-023** Sur un écran qui défile (tablette, ordinateur, téléphone), une **section par pièce** avec ses appareils, qu'on fait défiler de haut en bas. Le titre de la section ouvre la pièce. Cette vue n'a pas de grande jauge ni de forme haute : un appui agit, un appui long ouvre le contrôle en plein écran, pour que le doigt fasse défiler sans rien régler.
- **FR-024** Toucher une pièce ouvre son écran, avec une flèche de retour. S'il n'y a pas d'écran pour elle, l'application le compose avec les appareils recommandés.
- **FR-025** L'ouverture et le retour glissent comme sur iOS : la nouvelle vue entre par la droite pendant que l'ancienne recule et s'assombrit ; l'inverse au retour. Seuls la position et l'opacité bougent ; rien ne bouge quand l'appareil demande moins de mouvement.
- **FR-026** Chaque écran de pièce porte dans son en-tête un bouton « maison » qui ouvre « Maison » ; on revient à son écran par le retour, ou tout seul après un moment sans toucher.
- **FR-027** Une page « Maison » que la personne avait retouchée est gardée comme un écran à part : rien n'est perdu.

#### Les formes

- **FR-030** Quatre formes : petit 1×1, large 2×1, **haut 1×2**, grand 2×2.
- **FR-031** La forme haute est une jauge fine, à la manière du centre de contrôle de l'iPhone : le rond et le nom en haut, la jauge dessous, ses hachures, sa poignée **sur le côté droit** comme sur le grand carreau.
- **FR-032** La forme large porte des boutons quand l'appareil s'y prête : volet (monter, arrêter, descendre), thermostat (moins, plus), musique (précédent, pause, suivant), lumière (moins, plus). Aucun curseur horizontal.
- **FR-033** Seules les formes utiles à un appareil sont proposées.

#### L'éditeur

- **FR-040** Une case choisie dans l'aperçu montre **quatre poignées**. Tirer un côté agrandit ou réduit la case de ce côté et l'accroche à une forme permise. Si la place est prise, rien ne bouge et la case qui gêne s'entoure. Rien ne se réarrange tout seul. Un appui simple sur une poignée bascule la dimension. Zone tactile d'au moins 44 px ; le choix de la forme par boutons reste, pour le clavier et les petits écrans.
- **FR-041** La rangée d'actions se règle en la touchant dans l'aperçu : actions choisies (ordre, retirer) et actions proposées. Un bouton sous l'aperçu mène au même réglage (clavier, petit écran, écran adaptatif).
- **FR-042** « Nouvel écran » : « Quelles pièces ? » à choix multiple, nom, format.

#### Les panneaux

- **FR-050** Un panneau se **supprime même branché**, après confirmation. Il affiche alors « Panneau supprimé », avec « Le rebrancher » ; il ne revient pas tout seul dans la liste. « Oublier » disparaît au profit de « Supprimer ».
- **FR-051** À côté de « Brancher un panneau », un bouton **« Dissocier le panneau »** : le panneau reste connu et revient à la liste des écrans.

#### La reprise

- **FR-060** Les écrans enregistrés par la 0.3.0 s'ouvrent en 0.4.0 sans rien perdre : cases, places, noms, icônes, formats, couleurs, réglages et panneaux.

### Key Entities

- **Écran** : un nom, des pièces (aucune à plusieurs), un format, une couleur, une rangée d'actions, des pages de cases.
- **Action** : une capsule de la rangée : lumières, volets (ouvrir ou fermer), musique (pause), ou une scène, un script, une automatisation, un bouton.
- **Écran « Maison »** : généré, jamais retouché ; la personne y masque des pièces et y ajoute des actions.
- **Appareil recommandé** : un appareil d'une pièce que « Maison » montre, avec sa taille.
- **Panneau** : un appareil au mur : relié à un écran, dissocié, ou supprimé.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** : après la mise à jour d'un fichier 0.3.0, aucune case, page « Maison » retouchée ou case « Tout éteindre » n'a disparu (comparaison champ à champ).
- **SC-002** : « Maison » montre toutes les pièces qui ont un appareil, sans aucun réglage.
- **SC-003** : aucune action à sens risqué ne peut entrer dans une rangée, ni par l'éditeur ni par une écriture directe.
- **SC-004** : un panneau supprimé ou dissocié en ligne le montre en moins de cinq secondes.
- **SC-005** : le mur reste sous 100 ko de scripts, l'éditeur sous 160 ko.
- **SC-006** : sur « Maison » défilante, faire défiler ne change aucune valeur d'appareil.

## Assumptions

- Home Assistant donne les pièces dans l'ordre que la personne leur a donné, et un capteur de température par pièce quand elle en a choisi un.
- L'usage des 30 derniers jours se lit quand l'enregistreur de Home Assistant est là ; sans lui, « Maison » montre les appareils de base.
- Aucun panneau physique n'est disponible : les essais se font dans un navigateur.

### Choix par défaut

Posés en écrivant, à changer si la personne préfère.

| Sujet | Choix |
| --- | --- |
| Téléphone | Les sections, comme la tablette. |
| Panneau carré | Le résumé par pièce. Portrait, paysage et adaptatif : les sections. |
| Retour automatique à son écran | Au même délai que la veille ; après 1 minute si l'écran ne se met jamais en veille. |
| Actions de « Maison » | « Tout éteindre », puis les scènes et scripts de la maison que la personne ajoute. |
| Rangée | Huit actions enregistrées au plus, trois montrées sur un écran carré ; jamais deux fois la même. |
| « Tout éteindre » par défaut | Tant que la rangée n'a pas été réglée ; une rangée vidée reste vide. |
| Volets d'une action | Volet, store, rideau, auvent, toile, ou sans type déclaré. Jamais garage, portail, porte, fenêtre, trappe d'air ni vanne. |
| Bouton qui redémarre ou installe | Jamais dans la rangée (il demande une confirmation). |
| Ancienne case « Tout éteindre » | Retirée de la grille, sa place reste libre ; son nom et son icône passent à la capsule. |
| Actions proposées par l'éditeur | Celles des pièces de l'écran et celles sans pièce d'abord, celles des autres pièces repliées ; huit à la fois, avec une recherche au-delà. Les entités masquées ou de réglage ne sont pas proposées. |
| Poignées sur un écran adaptatif | Aucune : les cases y sont ordonnées, pas placées ; la forme se choisit par les boutons. |
| Forme qu'une case a et qui ne sert plus à l'appareil | Elle reste dans le choix, cochée, jusqu'à ce qu'une autre soit prise. |
| « Maison » dans l'éditeur | Sans aperçu : ses pièces (montrées ou masquées), sa rangée, la météo de son en-tête, ses panneaux, « Voir sur le panneau » et « Dupliquer en un écran » (nom « Ma maison », format au choix ; au-delà de 20 pièces, un écran libre). |
| Pièce cochée d'avance dans « Nouvel écran » | La première qui n'a pas d'écran ; aucune si toutes en ont un. |
| Page « Maison » retouchée | Elle porte une case autre que « Tout éteindre », ou un « Tout éteindre » renommé. Elle devient « Ma maison » (une par format retouché), ou « Ma maison (Salon) » pour une page propre à un écran. |
| « Maison » sur un panneau | Un panneau peut l'avoir comme écran. Couleur de l'installation, mode auto, veille après 1 minute. |
| « Maison » comme écran d'un panneau : quelle vue | Le résumé si la fenêtre est petite et à peu près carrée (comme le panneau de 480 px), les sections sinon. |
| Double de « Maison » | Les pièces montrées avec leurs appareils recommandés, et la rangée de « Maison » ; ensuite un écran ordinaire. |
| Ordre des pièces de « Maison » | Celui de Home Assistant. |
| Appareils recommandés | Lumières, chauffage, volets, musique, serrures ; plus, au plus quatre autres appareils utilisés depuis 30 jours ; si une pièce n'a rien de tout cela, ses quatre premiers appareils. Rangés par sorte puis par nom : rien ne bouge parce que l'usage change. |
| Appareil qui pilote plusieurs lumières | Toutes sont montrées, comme « Tout éteindre » les atteint ; pas les entités de diagnostic ou de réglage (un voyant), ni les masquées. Pour les autres sortes, l'entité principale de l'appareil. |
| Pièce masquée | Cachée de « Maison » seulement ; elle s'ouvre toujours ailleurs. |
| « Son écran » d'une pièce | L'écran de cette seule pièce, sinon le premier qui la contient. |
| Plusieurs pièces | Cinq pages au plus, les pièces dans l'ordre choisi ; au-delà de cinq pièces, les dernières partagent les places libres. |
| Nom proposé pour plusieurs pièces | Celui que l'éditeur compose (« Salon et salle à manger »). |
| Écran sans pièce | Aucune suggestion, même « ne répond plus » (FR-013). |
| Panneau rebranché | Il garde son numéro et son nom, sans écran. |
| Forme haute | Pour les appareils à jauge, les mêmes que le grand carreau ; proposée seulement si l'appareil a vraiment une jauge. |
| Forme haute d'une ouverture fermée (garage, portail, vanne) | Pousser la jauge n'ouvre pas : l'exception reste celle du grand carreau, l'ouverture se confirme en plein écran. |

### Choix ajoutés en codant le mur

| Sujet | Choix |
| --- | --- |
| « Tout éteindre » renommée | Elle garde son nom et n'allume jamais rien : quand tout est éteint, un appui ne fait rien. Son nom dirait le contraire. |
| Capsule sans rien à faire | Volets ou musique sans rien à faire : la capsule reste, l'appui ne fait rien. Une entité disparue : pas de capsule. |
| Capsules hors carré | Autant que la largeur en tient, trois au moins ; sur une fenêtre étroite, elles se la partagent, en plus petit. Au téléphone (grille de deux colonnes), la rangée prend la largeur de la page entre ses marges, plus large que la grille. |
| Boutons d'un garage ou d'un portail fermé | « Monter » ouvre le plein écran où l'on confirme ; arrêter et descendre partent. |
| Lignes d'une carte | Ouverture ouverte, serrure non verrouillée, garage ou portail ouvert, appareil injoignable ; puis musique, eau qui coule, volet, porte verrouillée, chauffage. |
| Qui est à la maison | Écrit sur les sections quand la largeur le permet (640 px) ; pas sur le résumé du panneau carré ni au téléphone, comme sur les maquettes. |
| Écran carré dans une fenêtre haute ou large | « Maison » y est en sections. |
| Revenir en arrière | La flèche ramène à la page quittée. Le retour automatique ramène à la première page de l'écran du panneau. |
| Panneau endormi, supprimé ou dissocié | Il se réveille pour le dire. |
| « Maison » dans la liste d'un panneau | Proposée dès qu'elle a une pièce à montrer. |

### Choix ajoutés au raccord du mur et de l'éditeur

| Sujet | Choix |
| --- | --- |
| Aperçus de l'éditeur | Ils dessinent la rangée et le bouton « maison » comme le mur ; le bouton n'y mène nulle part. |
| Actions dans l'éditeur | Mêmes icônes qu'au mur ; une scène ou un script y porte le même nom qu'au mur. Les actions que Zellige compose gardent un nom qui dit ce qu'elles font (« Tout éteindre / allumer »). |
| Forme large sans boutons | L'éditeur dit « Avec son état » quand le mur n'y dessine aucun bouton (ventilateur, vanne, chauffe-eau, humidificateur, lumière sans variateur). |
| Panneaux connus | Une flèche montre que la ligne s'ouvre sur le nom, « Dissocier » et « Supprimer ». |

### Choix ajoutés à la convergence

| Sujet | Choix |
| --- | --- |
| Formes d'un appareil éteint | Les formes viennent de ce que l'appareil sait faire, pas de son état. Éteint, il peut ne dire ni volume ni consigne : la jauge reste en bas, avec sa poignée, et ne demande rien à l'appareil. Sans consigne connue, elle écrit « —° » (« — % » pour un humidificateur). |
| Panneaux de « Maison » dans l'éditeur | Les mêmes lignes que dans les réglages d'un écran : « Supprimer », et « Dissocier le panneau » à côté de « Brancher un panneau » quand un seul panneau la montre. |
| Places d'un double de « Maison » ou d'une pièce composée | Une pièce plus longue que ses pages, ou au-delà de la cinquième, prend les places libres de toutes les pages. Seul ce qui n'a aucune place est annoncé. La proposition d'un nouvel écran, faite par le serveur, ne change pas. |

## Ce qui ne change pas

Les gestes, le sens sûr et le sens risqué, les formats, Citron et les hachures, le plancher des navigateurs (Chrome 67 pour le mur), le budget de poids.

## Ce qui change dans les règles

La constitution dit qu'une page ne défile jamais de haut en bas : la vue en sections de « Maison » fait exception, faute de jauge à glisser (FR-023). Ses tailles de carreaux gagnent le 1×2, et le 2×1 peut porter des boutons. À amender dans sa propre pull request.
