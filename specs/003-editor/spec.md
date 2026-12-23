# Feature Specification: Éditeur

**Feature Branch**: `003-editor`

**Created**: 2026-12-22

**Status**: Implemented (lots 1 à 15 du plan), sauf l'histoire 11, l'écran comme appareil (lot 16, qui attend l'accord du mainteneur), et les essais que seule la personne peut faire : un vrai Home Assistant, un vrai panneau, un vrai téléphone (T175 à T179)

**Input**: User description: "L'éditeur de Zellige : créer et modifier les écrans que le mur affiche. L'onglet « Zellige » de la barre latérale de Home Assistant, réservé aux administrateurs : liste des écrans, création depuis une pièce ou depuis le vide, retouche sur la grille 4 × 3, pages et page « Maison », suggestions, réglages, branchement d'un panneau. À partir de docs/produit/decisions.md, de docs/produit/domaines.md, de la spécification de l'affichage mural et des quinze maquettes de l'éditeur."

## Périmètre

L'éditeur est l'onglet « Zellige » de la barre latérale de Home Assistant. C'est là qu'un administrateur crée, retouche et branche les écrans que le mur affiche. Aujourd'hui l'onglet est vide, et un écran ne peut s'enregistrer que par une commande technique.

Quatre sources font foi et ne sont pas recopiées ici :

- [docs/produit/decisions.md](../../docs/produit/decisions.md) : la grille, la règle de geste, la navigation, le thème et sa couleur, les icônes, la création d'un écran ;
- [docs/produit/domaines.md](../../docs/produit/domaines.md) : les 33 domaines qui ont un carreau, leurs tailles, et la règle 7 (ce que l'éditeur propose, en trois niveaux) ;
- [la spécification de l'affichage mural](../002-wall-display/spec.md), ses [données](../002-wall-display/data-model.md) et ses [contrats](../002-wall-display/contracts/) : l'éditeur écrit des écrans que le mur lit déjà tels quels ;
- les quinze maquettes de l'éditeur, ED-1 à ED-15, validées. Elles sont hors du dépôt public. [maquettes.md](./maquettes.md) dit, pour chacune, ce qui la couvre ici.

Statuts employés : **Décidé** (arrêté dans `decisions.md` ou dans la spécification du mur), **Décidé, maquette ED-n** (montré par une maquette validée, absent de `decisions.md`), **Par défaut** (choix raisonnable posé ici, que le mainteneur peut changer), **Hypothèse** (posée sans source ferme), **Ouvert** (pas tranché).

**Dedans** : la liste des écrans ; créer un écran depuis une pièce (avec une proposition à valider) ou depuis le vide ; retoucher un écran sur sa grille (ajouter, retirer, déplacer, changer la taille, le nom et l'icône d'un carreau) avec un aperçu en taille réelle ; les pages d'un écran et la page « Maison » ; les suggestions ; les réglages d'un écran et ceux de l'installation (couleur de Citron, style d'icônes) ; dupliquer, régénérer et supprimer un écran ; brancher un panneau et voir s'il est là ; l'écran visible comme appareil dans Home Assistant ; l'éditeur sur téléphone, dans une petite fenêtre et en thème sombre ; les droits.

**Dehors** : le dessin des carreaux et leur comportement sur le mur (spécification 002) ; de nouveaux domaines, de nouvelles tailles ou de nouveaux gabarits ; un second thème que Citron ; créer des comptes Home Assistant ; modifier ou créer des cartes de tableau de bord libres ; les images et fichiers de l'utilisateur ; tout ce que [domaines.md](../../docs/produit/domaines.md) range dans « plus tard » ; la vidéo en direct ; le choix du matériel de panneau.

Un mot sur le vocabulaire : les maquettes disent « cellule » à l'écran, cette spécification dit « carreau », comme le mur. Les libellés à l'écran restent ceux des maquettes tant que le mainteneur n'en choisit pas d'autres.

## Ce que le mur lit déjà, et ce qui change

L'éditeur écrit ce que le mur lit aujourd'hui : des écrans (nom, pièce, mode, délai de veille, mesures de l'en-tête, une à cinq pages de carreaux), une page « Maison » commune, la couleur et le style d'icônes de l'installation. Rien de cela ne change.

Cinq choses que demandent les maquettes sont **nouvelles pour le mur**. Chacune est un changement de ce que le mur lit ou fait, donc un changement des [contrats de la spécification 002](../002-wall-display/contracts/) : le plan les chiffre et les migre (principe VI de la constitution, migration versionnée), le mainteneur les voit ici d'abord.

| Besoin de l'éditeur | Ce que le mur fait aujourd'hui | Ce qu'il faudra |
| --- | --- | --- |
| Une page « Maison » propre à un écran (ED-9) | Une seule page « Maison », commune | Lire, pour un écran, sa propre page quand il en a une |
| « Rappeler les lumières allumées » (ED-5) | La veille montre toujours le nombre de lumières allumées | Respecter le réglage de l'écran |
| « Voir sur le panneau » (ED-3) | Le mur s'ouvre sur l'écran que le panneau a retenu | S'ouvrir sur l'écran demandé, sans toucher à ce que les vrais panneaux ont retenu |
| Voir si un panneau est là (ED-1, ED-5, ED-10) | Le mur ne dit rien de lui à Home Assistant | Se signaler, avec un nom de panneau et l'écran qu'il montre |
| Un appareil par écran, avec trois entités (ED-5) | Zellige ne crée aucun appareil ni aucune entité | Voir l'histoire 11 : à confirmer avant le plan |

## Clarifications

### Session 2026-12-22

- Q: Faut-il un bouton « Enregistrer » ? → A: Non. Chaque geste s'enregistre tout de suite et le mur le suit ; les maquettes montrent un indicateur « Enregistré » et aucun bouton (ED-3 à ED-9). La seule étape à valider est la génération d'un écran depuis une pièce, qui passe par une proposition (ED-8).
- Q: Les maquettes proposent de choisir entre deux thèmes, Citron et Lin. Le garde-t-on ? → A: Non. Il n'y a qu'un thème, Citron, depuis le 2026-12-21 ; Lin est abandonné. L'éditeur n'offre aucun choix de thème : le mode (clair, sombre, automatique) reste un choix par écran. La zone « Thème » des maquettes ED-2 et ED-5 n'existe pas.
- Q: Que fait « Voir sur le panneau » ? → A: Le bouton (ED-3) ouvre le mur sur cet écran dans une nouvelle fenêtre, à sa taille réelle. Il ne change l'écran d'aucun vrai panneau. (Par défaut.)
- Q: Une adresse par écran, comme le montrent les maquettes ED-5 et ED-10, ou une seule ? → A: Une seule, celle du mur, qui est décidée : le panneau retient lui-même son écran quand on touche son nom dans la liste. Le guide « Brancher un panneau » donne cette adresse unique. L'écart est signalé plus bas.
- Q: Peut-on commander un appareil depuis l'aperçu de l'éditeur ? → A: Non, jamais. Toucher un carreau dans l'aperçu le sélectionne. L'aperçu montre l'état réel des appareils, sans agir dessus.
- Q: Où se règlent la couleur de Citron et le style d'icônes, qu'aucune maquette ne montre ? → A: Dans une page « Réglages de l'installation », ouverte depuis la liste des écrans, séparée des réglages d'un écran puisque ces deux choix valent pour toute l'installation (décidé le 2026-12-21). Aucune maquette : à dessiner. (Par défaut.)
- Q: Quels carreaux la génération depuis une pièce place-t-elle ? → A: Les appareils de niveau 1 de la règle 7 de `domaines.md`, plus les scènes et actions rattachées à la pièce, plus « Tout éteindre » quand la pièce a une lumière. Les scènes et actions sans pièce ne sont jamais trouvées : elles s'ajoutent à la main. C'est la règle de rattachement que `domaines.md` laissait ouverte. (Par défaut.)
- Q: Quand un appareil quitte ou rejoint la pièce, l'écran bouge-t-il ? → A: Jamais. L'écran est figé après sa génération ; Zellige propose, l'administrateur décide (décidé, constitution, principe II).
- Q: Une suggestion ignorée revient-elle ? → A: Non. L'éditeur retient le choix « Ignorer » comme « Garder » : la suggestion ne revient pas tant que la situation ne change pas, et reste consultable sous « suggestions ignorées » (ED-4). (Par défaut.)
- Q: Une page « Maison » propre à un écran, ou une seule pour tous ? → A: Les deux, au choix par écran, comme le montre ED-9. La page commune reste le choix de départ (décidé le 2026-12-21) ; `decisions.md` laissait la page propre à l'éditeur.
- Q: Que devient la page « Maison » quand on supprime un écran ? → A: Les carreaux de pièce qui y pointaient vers cet écran sont retirés dans le même geste : le mur ne sait pas montrer un carreau vers un écran qui n'existe plus. La maquette ED-12 dit que la page « Maison » n'est « pas touchée » : le texte sera corrigé. (Par défaut.)
- Q: Combien de pages au plus ? → A: Cinq par écran, plus la page « Maison » (donnée du mur).
- Q: La page « Maison » est-elle une seule page ? Que se passe-t-il quand elle est pleine ? → A: Une seule page de douze places, comme dans les données du mur (spécification 002). Pleine, l'ajout est refusé et dit de retirer ou de réduire un carreau ; il n'y a ni autre page ni nouvelle page à proposer, contrairement à la fenêtre « page pleine » d'un écran (ED-7). (Par défaut.)
- Q: « Régénérer depuis la pièce » change-t-il autre chose que les pages ? → A: Non. Il ne remplace que le contenu des pages. Le nom, la pièce, le mode, le délai de veille, les mesures de l'en-tête et la page « Maison » de l'écran restent tels quels (ED-12 ne parle que des retouches sur les pages). (Par défaut.)
- Q: Combien de temps dure l'annulation d'un retrait ? → A: 10 secondes. (Par défaut.)
- Q: Combien d'écrans l'éditeur doit-il savoir gérer ? → A: Il ne pose pas de limite. La liste reste fluide jusqu'à au moins vingt écrans, sans pagination (SC-013). (Par défaut.)
- Q: Que veut dire « appareil » dans l'éditeur ? → A: Ce que le mur montre en un carreau : l'entité principale d'un appareil de Home Assistant (règle 7 de `domaines.md`), ou une entité ajoutée à la main. Une pièce, une scène ou une action se disent comme telles. (Décidé, `domaines.md`.)
- Q: Que fait l'éditeur d'une fenêtre plus étroite qu'un ordinateur sans être un téléphone, qu'aucune maquette ne montre ? → A: Il prend la disposition du téléphone, ED-15, tant que les trois colonnes ne tiennent pas. (Par défaut.)

## User Scenarios & Testing *(mandatory)*

Trois personnes s'en servent :

- **l'administrateur**, qui crée et retouche les écrans ;
- **la personne devant le mur**, qui ne voit pas l'éditeur mais voit ce qu'il écrit ;
- **le mainteneur**, qui relit ce qui s'affiche avant de publier.

### User Story 1 - Créer un écran depuis une pièce et le voir sur le mur (Priority: P1)

L'administrateur ouvre l'onglet « Zellige ». Il choisit une pièce. Zellige lui propose un écran déjà rempli avec les appareils de la pièce, à la bonne taille. Il le valide, puis ouvre le mur et y voit son écran.

**Why this priority**: C'est la plus petite tranche utile : sans elle, l'éditeur ne produit rien. Elle relie l'onglet, le mur et les appareils, et elle suffit pour un premier panneau.

**Independent Test**: Sur un Home Assistant de développement avec des appareils de démonstration répartis dans trois pièces et aucun écran, ouvrir l'onglet avec un compte administrateur, créer l'écran d'une pièce, le valider, ouvrir le mur avec un compte sans droits d'administrateur. Recommencer avec ce compte : l'onglet n'existe pas pour lui.

**Acceptance Scenarios**:

1. **Given** une installation sans aucun écran, **When** l'administrateur ouvre l'onglet, **Then** il lit « Aucun écran mural pour l'instant », voit un bouton « Créer mon premier écran » et trois étapes (« Choisis une pièce », « Retouche les cellules », « Branche le panneau ») (ED-11).
2. **Given** le bouton « Nouvel écran », **When** l'administrateur le touche, **Then** une fenêtre propose deux points de départ, « Depuis une pièce » (choisi d'abord) et « Écran vide » (ED-2).
3. **Given** « Depuis une pièce », **When** la fenêtre s'affiche, **Then** elle liste les pièces qui n'ont pas encore d'écran, chacune avec son nombre d'appareils, dit quelles pièces ont déjà le leur, propose le mode (clair, sombre, automatique ; automatique par défaut, sombre du coucher au lever du soleil) et annonce ce qui sera placé, par exemple « 2 lumières, 1 prise, 1 chauffage », avec la phrase « Ensuite, l'écran ne change plus sans toi ».
4. **Given** une pièce choisie, **When** l'administrateur touche « Générer l'écran », **Then** une proposition s'ouvre : les pages telles que le mur les montrerait, la manière dont les tailles sont choisies, et une raison par carreau (ED-8). Rien n'est enregistré : aucun panneau ne le voit, la liste d'attente d'un panneau non plus.
5. **Given** la proposition, **When** l'administrateur touche « Valider », **Then** l'écran existe, il figure dans la liste avec son aperçu, et le mur peut le montrer.
6. **Given** la proposition, **When** l'administrateur touche « Annuler », **Then** rien n'a été créé ; **When** il touche « Retoucher d'abord », **Then** l'éditeur s'ouvre sur la proposition, qu'il peut modifier avant de la valider (voir l'histoire 2).
7. **Given** une pièce de douze appareils, **When** la proposition est faite, **Then** elle tient sur deux pages et la proposition le dit (« 12 appareils, 2 pages »).
8. **Given** un écran créé, **When** l'administrateur touche « Voir sur le panneau », **Then** le mur s'ouvre sur cet écran dans une nouvelle fenêtre.
9. **Given** un compte sans droits d'administrateur, **When** il regarde la barre latérale ou ouvre l'adresse de l'éditeur à la main, **Then** l'onglet n'y est pas et l'accès est refusé ; le mur, lui, reste ouvert à ce compte.
10. **Given** un écran généré, **When** un appareil rejoint ou quitte la pièce plus tard, **Then** l'écran reste exactement tel qu'il a été validé (voir l'histoire 9).

---

### User Story 2 - Retoucher un écran sur sa grille (Priority: P1)

L'administrateur ouvre un écran. Il voit à gauche les appareils de la pièce, au centre l'écran en taille réelle, à droite les réglages du carreau choisi. Il ajoute, retire, déplace des carreaux, change leur taille, leur nom, leur icône. Tout s'enregistre, et le mur suit.

**Why this priority**: Une proposition n'est jamais exactement ce qu'on veut. Retoucher est la moitié du travail d'un éditeur, et c'est là que la règle « la taille fixe le niveau de contrôle » devient visible.

**Independent Test**: Ouvrir un écran d'exemple, y changer la taille d'un carreau, en déplacer un sur une place libre, un sur un carreau de même taille, un sur un carreau d'une autre taille, retirer un carreau, en ajouter un sur une page pleine. Regarder le mur pendant ce temps.

**Acceptance Scenarios**:

1. **Given** un écran ouvert, **When** la page s'affiche, **Then** trois zones sont visibles : la liste des appareils de la pièce, l'aperçu, et les réglages du carreau sélectionné (ED-3). Un message dit comment faire : « Glisse une cellule pour la déplacer, clique pour la régler ».
2. **Given** l'aperçu, **When** on le regarde, **Then** il est en taille réelle (480 × 480 px), dessiné comme le mur le dessine, avec l'état du moment des appareils ; un interrupteur « Clair / Sombre » le montre dans l'un ou l'autre mode sans changer le mode de l'écran ; un appareil injoignable y est grisé comme sur le mur.
3. **Given** l'aperçu, **When** l'administrateur touche un carreau, une jauge ou un rond d'icône, **Then** le carreau est sélectionné et **aucun appareil ne bouge**.
4. **Given** un carreau sélectionné, **When** on lit ses réglages, **Then** on y voit son nom d'appareil, son identifiant, son nom affiché, ses tailles possibles, son icône et « Retirer de la page ».
5. **Given** les tailles d'un carreau, **When** on les lit, **Then** seules celles que son domaine permet sont proposées, chacune avec ce qu'elle fait (« Petit · 1 × 1 : appui » ; « Moyen · 2 × 1 : appui, et l'état affiché » ; « Grand · 2 × 2 : jauge à glisser »), dans les mots de son domaine, et la phrase sur l'appui long dit vrai : elle ne promet pas un plein écran à un domaine qui n'en a pas.
6. **Given** un changement de taille, **When** les places voisines sont libres, **Then** le carreau change tout de suite dans l'aperçu et sur le mur ; **When** elles ne le sont pas, **Then** la taille est grisée avec la raison, et rien ne se déplace pour lui faire de la place.
7. **Given** un carreau glissé, **When** il est lâché sur une place libre, **Then** il s'y pose ; **When** il est lâché sur un carreau de même taille, **Then** les deux échangent leur place ; **When** il est lâché sur un carreau d'une autre taille, ou à cheval sur plusieurs carreaux, **Then** la place est refusée et rien ne bouge ; **When** il est lâché sur l'onglet d'une autre page, **Then** il change de page s'il y reste de la place (ED-6). Pendant le glissé, la place visée s'annonce (« Le Chauffage viendra ici », « Échanger ») et une règle à droite rappelle ces quatre cas.
8. **Given** un appareil de « Pas encore placés », **When** l'administrateur touche « + », **Then** il se pose à la première place libre, dans la taille proposée.
9. **Given** une page sans place libre, **When** l'administrateur ajoute un appareil, **Then** une fenêtre dit « Salon 1 est pleine » et propose trois choix : une autre page qui a de la place (l'appareil y entre en petit), la même page en réduisant un carreau (en disant ce qui se perd : « tu perds sa jauge »), ou une nouvelle page (ED-7).
10. **Given** « Retirer de la page », **When** l'administrateur la touche, **Then** le carreau disparaît, l'appareil retourne dans « Pas encore placés », et un message permet d'annuler pendant 10 secondes.
11. **Given** le nom affiché d'un carreau, **When** l'administrateur l'efface, **Then** le carreau reprend le nom que Home Assistant donne à l'appareil.
12. **Given** n'importe quel geste, **When** il est fait, **Then** l'indicateur dit « Enregistré » et le mur l'a suivi en moins de 2 secondes.
13. **Given** un écran ouvert en même temps chez deux administrateurs, **When** l'un enregistre, **Then** l'autre voit un message l'invitant à recharger avant d'enregistrer à son tour, et rien n'est écrasé en silence.

---

### User Story 3 - Retrouver, dupliquer, régénérer et supprimer ses écrans (Priority: P2)

La liste des écrans est la page d'accueil de l'éditeur. L'administrateur y voit chaque écran en aperçu, avec son état, et peut le modifier, le dupliquer, le régénérer depuis sa pièce ou le supprimer, chaque fois avec une confirmation qui dit ce qui se perd.

**Why this priority**: Dès le deuxième écran, il faut s'y retrouver. Supprimer et régénérer sont destructifs : l'éditeur ne les laisse pas partir d'un geste.

**Independent Test**: Avec trois écrans d'exemple, filtrer, dupliquer l'un, régénérer un autre, supprimer le troisième, puis recharger l'onglet.

**Acceptance Scenarios**:

1. **Given** trois écrans, **When** la liste s'affiche, **Then** une ligne dit « 3 écrans muraux · 2 suggestions en attente » et chaque écran est une carte avec : son aperçu (sa première page, dans son mode), son nom, l'état de son panneau, son mode, son nombre de pages (« 2 pages et la page Maison »), ses suggestions ou « Rien à signaler », et « Modifier » (ED-1).
2. **Given** le filtre « Avec suggestions », **When** on le choisit, **Then** seuls les écrans qui ont des suggestions restent.
3. **Given** « Supprimer l'écran » dans ses réglages, **When** l'administrateur la touche, **Then** une confirmation dit : ses pages et leurs retouches seront perdues ; le panneau qui l'affichait indiquera qu'aucun écran ne lui est attribué ; les appareils ne sont pas touchés ; ses carreaux sur la page « Maison » sont retirés (ED-12). Rien n'est supprimé avant « Supprimer l'écran ».
4. **Given** un écran supprimé, **When** un panneau le montrait, **Then** il revient à l'écran d'attente (spécification 002, histoire 5).
5. **Given** « Dupliquer l'écran », **When** l'administrateur confirme un nom (« Salon (copie) » est proposé), **Then** une copie existe, avec les mêmes pages, carreaux, mesures, mode et délai de veille, sans panneau branché, et elle s'ouvre. Le nom d'un écran est unique. (Par défaut.)
6. **Given** « Régénérer depuis la pièce » sur un écran qui a une pièce, **When** l'administrateur la touche, **Then** une fenêtre explique qu'il verra d'abord une proposition, que, validée, elle remplace le contenu des pages, que le nom, la pièce, le mode, la veille, l'en-tête et la page « Maison » ne sont pas touchés ; « Voir la proposition » ouvre la même proposition qu'à la création (ED-12, ED-8). « Annuler » à n'importe quel moment laisse l'écran tel quel.
7. **Given** un écran sans pièce, **When** on ouvre ses réglages, **Then** « Régénérer depuis la pièce » n'est pas proposé.
8. **Given** la liste, **When** elle est ouverte sur un téléphone, **Then** les cartes s'empilent et gardent leurs informations (ED-14).

---

### User Story 4 - Plusieurs pages et la page « Maison » (Priority: P2)

Un écran a de une à cinq pages. L'administrateur en ajoute, en retire, les ordonne. Un onglet « Maison » ouvre la page qui montre les autres pièces, des scènes et des actions : commune à tous les écrans, ou propre à celui-ci.

**Why this priority**: Une page tient douze places. Une pièce chargée en demande deux, et la page « Maison » est ce qui relie les écrans entre eux.

**Independent Test**: Sur un écran d'exemple, ajouter une page, y poser un carreau, la supprimer ; ouvrir l'onglet « Maison », y placer une pièce et une scène, passer la page de commune à propre, changer la météo, repasser à commune.

**Acceptance Scenarios**:

1. **Given** un écran, **When** on regarde ses onglets, **Then** on voit une page par onglet (« Salon 1 », « Salon 2 »), « Maison » et « + Page ».
2. **Given** « + Page », **When** l'administrateur la touche, **Then** une page vide s'ajoute et s'ouvre ; **Given** un écran de cinq pages, **Then** « + Page » est grisé et dit pourquoi.
3. **Given** une page qui contient des carreaux, **When** l'administrateur la supprime, **Then** une confirmation dit combien de carreaux elle porte ; ses appareils retournent dans « Pas encore placés ». La dernière page d'un écran ne se supprime pas. (Par défaut.)
4. **Given** les onglets, **When** l'administrateur glisse un onglet de page, **Then** l'ordre des pages change. (Par défaut.)
5. **Given** l'onglet « Maison », **When** il s'ouvre, **Then** la liste de gauche s'appelle « Pièces et scènes » et regroupe : « Sur cette page », « Masquée sur cet écran » (la pièce de ce panneau, que le mur y cache), « Pas encore placées » ; le bouton du bas ajoute une scène ou une action (ED-9).
6. **Given** la page « Maison », **When** on y place une pièce, **Then** le carreau est petit ou moyen, et la mention « Une cellule de pièce ouvre la page de cette pièce » rappelle ce que fait le mur.
7. **Given** une pièce qui n'a pas d'écran, **When** on regarde la liste, **Then** elle est signalée « Sans écran » avec un raccourci « Créer son écran », et ne peut pas être posée sur la page (le mur ne sait ouvrir que des écrans qui existent). (Par défaut.)
8. **Given** les réglages de la page « Maison », **When** « Commune » est choisi, **Then** une phrase dit que ce qu'on change ici change aussi la page « Maison » des autres écrans, avec la liste « Affichée sur » ; **When** « Propre à cet écran » est choisi, **Then** la page de cet écran se détache : elle part d'une copie de la page commune, et ses changements ne touchent plus qu'elle.
9. **Given** une page propre, **When** l'administrateur repasse à « Commune », **Then** une confirmation dit que la page propre sera perdue. (Par défaut.)
10. **Given** l'en-tête de la page « Maison », **When** on le lit, **Then** il montre ce que le mur dessine (spécification 002) : qui est à la maison, ce qui est ouvert, la météo, le bouton de retour vers la pièce du panneau et l'heure ; la météo qu'il montre se choisit dans les réglages de la page, parmi celles de l'installation, la première étant prise à défaut. Le nombre d'autres écrans qui montrent la même page (« 2 autres écrans ») est dit dans les réglages de la page, avec la liste « Affichée sur » (FR-039). *(Corrigé au lot 15 : ce scénario disait que l'en-tête montrait « N autres écrans », ce que le mur n'a jamais dessiné ; voir `research.md`, R130.)*
11. **Given** un carreau « Tout éteindre » sur la page « Maison », **When** on le sélectionne, **Then** les réglages disent qu'il éteint toutes les lumières de la maison ; sur la page d'une pièce, qu'il éteint celles de la pièce.
12. **Given** la page « Maison » pleine, **When** l'administrateur y ajoute un carreau, **Then** l'ajout est refusé avec une phrase qui dit de retirer ou de réduire un carreau ; il n'y a pas d'autre page à proposer. (Par défaut)

---

### User Story 5 - Régler un écran : mode, veille, en-tête (Priority: P2)

Un bouton « Réglages » ouvre, pour l'écran en cours, un panneau de réglages qui se lit d'un coup d'œil et s'enregistre tout seul.

**Why this priority**: Le mode, la veille et les mesures de l'en-tête sont des réglages de la spécification 002 qui « vivent dans l'éditeur ». Sans eux, le mur garde des valeurs par défaut.

**Independent Test**: Sur un écran d'exemple, passer en sombre, régler la veille à 5 minutes, changer la température de l'en-tête, choisir une troisième mesure, désactiver le rappel des lumières, et regarder le mur.

**Acceptance Scenarios**:

1. **Given** les réglages d'un écran, **When** ils s'ouvrent, **Then** ils montrent : l'apparence, la veille, l'en-tête, le panneau, l'appareil Home Assistant, « Régénérer depuis la pièce », « Dupliquer » et « Supprimer l'écran » (ED-5).
2. **Given** l'apparence, **When** on la lit, **Then** elle ne propose que le mode : « Clair », « Sombre » ou « Auto », avec la phrase « Auto : sombre du coucher au lever du soleil ». Il n'y a pas de choix de thème (voir les clarifications).
3. **Given** la veille, **When** on la règle, **Then** quatre choix sont offerts : 30 s, 1 min, 5 min, « Jamais » ; 1 minute est le choix de départ. Un délai déjà enregistré qui n'est pas l'un des quatre apparaît comme « Personnalisé » et reste tel quel tant qu'on n'en choisit pas un autre. (Par défaut.)
4. **Given** « Rappeler les lumières allumées », **When** on le coupe, **Then** la veille du mur n'affiche plus le point de couleur ni leur nombre au-dessus de l'heure.
5. **Given** l'en-tête, **When** on le règle, **Then** on choisit la température, l'humidité et une troisième mesure (CO₂, puissance, luminosité), parmi les capteurs de la pièce d'abord ; chaque choix peut rester vide. Les capteurs de batterie, de signal, de problème et d'énergie cumulée ne sont jamais proposés.
6. **Given** un écran, **When** on veut le renommer ou changer sa pièce, **Then** un champ « Nom » et un choix de pièce sont dans les réglages ; renommer ne change rien pour les panneaux qui le montrent ; changer la pièce ne déplace aucun carreau, mais change ce qui dépend de la pièce (ouvertures de l'en-tête, « Tout éteindre », alerte, suggestions). (Par défaut.)
7. **Given** n'importe quel réglage changé, **When** il est fait, **Then** il est enregistré sans bouton et le mur le suit sans rechargement.

---

### User Story 6 - Choisir la couleur de Citron et le style d'icônes (Priority: P2)

L'administrateur règle l'allure de tout le mur en un endroit : la couleur de Citron, dans une liste ou librement, et le style des icônes.

**Why this priority**: C'est décidé (couleur et style d'icônes « avec l'éditeur »), et c'est ce qui fait sentir que le mur est le sien. Rien d'autre n'en dépend.

**Independent Test**: Choisir une couleur de la liste, puis une couleur très claire et une très foncée prises librement, regarder le mur dans les deux modes ; passer le style d'icônes de Zellige à Home Assistant et revenir.

**Acceptance Scenarios**:

1. **Given** la liste des écrans, **When** l'administrateur touche « Réglages », **Then** la page « Réglages de l'installation » s'ouvre, avec une ligne qui dit que ces deux choix valent pour tous les écrans.
2. **Given** la couleur, **When** on la choisit, **Then** une liste d'environ huit couleurs est offerte, le jaune de départ en premier, et un dernier choix permet de prendre une couleur libre.
3. **Given** une couleur choisie, **When** on regarde l'aperçu, **Then** un écran d'exemple est montré, en clair et en sombre, avec la couleur choisie, et le texte posé dessus est noir ou blanc selon sa clarté, lisible dans les deux cas.
4. **Given** une couleur libre très claire ou très foncée, **When** elle est choisie, **Then** elle reste permise, l'aperçu montre le résultat dans les deux modes, et un avertissement dit si elle se distingue mal du fond.
5. **Given** la couleur ou le style changé, **When** il est enregistré, **Then** tous les écrans, tous les panneaux ouverts suivent sans rechargement.
6. **Given** le style d'icônes, **When** on le choisit, **Then** deux choix sont offerts, « Zellige » (choisi de départ) et « Home Assistant », chacun avec un exemple d'icônes ; un bouton remet la couleur et le style d'origine.
7. **Given** le style « Home Assistant », **When** une icône n'existe pas dans ce style, **Then** l'aperçu comme le mur montrent celle de Zellige (spécification 002).

---

### User Story 7 - Partir de zéro, ajouter des scènes, des actions et des appareils d'ailleurs (Priority: P2)

L'administrateur crée un écran vide, ou complète un écran avec ce que la pièce n'a pas : une scène, une action, un appareil d'une autre pièce.

**Why this priority**: Beaucoup de scènes et d'actions n'ont pas de pièce, et un écran de chevet voudra la lumière du couloir. Sans cela, la génération ne suffit pas.

**Independent Test**: Créer un écran vide, y poser une scène sans pièce, un script, « Tout éteindre » et une lumière d'une autre pièce, en essayant de poser deux fois le même appareil.

**Acceptance Scenarios**:

1. **Given** « Écran vide » dans « Nouvel écran », **When** l'administrateur valide, **Then** il choisit un nom, et au besoin une pièce, puis l'éditeur s'ouvre sur une page vide ; sans pièce, « Appareils d'autres pièces » sert de liste.
2. **Given** « Scène ou action », **When** la fenêtre s'ouvre, **Then** deux onglets, « Scènes » et « Actions », une recherche, et pour chaque ligne le nom, la pièce et « + » ; ce qui est déjà sur l'écran est marqué (« Déjà sur Salon 1 ») et ne s'ajoute pas deux fois (ED-12).
3. **Given** l'onglet « Actions », **When** on le lit, **Then** il liste les scripts et « Tout éteindre », ce dernier seulement si l'écran a une pièce, ou si c'est la page « Maison ».
4. **Given** « Appareils d'autres pièces », **When** l'administrateur cherche, **Then** il trouve tout appareil placé en niveau 1 ou 2 de la règle 7 de `domaines.md`, avec sa pièce, et jamais ceux du niveau 3 (diagnostic, désactivés, domaines « jamais »).
5. **Given** un appareil déjà placé sur l'écran, **When** on veut le poser de nouveau, **Then** l'éditeur le dit et propose de le montrer au lieu de le doubler. (Par défaut.)
6. **Given** un domaine qui n'a pas de carreau, **When** on cherche, **Then** il n'apparaît pas.

---

### User Story 8 - Brancher un panneau et voir s'il est là (Priority: P2)

L'administrateur veut mettre un écran sur un panneau. Un guide en quatre étapes lui donne l'adresse du mur et lui dit quand le panneau s'est connecté. La liste et les réglages disent ensuite si le panneau est là.

**Why this priority**: Sans panneau, un écran ne sert à rien. Le guide évite les erreurs de compte et d'adresse.

**Independent Test**: Ouvrir le guide, copier l'adresse, ouvrir le mur sur un second navigateur avec un compte sans droits, y toucher le nom d'un écran, et voir le guide et la liste suivre. Fermer ce navigateur, voir « Hors ligne ».

**Acceptance Scenarios**:

1. **Given** la liste, **When** l'administrateur touche « Brancher un panneau » (ou « Voir les adresses »), **Then** un guide s'ouvre avec quatre étapes (ED-10).
2. **Given** l'étape du compte, **When** elle s'affiche, **Then** elle dit si un compte sans droits d'administrateur existe, et sinon renvoie vers la page des personnes de Home Assistant ; l'éditeur ne crée aucun compte. (Par défaut.)
3. **Given** l'étape « Écran à afficher », **When** on choisit un écran, **Then** il sert à annoncer ce qu'on attend : c'est sur le panneau qu'on touche le nom de l'écran (décidé).
4. **Given** l'étape de l'adresse, **When** on la lit, **Then** c'est l'adresse unique du mur, avec « Copier », et la consigne d'ouvrir le navigateur du panneau en plein écran, en se connectant une fois avec le compte sans droits.
5. **Given** l'étape « En attente du panneau », **When** un panneau ouvre le mur et choisit un écran, **Then** la fenêtre le dit sans qu'on la recharge et nomme l'écran qu'il montre ; « Plus tard » ferme le guide.
6. **Given** un panneau qui s'est connecté, **When** on le voit pour la première fois, **Then** l'éditeur propose de lui donner un nom (« Panneau 1 » au départ), qui sert ensuite dans la liste. (Par défaut.)
7. **Given** la liste et les réglages d'un écran, **When** on les lit, **Then** ils disent « En ligne » avec le nom du panneau et « vu il y a 12 s », ou « Hors ligne depuis 2 h », ou « Aucun panneau » (ED-1, ED-5). Un panneau est « en ligne » s'il s'est signalé dans les deux dernières minutes. (Par défaut.)
8. **Given** plusieurs panneaux sur un même écran, **When** on lit l'état, **Then** il compte les panneaux (« 2 panneaux en ligne »).

---

### User Story 9 - Suggestions : l'écran propose, l'administrateur décide (Priority: P3)

Un écran ne bouge jamais tout seul. Quand quelque chose change dans la pièce (un appareil arrive, ne répond plus, quitte la pièce), l'éditeur le signale dans un panneau de suggestions, et c'est l'administrateur qui décide. Ses choix sont retenus.

**Why this priority**: C'est la contrepartie de « figé » (décidé) : sans suggestions, un appareil neuf n'arrive sur le mur que si l'administrateur y pense. Aucune autre histoire n'en dépend : un écran est déjà fiable sans elles.

**Independent Test**: Sur un écran d'exemple, ajouter une lumière dans la pièce, rendre un appareil injoignable, retirer un appareil de la pièce ; puis ajouter, ignorer, garder, retirer, et revenir sur les suggestions ignorées.

**Acceptance Scenarios**:

1. **Given** un appareil qui a rejoint la pièce sans être sur l'écran, **When** l'administrateur ouvre l'écran, **Then** une bannière dit « 2 suggestions pour cet écran » avec la nature de chacune, et « Voir » ouvre le panneau « Suggestions » ; le même compte figure sur la carte de la liste et dans « 2 suggestions en attente » (ED-3, ED-4, ED-1).
2. **Given** le panneau, **When** on le lit, **Then** il rappelle que l'écran ne change jamais tout seul, et chaque suggestion est une carte (ED-4).
3. **Given** un nouvel appareil, **When** on lit sa carte, **Then** elle dit quand il est arrivé (« il y a 2 jours »), où il irait et en quelle taille, et la place visée apparaît en pointillés dans l'aperçu ; trois actions : « Ajouter », « Autre taille », « Ignorer ».
4. **Given** « Ajouter », **When** elle est touchée, **Then** le carreau se pose à la place montrée, dans la taille montrée ; s'il n'y a plus de place, la fenêtre « page pleine » de l'histoire 2 s'ouvre.
5. **Given** « Autre taille », **When** elle est touchée, **Then** la suggestion passe à une autre taille qui tient, et l'aperçu suit.
6. **Given** un carreau dont l'appareil ne répond plus depuis plus de trois jours, **When** on lit sa carte, **Then** elle dit depuis combien de temps, que le carreau garde sa place, grisé, et propose « Retirer de la page » ou « Garder ». (Par défaut : trois jours.)
7. **Given** un carreau dont l'appareil a quitté la pièce ou a disparu de Home Assistant, **When** on lit sa carte, **Then** elle propose les mêmes deux choix.
8. **Given** « Ignorer » ou « Garder », **When** on la touche, **Then** la suggestion quitte le panneau et ne revient pas tant que la situation ne change pas : un appareil ignoré n'est plus proposé pour cet écran ; un appareil gardé n'est proposé de nouveau que s'il redevient joignable puis ne répond plus de nouveau.
9. **Given** « N suggestions ignorées », **When** on la touche, **Then** la liste revient, et chacune peut être reprise en compte.
10. **Given** une suggestion, **When** la situation se résout d'elle-même (l'appareil est placé à la main, il répond de nouveau), **Then** la suggestion disparaît sans rien décider.
11. **Given** un écran sans pièce, **When** on regarde ses suggestions, **Then** il n'a pas de suggestion de nouvel appareil, puisqu'il n'a pas de pièce à surveiller ; il garde celles de l'appareil injoignable ou disparu.
12. **Given** n'importe quelle situation, **When** elle change, **Then** aucun carreau n'est ajouté, déplacé, retiré ni redimensionné sans un geste de l'administrateur.

---

### User Story 10 - L'éditeur partout : téléphone, petite fenêtre, thème sombre (Priority: P3)

L'administrateur règle un écran depuis son téléphone, dans une petite fenêtre, ou dans le thème sombre de Home Assistant, avec les mêmes fonctions.

**Why this priority**: On ajuste souvent un écran en passant devant le panneau, téléphone en main. Rien d'autre n'en dépend.

**Independent Test**: Ouvrir l'éditeur dans une fenêtre de 390 px de large, puis de 800 px, puis avec le thème sombre de Home Assistant, et refaire un tour des histoires 1, 2 et 4.

**Acceptance Scenarios**:

1. **Given** un téléphone, **When** l'administrateur ouvre l'onglet, **Then** la liste des écrans montre des cartes empilées, avec le bouton « Nouvel écran » et « Brancher un panneau » ; un bouton ouvre le menu de Home Assistant (ED-14).
2. **Given** un écran ouvert sur téléphone, **When** il s'affiche, **Then** il montre le retour, le nom, l'indicateur d'enregistrement, les onglets de page, l'aperçu réduit à la largeur de l'écran, et une barre du bas : « Page », « Appareils » (avec leur nombre), « Suggestions » (avec leur nombre), « Réglages » (ED-15).
3. **Given** un carreau touché sur téléphone, **When** il est sélectionné, **Then** une feuille du bas montre son nom, sa taille (Petit, Moyen, Grand, avec la phrase qui dit ce que fait la taille) et « Retirer ».
4. **Given** un appui long sur un carreau, sur téléphone, **When** il se prolonge, **Then** le carreau se déplace, avec les mêmes règles que sur ordinateur ; le nom et l'icône se règlent dans la même feuille.
5. **Given** une fenêtre étroite d'ordinateur, **When** les trois colonnes ne tiennent plus, **Then** l'éditeur prend la disposition du téléphone. (Par défaut.)
6. **Given** Home Assistant en thème sombre, **When** l'éditeur s'ouvre, **Then** il est sombre, avec le même contraste de lecture que le clair, et l'interrupteur « Clair / Sombre » de l'aperçu continue de dire le mode de l'écran, pas celui de l'éditeur (ED-13).
7. **Given** un clavier ou un lecteur d'écran, **When** on déplace, redimensionne ou retire un carreau, **Then** chaque geste de glisser a une façon de faire sans glisser (sélectionner le carreau puis choisir la place, ou les flèches), et chaque commande a un nom lisible.
8. **Given** un appareil qui demande moins de mouvement, **When** un carreau se pose ou change de taille, **Then** rien ne s'anime.

---

### User Story 11 - L'écran comme appareil dans Home Assistant (Priority: P3)

Chaque écran apparaît aussi comme un appareil dans Home Assistant, avec trois entités que les automatisations peuvent lire : « Luminosité », « Veille » et « Page affichée ». Les réglages de l'écran le disent et proposent « Ouvrir l'appareil ».

**Why this priority**: Les maquettes ED-1 et ED-5 le montrent, mais `decisions.md` ne le dit pas, `AGENTS.md` pose le contraire par défaut (« Entités propres : aucune »), et la spécification 002 le rangeait « dehors ». C'est une décision à confirmer. Elle est en dernier, et elle peut sortir de cette fonction sans toucher aux dix autres histoires.

**Independent Test**: Créer un écran, voir l'appareil et ses trois entités dans Home Assistant, renommer l'écran, le supprimer.

**Acceptance Scenarios**:

1. **Given** un écran créé, **When** l'administrateur regarde Home Assistant, **Then** un appareil « Écran Salon » existe, avec trois entités.
2. **Given** les réglages d'un écran, **When** on les lit, **Then** un bloc « Appareil Home Assistant » nomme l'appareil et ses trois entités, avec « Ouvrir l'appareil ».
3. **Given** un écran renommé ou supprimé, **When** c'est fait, **Then** l'appareil suit : il change de nom, ou disparaît avec ses entités.
4. **Given** l'ajout de Zellige, **When** aucun écran n'existe, **Then** aucun appareil ni entité n'existe non plus (spécification 001, histoire 1).
5. **Given** les trois entités, **When** on lit ce que chacune fait, **Then** « Veille » dit si l'écran dort, « Page affichée » dit quelle page est montrée, « Luminosité » dit la luminosité de l'écran. **Hypothèse** : les maquettes ne donnent que les noms ; ce que chaque entité fait, et si une automatisation peut aussi les commander, se décide au plan. Une entité qu'un panneau ne sait pas commander reste en lecture seule.

### Edge Cases

- **Aucune pièce dans Home Assistant** : « Depuis une pièce » est grisé avec la raison ; « Écran vide » reste là.
- **Toutes les pièces ont déjà leur écran** : le choix de pièce le dit ; « Écran vide » et « Dupliquer » restent possibles.
- **Une pièce sans appareil de niveau 1** : elle est listée avec « 0 appareil » et ne peut pas être générée ; l'écran vide reste possible.
- **Plus de soixante places à remplir** (cinq pages de douze) : la génération s'arrête à cinq pages et le reste attend dans « Pas encore placés » ; la proposition le dit.
- **Pas d'historique de 30 jours** (installation neuve, appareils récents, historique coupé) : les tailles viennent de la forme du domaine seule (voir FR-019) ; la proposition le dit.
- **Un appareil supprimé de Home Assistant** alors que son carreau est sur un écran : le carreau reste, indiqué comme introuvable dans l'aperçu comme sur le mur ; l'éditeur le propose à la suppression (histoire 9).
- **Un appareil sur plusieurs écrans** : permis ; jamais deux fois sur le même écran, pages comprises.
- **Un nom d'écran déjà pris** ou vide ou de plus de 100 caractères : refusé, avec la raison.
- **Un enregistrement qui échoue** : l'indicateur dit « Non enregistré » avec « Réessayer » ; le geste n'est pas perdu tant que la fenêtre reste ouverte.
- **Connexion perdue pendant l'édition** : l'éditeur le dit, suspend l'enregistrement et ne garde rien pour plus tard ; il revient à l'état réel quand la connexion revient.
- **Deux administrateurs** : voir le scénario 13 de l'histoire 2. Le dernier à enregistrer est prévenu, il n'écrase pas en silence.
- **Un document d'écrans qui contient des carreaux illisibles** (taille que le domaine n'a pas, deux carreaux sur la même place) : le mur laisse leur place vide ; l'éditeur le dit une fois à l'ouverture (« 2 carreaux n'ont pas pu être lus ») au lieu de les perdre en silence au prochain enregistrement. (Par défaut.)
- **Un brouillon laissé ouvert** (« Retoucher d'abord ») n'existe que tant que la fenêtre reste ouverte ; la quitter demande une confirmation. (Par défaut.)
- **Un écran sans pièce** : pas d'ouvertures dans son en-tête, pas de « Tout éteindre », pas de suggestion de nouvel appareil.
- **La pièce d'un écran disparaît de Home Assistant** : l'écran reste, la pièce est indiquée comme introuvable ; ce qui en dépend (ouvertures, « Tout éteindre », suggestions) cesse de fonctionner, rien d'autre.
- **Les couleurs extrêmes** (presque blanc, presque noir) : permises, avec un avertissement et un aperçu des deux modes.
- **Zellige est rechargé** pendant que l'éditeur est ouvert : aucune erreur technique, l'éditeur revient seul.
- **Une longue liste d'appareils** (plusieurs centaines) : la recherche reste rapide et la liste ne fige pas la page.
- **Une installation sans accès à Internet** : l'éditeur s'affiche en entier, polices et icônes comprises.

## Requirements *(mandatory)*

### Functional Requirements

**Accès, droits et enregistrement**

- **FR-001**: L'éditeur DOIT être l'onglet « Zellige » de la barre latérale, visible et utilisable des seuls administrateurs. Un compte sans droits d'administrateur NE DOIT ni voir l'onglet, ni pouvoir écrire un écran ; le mur reste ouvert à tous les comptes. (Décidé)
- **FR-002**: Un geste dans l'éditeur NE DOIT jamais commander un appareil : l'aperçu montre l'état réel et ne l'actionne pas. (Par défaut)
- **FR-003**: Chaque changement DOIT s'enregistrer tout de suite, sans bouton, avec un indicateur à trois états (en cours, « Enregistré », « Non enregistré » avec « Réessayer »). La génération depuis une pièce est la seule étape à valider. (Décidé, maquettes ED-3 à ED-9)
- **FR-004**: Un geste composé (déplacement, échange, changement de page) DOIT s'enregistrer d'un bloc : un panneau ne montre jamais une moitié de geste.
- **FR-005**: Le mur DOIT suivre un changement enregistré sans rechargement, en moins de 2 secondes (spécification 002, FR-029).
- **FR-006**: Un écran NE DOIT JAMAIS changer sans un geste de l'administrateur : ni à l'arrivée, au départ ou à la disparition d'un appareil, ni à une régénération non validée. Seules des suggestions apparaissent. (Décidé, constitution, principe II)
- **FR-007**: Si un écran a été changé ailleurs, l'éditeur DOIT le dire avant d'enregistrer et proposer de recharger, sans écraser en silence.
- **FR-008**: Connexion perdue, l'éditeur DOIT le dire, suspendre l'enregistrement, ne garder aucun geste pour plus tard, et revenir seul à l'état réel.

**Liste des écrans**

- **FR-009**: La liste DOIT montrer chaque écran en carte : aperçu de sa première page dans son mode, nom, état de son panneau, mode, nombre de pages avec la page « Maison », suggestions ou « Rien à signaler », « Modifier » (ED-1, ED-14). (Décidé, maquettes)
- **FR-010**: La liste DOIT dire le nombre d'écrans et de suggestions en attente, et offrir un filtre « Tous » et « Avec suggestions ». (Décidé, maquette ED-1)
- **FR-011**: Sans écran, la liste DOIT montrer l'état vide avec « Créer mon premier écran » et ses trois étapes (ED-11). (Décidé, maquette)
- **FR-012**: La liste DOIT offrir « Nouvel écran », « Brancher un panneau » et « Réglages » (de l'installation).

**Créer, régénérer, dupliquer, supprimer**

- **FR-013**: « Nouvel écran » DOIT offrir « Depuis une pièce » et « Écran vide ». Depuis une pièce, il liste les pièces sans écran avec leur nombre d'appareils, nomme celles qui ont déjà le leur, propose le mode (clair, sombre, automatique, automatique par défaut) et annonce ce qui sera placé. (Décidé, maquette ED-2, sans le choix de thème)
- **FR-014**: Un écran vide DOIT demander un nom et, au besoin, une pièce. Le nom d'un écran est unique, de 1 à 100 caractères. (Par défaut)
- **FR-015**: La génération DOIT placer les appareils de niveau 1 de la règle 7 de [domaines.md](../../docs/produit/domaines.md) (l'entité principale de chaque appareil, sans catégorie et non masquée), plus les scènes et les actions rattachées à la pièce, plus « Tout éteindre » quand la pièce a une lumière, et régler l'en-tête avec les capteurs de la pièce. Les scènes et actions sans pièce ne sont pas générées. (Décidé pour le niveau 1 ; Par défaut pour le rattachement des scènes, que `domaines.md` laissait ouvert)
- **FR-016**: Toute pièce générée DOIT passer par une proposition : les pages en aperçu, la manière dont les tailles sont choisies, une raison par carreau, et trois choix, « Annuler », « Retoucher d'abord », « Valider ». Rien n'est enregistré ni visible d'un panneau avant « Valider ». (Décidé, maquette ED-8 ; `decisions.md` le tenait pour une hypothèse)
- **FR-017**: « Retoucher d'abord » DOIT ouvrir l'éditeur sur la proposition comme sur un brouillon, qui n'existe que tant que la fenêtre reste ouverte. (Par défaut)
- **FR-018**: La génération DOIT répartir les appareils sur de une à cinq pages de douze places ; ce qui ne tient pas reste dans « Pas encore placés ». Un appareil injoignable est placé, grisé.
- **FR-019**: Les tailles proposées DOIVENT suivre l'usage des 30 derniers jours : grand pour ce qui se règle souvent (intensité, volet, consigne), moyen pour ce dont on lit l'état d'un coup d'œil, petit pour ce qui s'allume, s'éteint ou se lance ; dans chaque page, les plus utilisés passent en premier. Sans historique, la taille vient de la forme du domaine. Une page générée ne compte jamais plus de deux grands carreaux. (Décidé, maquette ED-8 ; `decisions.md` le tenait pour une hypothèse ; le plafond de deux grands carreaux est Par défaut)
- **FR-020**: « Régénérer depuis la pièce » DOIT montrer d'abord la proposition, remplacer, une fois validée, le contenu des pages de l'écran, et ne rien changer d'autre : ni le nom, la pièce, le mode, la veille, l'en-tête, ni la page « Maison ». (Décidé, maquette ED-12 pour les pages et la page « Maison » ; le reste est Par défaut)
- **FR-021**: « Dupliquer l'écran » DOIT créer une copie sous un nom unique, sans panneau branché. (Par défaut)
- **FR-022**: « Supprimer l'écran » DOIT demander une confirmation qui dit ce qui est perdu et ce qui ne l'est pas, retirer en même temps ses carreaux de la page « Maison » et laisser les panneaux qui le montraient revenir à l'écran d'attente. (Décidé, maquette ED-12, avec la correction sur la page « Maison »)

**La grille**

- **FR-023**: L'écran ouvert DOIT montrer la liste des appareils de la pièce (« Sur cette page », « Sur une autre page », « Pas encore placés », avec leur nombre, une recherche et le repère « Nouveau »), l'aperçu et les réglages du carreau choisi. (Décidé, maquette ED-3)
- **FR-024**: L'aperçu DOIT être en taille réelle (480 × 480 px), identique à ce que le mur dessine, avec l'état réel des appareils, un interrupteur « Clair / Sombre » qui ne change pas le mode de l'écran, et les points de pages. En mode automatique, il part sur le mode du moment. (Décidé, maquette ED-3)
- **FR-025**: Les réglages d'un carreau DOIVENT offrir : nom affiché (vide = nom de Home Assistant), taille, icône, « Retirer de la page ». Seules les tailles que le domaine permet sont proposées (la table des domaines est celle du mur), avec ce que chacune fait. (Décidé, maquette ED-3, et `domaines.md`)
- **FR-026**: Une taille NE DOIT PAS pouvoir être choisie si les places voisines ne sont pas libres ; elle est grisée avec la raison, et rien ne se déplace pour lui faire de la place. (Par défaut)
- **FR-027**: Un déplacement DOIT suivre ces quatre cas : place libre, il s'y pose ; carreau de même taille, ils échangent ; carreau d'une autre taille, refusé ; onglet d'une autre page, il y passe s'il y reste de la place. Les autres carreaux ne se réorganisent jamais tout seuls. (Décidé, maquette ED-6 ; `decisions.md` en tenait deux pour une hypothèse)
- **FR-028**: Ajouter un appareil DOIT le poser à la première place libre, dans la taille proposée ; sans place libre, l'éditeur DOIT ouvrir la fenêtre « page pleine » et ses trois choix : une autre page, la même page en réduisant un carreau, une nouvelle page. (Décidé, maquette ED-7)
- **FR-029**: « Retirer de la page » DOIT remettre l'appareil dans « Pas encore placés » et permettre d'annuler pendant 10 secondes. (Par défaut pour l'annulation)
- **FR-030**: Un appareil NE DOIT être posé qu'une fois par écran. (Par défaut)
- **FR-031**: Le sélecteur d'icône DOIT proposer les icônes du style choisi, avec une recherche, l'icône de départ de l'appareil indiquée, et « Annuler » / « Choisir » (ED-12). Une icône choisie reste valable si le style change ; à défaut d'équivalent, le mur montre celle de Zellige. (Décidé, maquette ED-12)
- **FR-032**: L'éditeur NE DOIT proposer que les domaines qui ont un carreau et leurs tailles ; la règle 7 de `domaines.md` fixe les trois niveaux : généré, à la main, jamais. (Décidé)
- **FR-033**: « Scène ou action » DOIT lister, en deux onglets, les scènes et les actions (les scripts, et « Tout éteindre » quand il a un sens), chacune avec son nom, sa pièce et « + », ce qui est déjà sur l'écran étant marqué. (Décidé, maquette ED-12)
- **FR-034**: « Appareils d'autres pièces » DOIT permettre de chercher et d'ajouter les appareils des niveaux 1 et 2, jamais ceux du niveau 3.
- **FR-035**: « Tout éteindre » DOIT être un petit carreau qui n'a de sens qu'avec une pièce, ou sur la page « Maison » ; l'éditeur DOIT dire, dans ses réglages, ce qu'il éteint (spécification 002, FR-015).

**Pages et page « Maison »**

- **FR-036**: Un écran DOIT avoir de une à cinq pages ; « + Page » ajoute, la suppression d'une page qui porte des carreaux demande une confirmation, la dernière page ne se supprime pas, les onglets se réordonnent. (Décidé pour les cinq pages ; le reste Par défaut)
- **FR-037**: L'onglet « Maison » DOIT montrer la liste « Pièces et scènes » (« Sur cette page », « Masquée sur cet écran », « Pas encore placées »), poser des pièces (petit ou moyen), des scènes, des actions et « Tout éteindre », et choisir la météo de son en-tête. Elle n'a qu'une page de douze places : pleine, l'ajout est refusé. (Décidé, maquette ED-9 ; le refus est Par défaut)
- **FR-038**: Seules les pièces qui ont un écran DOIVENT pouvoir être posées sur la page « Maison » ; les autres sont signalées « Sans écran » avec un raccourci pour créer leur écran. (Par défaut)
- **FR-039**: La page « Maison » DOIT pouvoir être « Commune » (choix de départ ; ce qu'on y change change aussi celle des autres écrans, avec la liste « Affichée sur ») ou « Propre à cet écran » (copie de la commune au départ, indépendante ensuite). Repasser à « Commune » demande une confirmation. (Décidé, maquette ED-9 ; `decisions.md` renvoyait ce choix à l'éditeur)

**Réglages d'un écran**

- **FR-040**: Les réglages d'un écran DOIVENT offrir : nom, pièce, mode (clair, sombre, automatique), délai de veille (30 s, 1 min, 5 min, « Jamais »), « Rappeler les lumières allumées », les mesures de l'en-tête (température, humidité, troisième mesure). Il n'y a pas de choix de thème. (Décidé, maquette ED-5 et `decisions.md`)
- **FR-041**: Un délai de veille déjà enregistré qui n'est pas l'un des quatre choix DOIT être montré tel quel, comme « Personnalisé », sans être changé. (Par défaut)
- **FR-042**: Les mesures de l'en-tête NE DOIVENT jamais proposer une batterie, un signal, un problème ni une énergie cumulée (spécification 002, FR-018).

**Réglages de l'installation**

- **FR-043**: Les réglages de l'installation DOIVENT offrir la couleur de Citron (une liste, ou une couleur libre ; le jaune de départ) et le style d'icônes (« Zellige » de départ, ou « Home Assistant »). Ils valent pour tous les écrans. (Décidé le 2026-12-21 ; aucune maquette ; la liste de couleurs reste **Ouverte**)
- **FR-044**: La couleur choisie DOIT s'aperçevoir sur un écran d'exemple, en clair et en sombre, avant d'être gardée ; le texte posé dessus DOIT être noir ou blanc, avec au moins 4,5 pour 1 de contraste (spécification 002, FR-033). Une couleur qui se distingue mal du fond reste permise, avec un avertissement.
- **FR-045**: Un changement de couleur ou de style DOIT toucher tous les panneaux ouverts sans rechargement. L'éditeur DOIT offrir de revenir à la couleur et au style d'origine.

**Panneaux**

- **FR-046**: « Brancher un panneau » DOIT guider en quatre étapes : le compte, l'écran à afficher, l'adresse du mur à copier, l'attente du panneau. L'éditeur NE DOIT PAS créer de compte ; il dit seulement si un compte sans droits d'administrateur existe. (Décidé, maquette ED-10, avec l'adresse unique du mur ; Par défaut pour le compte)
- **FR-047**: La liste et les réglages DOIVENT dire si un panneau montre l'écran : « En ligne » (signalé dans les deux dernières minutes), « Hors ligne depuis … », ou « Aucun panneau », avec le nom du panneau et le nombre de panneaux quand il y en a plusieurs. (Décidé, maquettes ED-1, ED-5 ; seuil Par défaut)
- **FR-048**: Un panneau qui se connecte pour la première fois DOIT pouvoir recevoir un nom (« Panneau 1 » au départ). (Par défaut)

**Suggestions**

- **FR-049**: L'éditeur DOIT signaler, par des suggestions, un appareil arrivé dans la pièce et absent de l'écran, un carreau dont l'appareil ne répond plus depuis plus de trois jours, et un carreau dont l'appareil a quitté la pièce ou a disparu. (Décidé, maquette ED-4 pour les deux premières ; la troisième est Par défaut)
- **FR-050**: Une suggestion NE DOIT JAMAIS s'appliquer d'elle-même. Une suggestion de nouvel appareil DOIT proposer « Ajouter », « Autre taille », « Ignorer » ; une suggestion d'appareil injoignable ou parti DOIT proposer « Retirer de la page » ou « Garder ». (Décidé, maquette ED-4)
- **FR-051**: L'éditeur DOIT retenir « Ignorer » et « Garder » : la suggestion ne revient pas tant que la situation ne change pas, et reste consultable sous « suggestions ignorées ». (Par défaut)
- **FR-052**: Une suggestion DOIT disparaître quand la situation se résout, et son compte DOIT figurer sur la bannière de l'écran, dans la barre du téléphone et sur la carte de la liste.

**Un appareil par écran**

- **FR-053**: Chaque écran DOIT apparaître comme un appareil dans Home Assistant, avec trois entités, « Luminosité », « Veille » et « Page affichée », renommé ou supprimé avec l'écran, et sans aucun appareil quand il n'y a aucun écran. Les réglages de l'écran DOIVENT le montrer, avec « Ouvrir l'appareil ». (Décidé, maquettes ED-1 et ED-5, mais **à confirmer** : cela change un Par défaut d'`AGENTS.md` et le « dehors » de la spécification 002 ; le contenu de chaque entité est une **Hypothèse**)

**Partout**

- **FR-054**: L'éditeur DOIT s'utiliser sur téléphone et dans une fenêtre étroite avec les mêmes fonctions : cartes empilées, barre du bas, feuille du carreau, un appui long qui déplace. (Décidé, maquettes ED-14, ED-15 ; la largeur de bascule est Par défaut)
- **FR-055**: L'éditeur DOIT être clair ou sombre comme Home Assistant l'est pour le compte connecté, avec un contraste de lecture d'au moins 4,5 pour 1 dans les deux cas. (Décidé, maquette ED-13)
- **FR-056**: Chaque geste de glisser DOIT avoir une façon de faire sans glisser ; chaque commande DOIT avoir un nom et un état lisibles par un lecteur d'écran, et une zone de toucher d'au moins 44 px de côté sur téléphone ; les animations DOIVENT se couper quand l'appareil demande moins de mouvement. (Constitution, principes III et IV) *Modifié le 2026-12-23 : le bouton « Déplacer vers… » du réglage d'une case est retiré (spécification 007, FR-020). Le déplacement d'une case garde la touche M sans glisser ; au téléphone sans clavier, il se fait par appui long et glissé.*
- **FR-057**: Les textes de l'éditeur DOIVENT exister en anglais et en français, suivre la langue du compte, avec l'anglais pour toute autre langue ; les nombres, unités et noms d'appareils DOIVENT être ceux que Home Assistant affiche. Aucun message technique NE DOIT apparaître.
- **FR-058**: L'éditeur NE DOIT rien charger depuis Internet : polices et icônes sont livrées avec l'intégration. Son poids DOIT avoir un budget, vérifié en intégration continue (constitution, principe IV).
- **FR-059**: Les écrans, la page « Maison » et les réglages DOIVENT être gardés dans Home Assistant, survivre aux redémarrages et aux mises à jour, et disparaître quand Zellige est supprimé (spécification 002, FR-028). L'éditeur DOIT ouvrir et modifier tout écran que le mur sait lire, y compris les écrans d'exemple, sans rien perdre de ce qu'il ne montre pas.
- **FR-060**: Le dépôt DOIT fournir de quoi essayer l'éditeur dans un Home Assistant de développement : des pièces, des appareils de démonstration pour les 33 domaines, et des écrans d'exemple (spécification 002, FR-030).

### Key Entities

- **Écran** : ce que le mur montre. Un nom unique, une pièce (ou aucune), un mode, un délai de veille, un rappel des lumières, trois mesures d'en-tête, de une à cinq pages, et au besoin sa propre page « Maison ». Ce que l'éditeur ajoute à l'écran de la spécification 002 : le rappel des lumières, la page « Maison » propre.
- **Page** et **carreau** : comme dans la spécification 002 (une grille de 4 × 3 places ; une place, une taille, un appareil ou une pièce ou « Tout éteindre », un nom et une icône au choix).
- **Page « Maison »** : commune à tous les écrans, ou propre à un écran.
- **Réglages de l'installation** : la couleur de Citron et le style d'icônes, pour toute l'installation.
- **Proposition** : la génération d'un écran depuis une pièce, avec une raison par taille, avant qu'on la valide.
- **Brouillon** : une proposition retouchée, qui n'existe que tant que la fenêtre est ouverte.
- **Suggestion** : une situation que l'éditeur signale sur un écran (appareil arrivé, injoignable, parti) et ce que l'administrateur en a fait (ajouté, ignoré, gardé, retiré).
- **Panneau** : l'appareil au mur, avec un nom, l'écran qu'il montre et l'heure à laquelle il s'est signalé.
- **Appareil d'écran** : l'appareil que Home Assistant montre pour un écran, avec trois entités.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Une personne qui n'a jamais vu l'éditeur crée l'écran d'une pièce et le voit sur le mur en moins de 3 minutes, sans explication.
- **SC-002**: La proposition d'une pièce de douze appareils s'affiche en moins de 3 secondes, sur un ordinateur de développement.
- **SC-003**: Un changement fait dans l'éditeur est enregistré en moins d'une seconde et visible sur le mur en moins de 2 secondes.
- **SC-004**: Dans 100 % des essais, aucun écran ne change sans un geste de l'administrateur : un appareil ajouté, retiré ou injoignable ne déplace ni n'enlève aucun carreau.
- **SC-005**: Dans 100 % des essais, rien dans l'éditeur ne commande un appareil : un appui sur un carreau, une jauge ou un rond d'icône de l'aperçu ne fait que sélectionner.
- **SC-006**: Dans 100 % des essais, un compte sans droits d'administrateur ne voit pas l'onglet et ne peut rien écrire.
- **SC-007**: Les 33 domaines peuvent être posés à chacune de leurs tailles permises et à aucune autre ; deux carreaux ne se recouvrent jamais, un carreau ne sort jamais de la grille.
- **SC-008**: Après la fermeture de l'éditeur et un redémarrage de Home Assistant, chaque écran, chaque réglage et chaque choix « Ignorer » sont retrouvés à l'identique.
- **SC-009**: Ce que montre l'aperçu et ce que montre le mur pour le même écran, dans le même mode, sont identiques à l'œil sur les 33 domaines.
- **SC-010**: Les tâches des histoires 1, 2 et 4 se font sur une largeur de 360 px, au doigt, sans défilement horizontal.
- **SC-011**: Aucun texte de l'éditeur n'est tronqué ou illisible en français comme en anglais, en clair comme en sombre, avec un contraste d'au moins 4,5 pour 1.
- **SC-012**: Aucune requête vers Internet n'est envoyée à l'ouverture ni pendant l'usage ; aucun identifiant de texte brut ni message technique n'apparaît.
- **SC-013**: L'éditeur s'ouvre en moins de 3 secondes avec vingt écrans et cinq cents appareils, sur un ordinateur de développement ; la mesure sur un téléphone reste à prendre.
- **SC-014**: Chacune des quinze maquettes est couverte par au moins une histoire et une exigence ([maquettes.md](./maquettes.md)).

## Assumptions

- **Le socle et le mur sont là.** L'onglet vide vient de [001-foundation](../001-foundation/spec.md) ; le mur, ses écrans d'exemple et ses commandes de lecture et d'écriture viennent de [002-wall-display](../002-wall-display/spec.md).
- **Les hypothèses de l'éditeur dans `decisions.md` sont reprises.** Elles viennent du premier jet des maquettes, que le mainteneur a validées ; la section « L'éditeur » de `decisions.md` est passée en « Décidé » le 2026-12-22, dans la pull request du plan.
- **Le mot « appareil ».** Dans l'éditeur, un appareil est ce que le mur montre en un carreau : l'entité principale d'un appareil de Home Assistant, ou une entité ajoutée à la main.
- **Pas de limite d'écrans.** L'éditeur n'en pose aucune ; la liste reste fluide jusqu'à au moins vingt écrans et n'est pas paginée.
- **Les comptes ne sont pas l'affaire de l'éditeur.** Le mur est ouvert à tous les comptes ; l'éditeur n'en crée ni n'en change aucun.
- **Le plan règle la technique.** Bibliothèque, mode de chargement de l'éditeur, composants de Home Assistant, stockage, nouveaux contrats : voir « Pour le plan ». Aucune dépendance nouvelle n'est supposée ; s'il en faut une, le plan la demande au mainteneur.
- **Les couleurs de la liste ne sont pas choisies.** C'est un point ouvert de `decisions.md`. La liste d'environ huit couleurs, avec le jaune en premier, se choisit avec le mainteneur ; l'histoire 6 ne l'attend pas pour être codée.
- **L'icône d'une pièce sur la page « Maison »** vient de la pièce ; le choix de l'icône se fait comme pour tout carreau.
- **Aucun panneau de test.** L'essai d'un geste de glisser au doigt, le poids sur un téléphone et le rendu autour du mur attendent un vrai panneau (constitution, principe V).
- **Mots à l'écran.** Les libellés sont ceux des maquettes tant que le mainteneur n'en choisit pas d'autres ; ils vivent dans les fichiers de traduction.

### Valeurs par défaut que le mainteneur peut changer

| Sujet | Valeur posée | Raison |
| --- | --- | --- |
| « Voir sur le panneau » | Ouvre le mur sur cet écran, dans une nouvelle fenêtre | La maquette ne dit pas si c'est un panneau réel ; ceci ne touche à aucun panneau |
| Scènes et actions sans pièce | Jamais générées, à ajouter à la main | `domaines.md` laisse le rattachement ouvert ; c'est la règle sans devinette |
| « Tout éteindre » | Ajouté à la génération si la pièce a une lumière | Les maquettes le montrent sur les écrans générés |
| Plafond de grands carreaux | Deux par page générée | Les maquettes en montrent un ou deux ; au-delà, la page n'a plus rien à lire d'un coup d'œil |
| Duplication | « Nom (copie) », sans panneau, nom unique | Absente des maquettes ; la plus simple |
| Suppression d'une page | Confirmation si elle a des carreaux ; la dernière reste | Absente des maquettes ; évite de perdre un travail |
| Réordonner les pages | Glisser les onglets | Absent des maquettes ; manque sinon |
| Annulation | 10 secondes après « Retirer de la page » | Autoenregistrement : sans annulation un retrait est immédiat |
| Suggestion « injoignable » | Au bout de trois jours | La maquette dit « 3 jours » comme exemple |
| Suggestion « parti » | Ajoutée aux deux de la maquette | `decisions.md` et ED-8 disent « rejoint ou quitte la pièce » |
| « Ignorer », « Garder » | Retenus : la suggestion ne revient pas tant que la situation ne change pas | Les maquettes montrent « Ignorer » et « suggestions ignorées » ; aucune source ne décrit ce que l'éditeur retient |
| Panneau « en ligne » | S'il s'est signalé dans les deux dernières minutes | Les maquettes disent « vu il y a 12 s » sans donner de seuil |
| Nom d'un panneau | Proposé « Panneau 1 », renommable | Les maquettes nomment les panneaux sans dire comment |
| Compte du panneau | Information seulement, aucun compte créé | Créer des comptes dépasse l'éditeur |
| Fenêtre étroite | Disposition du téléphone | Aucune maquette entre téléphone et ordinateur |
| Délai de veille inhabituel | Montré « Personnalisé » et gardé | Pas de perte de données |
| Pièce sans écran sur la page « Maison » | Non posable, avec un raccourci pour créer l'écran | Le mur ne montre que des écrans qui existent |
| Retour à « Commune » | Confirmation, la page propre est perdue | Éviter de perdre un travail |
| Carreaux illisibles à l'ouverture | Signalés une fois | Éviter de les perdre en silence |
| Page « Maison » pleine | Ajout refusé, sans autre page à proposer | Elle n'a qu'une page (données du mur) |
| Régénérer | Ne remplace que le contenu des pages | ED-12 ne parle que des pages ; le reste de l'écran reste à lui |
| Pas de limite d'écrans | Fluide jusqu'à vingt au moins, liste sans pagination | Aucun chiffre dans les sources |

### Écarts entre les maquettes et les décisions écrites

| Sujet | La maquette montre | La décision écrite dit | Retenu ici |
| --- | --- | --- | --- |
| Thème | Un choix Citron ou Lin (ED-1, ED-2, ED-5, ED-14) | Un seul thème, Citron ; Lin est abandonné (`decisions.md`, 2026-12-21) | La décision : aucun choix de thème |
| Adresse | Une adresse par écran (ED-5, ED-10) | Une adresse pour le mur, le panneau retient son écran (`AGENTS.md`, `contracts/wall.md`) | La décision : l'adresse du mur |
| Compte | Un compte « panneaux » avec « Changer » (ED-5, ED-10) | Le mur est ouvert à tous les comptes, sans compte propre à Zellige | La décision ; le guide ne fait que renseigner |
| Appareil | Un appareil par écran avec trois entités (ED-1, ED-5) | « Entités propres : aucune » (Par défaut, `AGENTS.md`) ; hors de la spécification 002 | La maquette (histoire 11), à confirmer |
| Page « Maison » propre à un écran | Au choix, « Commune » ou « Propre à cet écran » (ED-9) | « Une page propre … se décidera avec l'éditeur » | La maquette |
| Nom de l'onglet | « Écrans » dans la barre latérale (toutes) | « Zellige » (socle) | La décision : « Zellige » |
| Pièces sur la page « Maison » | Des pièces sans écran (Bureau, Entrée) posées sur la page (ED-9), alors que ED-2 dit qu'elles n'ont pas d'écran | Le mur ne montre que des écrans qui existent | La décision ; la maquette n'est qu'un exemple incohérent |
| Suppression d'un écran | « La page Maison n'est pas touchée » (ED-12) | Un carreau de pièce pointe vers un écran qui doit exister | Les carreaux concernés sont retirés avec lui |
| Rappel des lumières | Un réglage de l'écran (ED-5) | Toujours affiché (spécification 002, histoire 9) | La maquette |
| Suggestions | Dans l'éditeur (ED-3, ED-4, ED-15) | Une fonction à part, la troisième, dans `AGENTS.md` | Ici, en P3 ; elles peuvent sortir sans toucher au reste |
| Troisième mesure d'en-tête | Absente de ED-5 | « Choix dans l'éditeur » (`domaines.md`) | La décision |
| Réglages de l'installation | Absents des quinze maquettes | Décidés avec l'éditeur (`decisions.md`) | La décision ; maquette à dessiner |

## Pour le plan

Rien de ce qui suit ne se tranche dans cette spécification. Le plan s'y attaque ; chaque point dit ce qu'il doit respecter.

1. **Composants de Home Assistant dans l'éditeur** (question 14 des questions ouvertes) : sélecteur d'appareil et d'icône. Respecter B-22 et B-23 ; si la réponse est de les refaire, le budget de poids de l'éditeur s'en ressent.
2. **Module ou iframe pour l'éditeur** et **bibliothèque de l'interface** : `AGENTS.md` renvoie ces deux choix à la spécification de l'éditeur ; celle-ci les laisse au plan, qui les décide avec le mainteneur. Un seul espace de travail npm, un paquet partagé avec le mur (types, commandes, thème, table des domaines, icônes) ; le dessin de l'aperçu DOIT venir du même code que le mur (principe III).
3. **Stockage** : le document des écrans passe de la version 1.1 à une version suivante pour porter le rappel des lumières, la page « Maison » propre, les suggestions retenues et la présence des panneaux ; migration versionnée testée avec des données de la version 1.1 (principe VI). Les brouillons n'y entrent pas.
4. **Contrats du mur** : les cinq changements de la section « Ce que le mur lit déjà ». Un panneau ne se recharge qu'en veille après une mise à jour (spécification 002) : un mur de l'ancienne version doit pouvoir lire un document enrichi, donc chaque ajout est facultatif et a une valeur par défaut.
5. **Commandes nouvelles** : la lecture des pièces, appareils, entités et comptes avec leurs catégories et leur visibilité (réservée aux administrateurs, A-23) ; la présence des panneaux ; l'écriture partielle ou par comparaison de version, pour que deux administrateurs ne s'écrasent pas (la commande d'écriture actuelle remplace tout le document). Leurs noms deviennent définitifs (principe VI) : à lister dans des contrats, comme au mur.
6. **Usage des 30 derniers jours** : d'où il vient (historique de Home Assistant), son coût, et le repli sans historique.
7. **Présence d'un panneau** : comment un panneau se signale sans compte d'administrateur, sans rien écrire que ce signal, et sans donnée personnelle.
8. **Entités d'écran** (histoire 11) : amender, dans la même pull request, la ligne « Entités propres » d'`AGENTS.md` si le mainteneur confirme ; ce que fait chaque entité, ce qu'un navigateur peut honorer ou pas (la luminosité d'un panneau n'est pas toujours réglable depuis une page web).
9. **Glisser au doigt et au clavier** : le glisser de carreaux doit marcher au toucher et sans glisser, et ne pas entrer en conflit avec le défilement de la page (FR-056).
10. **Mode sombre de Home Assistant** : la source de cette information est en partie non documentée (`hass.themes.darkMode`) : un seul module, avec un repli (règles « Non documenté » d'`AGENTS.md`).
11. **Poids et navigateurs** : un budget pour l'éditeur, vérifié en intégration continue (200 ko compressés dont 100 ko de code par surface est le budget du mur) ; la cible de navigateurs de l'éditeur, qui n'est ouvert que par des administrateurs, se décide au plan (la cible actuelle du socle remonte à 2018).
12. **Vérification** : un Home Assistant de développement qui montre pour de vrai l'éditeur et le mur côte à côte (constitution, principe V) ; les tests passent par les interfaces de Home Assistant.
13. **Constitution** : le plan passe chaque principe en revue ; aucun amendement n'est supposé.
14. **Dépendances** : aucune nouvelle n'est supposée ; toute dépendance se demande d'abord au mainteneur.
