# Feature Specification: Des écrans pour chaque appareil (0.6.0)

**Feature Branch**: `008-simple-screens-everywhere`

**Created**: 2026-12-24

**Status**: Draft

**Input**: tout ce que montrent les maquettes approuvées, en une seule version : en-tête de pièce, cases et pleins écrans par appareil, listes, pages de réglages et d'infos, barre de capsules, trois vues d'énergie, unification, plus aucun point séparateur.

Les maquettes ne sont pas dans ce dépôt : cette spécification dit à elle seule ce qui est attendu. Une version, construite et essayable par lots : chaque histoire ci-dessous se teste seule.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Le même dessin partout (Priority: P1)

Au mur, chaque page de pièce a le même en-tête, chaque case et chaque plein écran suivent les mêmes règles : on reconnaît où toucher sans réapprendre d'un appareil à l'autre.

**Why this priority**: tous les autres lots s'appuient sur ces règles.

**Independent Test**: sur la maison d'essai, ouvrir des pièces et des appareils déjà pris en charge et vérifier en-tête, titres, boutons, jauges et textes.

**Acceptance Scenarios**:

1. **Given** une pièce avec température, humidité et puissance choisies, **When** on ouvre sa page, **Then** le nom, les trois valeurs et l'heure tiennent dans l'en-tête, l'heure à part.
2. **Given** n'importe quel plein écran, **When** il est ouvert, **Then** le titre est le nom de l'appareil, le sous-titre son état, la fermeture est en haut à gauche et le marche/arrêt, quand il existe, en haut à droite.
3. **Given** un chauffage ou une climatisation en plein écran, **When** on regarde le haut, **Then** il n'y a pas de rond marche/arrêt : « Éteint » est dans la barre des modes.
4. **Given** n'importe quel texte du mur ou de l'éditeur, **When** on le lit, **Then** aucun point séparateur « · » n'y figure.

---

### User Story 2 - Des cases et des pleins écrans à la mesure de chaque appareil (Priority: P1)

Lumières, volets, accès, vannes, serrures, alarmes, sirènes, chauffage, climatisation, chauffe-eau, ventilateurs, humidité, météo, capteurs, prises, scènes, scripts, automatisations, boutons, minuteurs, nombres, listes de choix, heures, enceintes, télévisions, caméras, aspirateurs, tondeuses, listes de tâches et agendas reçoivent les cases et les pleins écrans des maquettes, et seulement les commandes que l'appareil déclare.

**Why this priority**: c'est l'essentiel de la version.

**Independent Test**: pour chaque famille, placer les variantes de la maison d'essai et vérifier que chaque commande visible agit et qu'aucune commande impossible n'apparaît.

**Acceptance Scenarios**:

1. **Given** deux volets, l'un avec position et lames, l'autre sans position, **When** on ouvre leurs pleins écrans, **Then** le premier montre jauge et lames, le second seulement ouvrir et fermer (et arrêter s'il le sait).
2. **Given** une grande case de chauffage ou de climatisation, **When** on l'affiche, **Then** un cadran avec moins et plus, à au moins 12 px de chaque bord de la case, sans rond marche/arrêt.
3. **Given** un ventilateur en marche, **When** on le regarde, **Then** son icône tourne, sauf si l'appareil demande moins de mouvement.
4. **Given** un sens risqué (déverrouiller, ouvrir un garage ou une vanne, déclencher une sirène, redémarrer, installer), **When** on touche, **Then** rien ne part avant que la jauge soit poussée jusqu'en haut ; elle porte « Pousser pour » et le verbe.
5. **Given** une jauge à zéro ou éteinte, **When** on la regarde, **Then** sa poignée reste visible.

---

### User Story 3 - Les réglages fins : listes et pages (Priority: P2)

Un appareil riche offre des listes défilables (effets, sources, modes, sons, pièces à nettoyer), une page de segments pour un ruban ou une guirlande, et des pages « Réglages » et « Infos » qu'on balaie.

**Why this priority**: utile, mais l'appareil se commande déjà sans.

**Independent Test**: avec une lumière à effets, une enceinte à sources et un aspirateur, parcourir les listes et les pages.

**Acceptance Scenarios**:

1. **Given** plus de choix que la place, **When** on glisse la liste, **Then** elle défile et le choix en cours reste repérable.
2. **Given** un appareil dont des réglages ou des mesures sont rattachés, **When** on balaie, **Then** les pages « Réglages » puis « Infos » gardent le même titre et des points indiquent la page.
3. **Given** un appareil sans rien de tel, **When** on ouvre son plein écran, **Then** il n'y a ni autre page ni points.

---

### User Story 4 - La barre de capsules (Priority: P2)

Sous l'en-tête, une barre qui défile sur le côté : les personnes, puis « Tout éteindre » ou « Tout allumer », puis les scènes et scripts. Un évènement du moment (minuteur, on sonne, fuite, fumée, fenêtre ouverte) se place devant. L'ordre et les évènements se règlent dans l'éditeur.

**Why this priority**: c'est ce qu'on touche le plus souvent sur un écran.

**Independent Test**: lancer un minuteur, faire sonner, simuler une fuite, puis réordonner la barre dans l'éditeur.

**Acceptance Scenarios**:

1. **Given** une barre plus large que l'écran, **When** on la glisse, **Then** elle défile sans changer de page.
2. **Given** un minuteur lancé, **When** il tourne, **Then** une capsule avec le temps restant passe devant ; la toucher permet pause et arrêt ; elle disparaît à la fin.
3. **Given** plus d'évènements que la place, **When** ils arrivent, **Then** les plus urgents restent visibles et une capsule « +N » ouvre la liste.
4. **Given** les capsules de personnes, **When** on les touche, **Then** une feuille dit où est chacun et depuis quand.
5. **Given** l'éditeur, **When** on monte une famille ou coupe un évènement, **Then** le mur suit ; les urgences ne se coupent pas.

---

### User Story 5 - Choisir les infos de l'en-tête (Priority: P2)

Dans l'éditeur, on choisit jusqu'à trois infos par pièce (température, humidité, consommation, CO₂, luminosité). Une valeur anormale s'ajoute en orange même si elle n'est pas choisie.

**Independent Test**: choisir trois infos, dépasser le seuil de CO₂, retirer tous les capteurs.

**Acceptance Scenarios**:

1. **Given** trois infos choisies, **When** on veut en ajouter une, **Then** l'éditeur dit qu'il faut d'abord en retirer une.
2. **Given** une humidité au-dessus de 65 % ou un CO₂ au-dessus de 1000 ppm, **When** la page est affichée, **Then** la valeur paraît en orange.
3. **Given** une pièce sans capteur, **When** on l'affiche, **Then** seuls le nom et l'heure paraissent.

---

### User Story 6 - L'énergie, trois vues au choix (Priority: P3)

Des cases d'énergie et des pages : ce que la maison consomme et d'où ça vient, selon trois vues au choix dans les paramètres (A : la maison au centre ; B : le partage ; C : la phrase d'abord), puis la journée, le coût, le gaz et l'eau, la batterie, les appareils et le détail d'un appareil. Les sources viennent du tableau de bord Énergie de Home Assistant : rien à redéclarer.

**Why this priority**: indépendant du reste, et ne concerne que les maisons qui mesurent.

**Independent Test**: sur la maison d'essai, passer par les cas soleil seul, réseau seul, batterie, mélange, revente, recharge, capteur muet, dans les trois vues.

**Acceptance Scenarios**:

1. **Given** soleil, batterie et réseau déclarés, **When** la maison est alimentée par plusieurs à la fois, **Then** chaque vue montre la part de chacun et le sens (charge, décharge, achat, revente).
2. **Given** la vue A, **When** un flux remplit un arc de l'anneau, **Then** sa flèche pointe vers le milieu de cet arc.
3. **Given** une source non déclarée, **When** on ouvre la page, **Then** elle n'apparaît pas.
4. **Given** un capteur qui ne répond pas, **When** on ouvre la page, **Then** la valeur est marquée absente, sans calcul faux.
5. **Given** aucun tableau de bord Énergie réglé, **When** on cherche une case d'énergie dans l'éditeur, **Then** l'éditeur dit quoi régler dans Home Assistant.

---

### User Story 7 - Les appareils jusqu'ici exclus (Priority: P2)

Un capteur ou un détecteur se place comme n'importe quel appareil. Un compteur et une mise à jour aussi. On les ajoute à la main : la proposition automatique et les suggestions ne s'en remplissent pas.

**Why this priority**: change la recherche et les filtres de l'éditeur, sans dépendre des autres lots.

**Independent Test**: chercher une température, un détecteur de porte, un compteur et une mise à jour, les placer, puis générer un écran depuis une pièce pleine de capteurs.

**Acceptance Scenarios**:

1. **Given** la recherche de l'éditeur, **When** on filtre par sorte, **Then** « Capteurs », « Détecteurs », « Compteurs » et « Mises à jour » sont proposés avec les autres.
2. **Given** une pièce avec vingt capteurs, **When** on génère son écran, **Then** aucun capteur n'est placé d'office et aucune suggestion n'en propose.
3. **Given** un capteur placé, **When** on le touche, **Then** rien ne change dans la maison : sa valeur et son unité s'affichent en grand.
4. **Given** une mise à jour placée, **When** un administrateur pousse la jauge jusqu'en haut, **Then** l'installation part.
5. **Given** un compte sans droits d'administrateur, **When** il ouvre une mise à jour, **Then** l'écran dit que l'installation est réservée aux administrateurs et ne propose pas la jauge.

---

### Edge Cases

- Appareil injoignable : grisé à sa place, comme aujourd'hui ; commande sans réponse : « Sans réponse » après 5 s.
- Nom très long : coupé proprement, sans pousser l'heure ni les boutons.
- Liste vide (effets, sources, agenda, tâches, prévisions) : la place dit qu'il n'y a rien, ou n'est pas proposée.
- Écran existant créé avant la version : il s'affiche sans retouche ni perte, avec la barre par défaut.
- Format autre que carré : mêmes cases, mêmes règles ; les pleins écrans restent au carré agrandi.
- Panneau ancien ou lent : ni flou ni effet lourd ; les animations se coupent sous « moins de mouvement ».
- Compte du panneau sans droits d'administrateur : une action que Home Assistant refuse le dit, sans rester « en cours ».

## Requirements *(mandatory)*

### Functional Requirements

#### Règles communes

- **FR-001**: Une page de pièce DOIT montrer en en-tête le nom, au plus trois infos, et l'heure à part, alignés de la même façon sur toutes les pages.
- **FR-002**: Un grand chiffre DOIT s'écrire : nombre, espace, unité en plus petit ; le degré reste collé.
- **FR-003**: Un plein écran DOIT avoir pour titre le nom de l'appareil, pour sous-titre son état (« Réglages » ou « Infos » sur les autres pages), une fermeture en haut à gauche et, s'il s'éteint et n'a pas déjà un grand bouton, un marche/arrêt en haut à droite. Un niveau plus profond a un retour à la place de la fermeture.
- **FR-004**: Chauffage et climatisation NE DOIVENT PAS avoir de rond marche/arrêt, ni en plein écran ni sur la grande case ; « Éteint » est un mode.
- **FR-005**: Un choix en cours DOIT être un bouton plein (jaune, ou chaud et froid pour les températures) ; les autres, des boutons neutres sans contour.
- **FR-006**: La jauge à pousser DOIT avoir la même forme partout, avec « Pousser pour <verbe> », puis « Lâcher » en haut.
- **FR-007**: Les cases DOIVENT garder une même disposition par forme ; une information n'est pas écrite deux fois. Le titre d'une case tient sur une seule ligne, coupé par « … », à toutes les tailles. Sur une case large, « Pousser pour <verbe> » et son chevron sont en haut à droite.
- **FR-008**: Aucun texte du mur, de l'éditeur ou des traductions NE DOIT contenir « · », y compris les textes déjà publiés.
- **FR-009**: Les points de page ne paraissent que s'il y a plusieurs pages.

#### Appareils

- **FR-010**: Chaque famille de l'histoire 2 DOIT avoir ses cases (dans les formes utiles) et son plein écran, et n'afficher que ce que l'appareil déclare.
- **FR-011**: Le sens sûr part au premier appui ; le sens risqué DOIT demander la jauge poussée ; désarmer une alarme à code passe par son code, jamais conservé.
- **FR-012**: Une jauge DOIT garder sa poignée visible, à droite.
- **FR-013**: L'icône d'un ventilateur en marche DOIT tourner, sauf sous « moins de mouvement ».
- **FR-014**: Une lumière DOIT proposer, selon ce qu'elle déclare : intensité, blancs, couleurs, blanc pur, effets (avec les noms donnés par l'appareil), segments, et pour un groupe la liste de ses lampes.
- **FR-015**: Les listes plus longues que la place DOIVENT défiler au doigt, sans changer de page ni fermer l'écran.
- **FR-016**: Les pages « Réglages » et « Infos » DOIVENT reprendre les réglages et mesures rattachés au même appareil ; « Infos » est en lecture seule et peut montrer des mesures techniques (de diagnostic), qui ne se placent jamais en case.
- **FR-017**: Rien NE DOIT être inventé : pas de courbe, d'avancement, de minuterie ou de dessin que Home Assistant ne fournit pas.

#### Capteurs, compteurs, mises à jour

- **FR-029**: Les capteurs et détecteurs DOIVENT pouvoir se placer en case, petite ou large, ajoutés à la main. Aucune case de présence d'une personne.
- **FR-030**: La recherche DOIT les lister avec leurs filtres par sorte ; les mesures de diagnostic, les entités désactivées et masquées gardent la règle actuelle.
- **FR-031**: La génération depuis une pièce, l'écran « Maison » et les suggestions NE DOIVENT PAS ajouter de capteur, détecteur, compteur ni mise à jour.
- **FR-032**: L'installation d'une mise à jour DOIT demander la jauge poussée ; Home Assistant la réserve aux administrateurs, et l'écran le dit aux autres comptes.
- **FR-033**: Aucune case NE DOIT contenir d'image de caméra.

#### Barre de capsules et en-tête

- **FR-018**: La barre DOIT défiler sur le côté et ordonner par défaut : personnes, lumières, scènes et scripts.
- **FR-019**: Les évènements DOIVENT passer devant, les urgences en premier : fumée, gaz, monoxyde, fuite ; puis on sonne, minuteur, ouverture restée ouverte.
- **FR-020**: Une urgence DOIT garder l'alerte plein écran actuelle ; sa capsule reste tant que le capteur est actif. La fermeture d'une arrivée d'eau ou de gaz est proposée quand une vanne est choisie.
- **FR-021**: L'administrateur DOIT pouvoir ordonner les familles, choisir les scènes et scripts, couper les évènements non urgents, et choisir les infos d'en-tête par pièce.
- **FR-022**: La barre NE DOIT jamais porter d'action à sens risqué, sauf fermer une arrivée (sens sûr).

#### Énergie

- **FR-023**: Les sources, compteurs et appareils DOIVENT être ceux du tableau de bord Énergie de Home Assistant.
- **FR-024**: L'administrateur DOIT pouvoir choisir la vue A, B ou C dans les paramètres ; A est la vue de départ.
- **FR-025**: Les trois vues DOIVENT donner les mêmes chiffres dans tous les cas, y compris revente, recharge par le réseau et source muette.
- **FR-026**: Les pages journée, coût, gaz et eau, batterie, appareils et détail d'un appareil ne paraissent que si leurs données existent.

#### Compatibilité

- **FR-027**: Les écrans et réglages existants DOIVENT être conservés, par migration.
- **FR-028**: Tout DOIT fonctionner sans Internet, dans les navigateurs visés, et dans le budget de poids du mur (à revoir au plan s'il ne suffit pas, avec l'accord du mainteneur).

### Key Entities

- **Barre d'un écran** : ordre des familles, scènes et scripts choisis, évènements activés, vanne d'arrêt.
- **En-tête d'une pièce** : jusqu'à trois infos choisies.
- **Évènement du moment** : nature, urgence, appareil, début, fin.
- **Choix de la vue d'énergie** : A, B ou C.
- **Sources d'énergie** : lues dans Home Assistant, jamais recopiées.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Chaque famille d'appareils de l'histoire 2 est essayable sur la maison d'essai, et chaque commande visible y produit un effet.
- **SC-002**: Aucune commande affichée n'est refusée par l'appareil parce qu'il ne la sait pas faire.
- **SC-003**: Aucun « · » dans les textes livrés.
- **SC-004**: Un évènement apparaît dans la barre en moins de 2 secondes.
- **SC-005**: Les trois vues d'énergie passent les dix-huit situations d'essai sans chiffre contradictoire.
- **SC-006**: Un écran créé en 0.5.0 s'ouvre après la mise à jour avec les mêmes cases aux mêmes places.
- **SC-007**: Aucune action à sens risqué ne part d'un seul appui.

## Assumptions

- La maison d'essai est complétée à part pour couvrir tous les appareils et évènements.
- Les évènements de toute la maison paraissent sur tous les écrans.
- Le seuil d'une ouverture « restée ouverte » est de 10 minutes.
- Les seuils d'alerte d'en-tête sont fixes dans cette version.
- L'alerte plein écran des urgences reste comme décidée.
- Les lectures supplémentaires (prévisions, agenda, tâches, pièces d'un aspirateur, bibliothèque d'un lecteur, statistiques d'énergie) passent par ce que Home Assistant offre déjà ; le plan le vérifie dans la documentation.

## Décisions du mainteneur (2026-12-24)

- L'ancienne règle « un capteur n'a jamais de case, ni cumul ni graphique » est retirée. La recherche et ses filtres changent en conséquence.
- Compteurs et mises à jour : des cases, ajoutées à la main, l'installation par la jauge à pousser. Pas de case de présence.
- Mesures techniques en lecture seule sur la page « Infos ». Pas d'image de caméra dans les cases.
- Une seule version, construite par vagues.

Décisions à reporter dans [domaines.md](../../docs/produit/domaines.md) avec le code : les tableaux de cette fiche suivent le code, vague par vague.

## Questions ouvertes

Elles sont dans [research.md](./research.md#questions-au-mainteneur) : aucune ne bloque les premières vagues.

## Hors périmètre

Choix d'un thème, ajout d'un article à une liste, sélecteur de date, pavé directionnel de télécommande, seuils réglables, courbe d'historique d'un capteur (aucune maquette ne la montre ; plus interdite, pour une version suivante).
