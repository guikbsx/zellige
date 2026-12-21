# Feature Specification: Socle de Zellige Dashboard

**Feature Branch**: `001-foundation`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description: "Le socle de Zellige Dashboard, première fonction du projet. Il pose tout ce dont les fonctions suivantes (affichage mural, thèmes, éditeur, suggestions) auront besoin, sans rien afficher d'utile encore : le squelette de l'intégration dans custom_components/zellige/ ; un flux de configuration (une seule entrée, rien dans configuration.yaml) ; un panneau vide, ouvert depuis la barre latérale de Home Assistant, en anglais et en français, qui disparaît quand on décharge ou supprime l'intégration ; l'outillage de développement pour le backend Python et pour l'interface ; l'intégration continue avec hassfest, l'action HACS sans contrôle ignoré, Ruff, les tests, et un budget de poids pour le paquet de l'interface. Hors périmètre : aucun écran, aucun carreau, aucun thème, aucun stockage d'écrans, aucune commande d'édition. La question ouverte 1 est tranchée. Les questions ouvertes 2 à 7 se décident avant le plan : la spécification ne les décide pas et ne doit pas en dépendre."

## User Scenarios & Testing *(mandatory)*

Le socle ne montre encore aucun écran mural. Il livre une intégration qu'on peut ajouter à Home Assistant, un onglet vide, et ce qui permet de construire et de vérifier les fonctions suivantes : l'affichage mural, les thèmes, l'éditeur, les suggestions.

Trois personnes s'en servent :

- **l'administrateur**, qui ajoute Zellige à son Home Assistant ;
- **le mainteneur**, qui relit et fusionne les changements ;
- **le contributeur**, une personne ou un agent qui propose un changement au dépôt.

### User Story 1 - Ajouter Zellige et ouvrir son onglet (Priority: P1)

L'administrateur d'un Home Assistant où les fichiers de Zellige sont présents ajoute Zellige depuis la page des intégrations. Il n'a rien à saisir et aucun fichier à modifier. Une entrée « Zellige » apparaît dans la barre latérale. Elle ouvre un panneau qui dit, dans sa langue, que Zellige est installé et qu'il n'y a pas encore d'écran.

**Why this priority**: C'est la plus petite tranche qui prouve la chaîne entière : l'intégration se charge, se configure, sert son interface et l'affiche. Toutes les fonctions suivantes s'y accrochent.

**Independent Test**: Dans un Home Assistant de développement, ajouter l'intégration, ouvrir l'onglet, puis changer la langue du profil.

**Acceptance Scenarios**:

1. **Given** un Home Assistant où Zellige est présent mais pas encore ajouté, **When** l'administrateur l'ajoute depuis la page des intégrations, **Then** l'ajout se termine en une seule étape de confirmation, sans champ à remplir, Zellige figure parmi les intégrations configurées, et aucune entité ni aucun appareil n'a été créé.
2. **Given** Zellige ajouté, **When** l'administrateur regarde la barre latérale, **Then** une entrée « Zellige » y figure avec son icône, sans redémarrage de Home Assistant.
3. **Given** l'entrée visible, **When** l'administrateur l'ouvre, **Then** le panneau affiche en moins de 2 secondes que Zellige est installé et qu'aucun écran n'existe encore.
4. **Given** un profil réglé en français, puis en anglais, puis dans une troisième langue, **When** l'administrateur ouvre l'ajout de l'intégration et le panneau, **Then** les textes sont en français, puis en anglais, puis en anglais.
5. **Given** Zellige déjà ajouté, **When** l'administrateur tente de l'ajouter une seconde fois, **Then** Home Assistant refuse avec un message clair et il n'y a toujours qu'une seule entrée.
6. **Given** un Home Assistant sans accès à Internet, **When** l'administrateur ouvre le panneau, **Then** le panneau s'affiche en entier.
7. **Given** Zellige ajouté, **When** Home Assistant redémarre, **Then** l'entrée et le panneau sont de retour sans aucune action.
8. **Given** Home Assistant en mode clair, puis en mode sombre, **When** l'administrateur ouvre le panneau, **Then** le texte garde un contraste d'au moins 4,5 pour 1 avec son fond dans les deux modes.

---

### User Story 2 - Chaque changement est vérifié avant d'entrer (Priority: P1)

Un contributeur propose un changement par une pull request. Sans rien demander à personne, il voit en quelques minutes si son changement respecte les règles du projet : la validation de Home Assistant (hassfest), la validation HACS, le style du code, les tests du backend et leur couverture, les vérifications et la construction de l'interface, le budget de poids. Tant qu'un contrôle échoue, le changement ne peut pas être fusionné.

**Why this priority**: Personne chez Home Assistant ne relit une intégration personnalisée : les contrôles sont les seuls relecteurs (constitution, principe V). Le socle lui-même doit entrer sous ces contrôles, et chaque fonction suivante en dépend.

**Independent Test**: Ouvrir une pull request saine et constater que tout est vert. Ouvrir ensuite une pull request par contrôle, qui le casse volontairement, et constater l'échec et le refus de fusion.

**Acceptance Scenarios**:

1. **Given** une pull request saine, **When** les contrôles ont fini, **Then** chacun annonce un succès, en moins de 10 minutes au total.
2. **Given** une pull request qui casse une seule chose (un manifeste invalide, un texte absent en français, du code mal mis en forme, un test en échec, une couverture sous le seuil, une interface qui ne se construit pas, un paquet au-dessus du budget), **When** les contrôles ont fini, **Then** le contrôle concerné échoue avec un message qui nomme le problème, et la fusion est refusée.
3. **Given** un dépôt sans aucun changement, **When** une journée passe, **Then** la validation de Home Assistant et la validation HACS ont tourné quand même, et un échec est visible du mainteneur.
4. **Given** la validation HACS, **When** elle tourne, **Then** aucun de ses contrôles n'est ignoré.

---

### User Story 3 - Retirer ou recharger Zellige sans laisser de trace (Priority: P2)

L'administrateur recharge, désactive ou supprime Zellige depuis la page des intégrations. L'entrée quitte la barre latérale aussitôt. Après une suppression, il ne reste rien de Zellige dans les données de Home Assistant, et on peut l'ajouter de nouveau sans redémarrer.

**Why this priority**: Chaque fonction suivante inscrira des choses à retirer (commandes, données, abonnements). Mieux vaut que le socle fixe ce comportement et ses tests avant qu'il y ait quoi que ce soit à perdre.

**Independent Test**: Ajouter, recharger, désactiver, supprimer puis rajouter Zellige, en regardant la barre latérale, les journaux et le stockage de Home Assistant à chaque étape.

**Acceptance Scenarios**:

1. **Given** Zellige ajouté, **When** l'administrateur le désactive ou le supprime, **Then** l'entrée « Zellige » disparaît de la barre latérale sans redémarrage.
2. **Given** Zellige supprimé, **When** l'administrateur le rajoute, **Then** tout fonctionne comme au premier ajout, sans redémarrage.
3. **Given** Zellige ajouté, **When** l'administrateur le recharge dix fois de suite, **Then** le panneau fonctionne toujours et les journaux ne contiennent ni erreur ni avertissement qui vienne de Zellige.
4. **Given** Zellige supprimé, **When** on inspecte le stockage de Home Assistant, **Then** il ne contient plus aucune donnée de Zellige.
5. **Given** le panneau ouvert sur un appareil, **When** Zellige est déchargé puis rechargé, **Then** l'appareil n'affiche à aucun moment une erreur technique brute, et rouvrir l'onglet suffit à retrouver le panneau.

---

### User Story 4 - Se mettre au travail sur le dépôt (Priority: P2)

Un contributeur récupère le dépôt. En suivant la documentation du dépôt, il installe ce qu'il faut, lance les mêmes contrôles que l'intégration continue, construit l'interface et démarre un Home Assistant de développement où Zellige est déjà disponible, pour regarder son changement.

**Why this priority**: Ce qui se voit doit être regardé dans un vrai Home Assistant avant d'être déclaré terminé (constitution, principe V). Sans outillage commun, chaque session de travail, humaine ou non, réinvente ses commandes.

**Independent Test**: Sur une machine qui n'a jamais vu le dépôt, suivre la documentation jusqu'à voir le panneau vide dans un Home Assistant de développement, puis lancer tous les contrôles.

**Acceptance Scenarios**:

1. **Given** une copie neuve du dépôt sur une machine qui a les prérequis documentés, **When** le contributeur suit la documentation, **Then** il voit le panneau vide dans un Home Assistant de développement en moins de 15 minutes.
2. **Given** un changement local, **When** le contributeur lance les contrôles sur sa machine, **Then** ce sont les mêmes contrôles que ceux de l'intégration continue, avec le même verdict.
3. **Given** un changement dans l'interface, **When** le contributeur la reconstruit et recharge le panneau, **Then** le changement est visible sans vider à la main le cache du navigateur.
4. **Given** la documentation du dépôt, **When** le contributeur lance chaque commande documentée sur une copie neuve, **Then** aucune n'échoue.
5. **Given** un Home Assistant de développement qui a tourné, **When** le contributeur regarde ce que git veut enregistrer, **Then** aucune donnée de ce Home Assistant n'en fait partie.

---

### User Story 5 - Savoir ce qui tourne (Priority: P3)

Le panneau vide affiche trois informations : la version de Zellige installée, le navigateur qui l'affiche et la taille de la zone dont le panneau dispose. L'administrateur peut aussi télécharger le diagnostic de Zellige depuis la page des intégrations.

**Why this priority**: Une tablette au mur garde pendant des mois l'interface qu'elle a chargée : savoir quelle version elle affiche évite de chercher un défaut déjà corrigé. C'est aussi l'outil de l'essai qui reste à faire sur un vrai panneau mural (décisions « Affichage mural », « Module ou iframe » et « Navigateurs visés » d'`AGENTS.md`) : on ouvre l'onglet sur le panneau et on y lit le navigateur, la place disponible et ce qui s'affiche autour.

**Independent Test**: Ouvrir le panneau sur deux appareils différents et comparer ce qu'il affiche ; télécharger le diagnostic.

**Acceptance Scenarios**:

1. **Given** le panneau ouvert, **When** l'administrateur le lit, **Then** il y trouve la version de Zellige, identique à celle que montre la page des intégrations.
2. **Given** le panneau ouvert sur un appareil, **When** l'administrateur le lit, **Then** il y trouve le nom et la version du navigateur, et la largeur et la hauteur de la zone d'affichage ; ces deux mesures suivent un changement de taille ou une rotation.
3. **Given** Zellige mis à jour, **When** un appareil recharge le panneau, **Then** la nouvelle version s'affiche, sans vider à la main le cache de l'appareil.
4. **Given** Zellige ajouté, **When** l'administrateur télécharge son diagnostic, **Then** il y trouve la version de Zellige et celle de l'interface servie, et aucune donnée personnelle.

---

### Edge Cases

- **L'interface construite est absente ou incomplète** dans le dossier de l'intégration. Zellige signale l'échec dans la page des intégrations, avec un message traduit qui dit quoi faire, et n'ajoute aucune entrée morte à la barre latérale.
- **Home Assistant est plus ancien que la version minimale.** L'installation est refusée avant tout essai. La version minimale est écrite à l'identique partout où elle figure.
- **Zellige est déchargé pendant qu'un appareil a le panneau ouvert.** L'appareil n'affiche pas d'erreur technique brute ; rouvrir l'onglet après le rechargement suffit.
- **Zellige est mis à jour pendant qu'un appareil a le panneau ouvert.** L'appareil garde l'ancienne interface jusqu'à son prochain rechargement, puis obtient la nouvelle sans manipulation.
- **L'onglet est ouvert deux fois**, dans deux fenêtres ou après un retour en arrière. Aucune erreur, le même contenu.
- **Le profil est dans une langue que Zellige ne traduit pas.** Les textes sont en anglais.
- **Un utilisateur n'a pas le droit de voir l'onglet.** Qui a ce droit suit la décision « Comptes et adresses » d'`AGENTS.md` (voir « Deferred Decisions »). Dans tous les cas, cet utilisateur ne voit jamais une entrée qui mène à une page cassée.
- **Le dépôt ne change pas, mais Home Assistant ou HACS changent leurs règles.** Les validations quotidiennes le signalent au mainteneur avant qu'un utilisateur ne le subisse.

## Requirements *(mandatory)*

Les numéros entre parenthèses renvoient aux règles de `docs/home-assistant/` sur lesquelles l'exigence s'appuie.

### Functional Requirements

**Intégration et configuration**

- **FR-001**: Zellige DOIT s'ajouter à Home Assistant depuis l'interface seulement, en une étape de confirmation, sans champ à remplir. Il NE DOIT lire aucun réglage dans `configuration.yaml`. (A-09)
- **FR-002**: Zellige DOIT n'accepter qu'une seule entrée de configuration. Une seconde tentative DOIT être refusée par un message clair. (A-05)
- **FR-003**: Zellige NE DOIT créer ni entité ni appareil.
- **FR-004**: Tout ce dont Zellige a besoin à l'exécution DOIT se trouver dans son propre dossier d'intégration, interface construite comprise. (A-01, C-02)
- **FR-005**: Un échec de mise en place DOIT apparaître dans la page des intégrations avec un message traduit qui dit quoi faire, sans texte technique brut. (A-15, A-35)

**Onglet**

- **FR-006**: Une fois ajouté, Zellige DOIT placer dans la barre latérale une entrée « Zellige » avec une icône, sans redémarrage de Home Assistant. (A-29)
- **FR-007**: Le panneau DOIT dire que Zellige est installé et qu'aucun écran n'existe encore. Il NE DOIT contenir ni écran, ni carreau, ni thème Zellige.
- **FR-008**: Le panneau DOIT afficher la version de Zellige installée, le navigateur qui l'affiche et la taille de la zone dont il dispose.
- **FR-009**: Tous les textes que Zellige montre (ajout, panneau, erreurs) DOIVENT exister en anglais et en français et suivre la langue du profil, avec l'anglais pour toute autre langue. Aucun identifiant de texte brut NE DOIT apparaître à l'écran. (A-35, B-30)
- **FR-010**: Le panneau NE DOIT rien charger depuis Internet. (B-33)
- **FR-011**: Le texte du panneau DOIT garder un contraste d'au moins 4,5 pour 1 avec son fond dans les modes clair et sombre de Home Assistant. Le panneau DOIT annoncer sa langue aux lecteurs d'écran. (B-29, B-32)
- **FR-012**: Après une mise à jour de Zellige, un appareil qui recharge le panneau DOIT obtenir la nouvelle interface sans vider son cache à la main. (A-28)
- **FR-013**: L'interface DOIT être servie par l'intégration elle-même. Rien NE DOIT être déposé dans le dossier public `www/` de Home Assistant. (A-26, B-07)

**Cycle de vie**

- **FR-014**: Recharger, désactiver ou supprimer Zellige DOIT retirer l'entrée de la barre latérale et tout ce que Zellige a inscrit, sans redémarrage. (A-13)
- **FR-015**: Supprimer Zellige NE DOIT laisser aucune donnée de Zellige dans le stockage de Home Assistant. (A-14)
- **FR-016**: Ajouter, recharger, supprimer puis rajouter Zellige DOIT fonctionner sans redémarrage, sans erreur ni avertissement de Zellige dans les journaux, et sans opération bloquante signalée par Home Assistant. (A-31)
- **FR-017**: Si Zellige est déchargé pendant qu'un appareil a le panneau ouvert, l'appareil NE DOIT PAS afficher d'erreur technique brute, et rouvrir l'onglet après le rechargement DOIT suffire. (B-18)
- **FR-018**: Zellige DOIT fournir un diagnostic téléchargeable depuis la page des intégrations, qui donne sa version et celle de l'interface servie, sans aucune donnée personnelle. (A-37)

**Dépôt et distribution**

- **FR-019**: Le dépôt DOIT contenir tout ce que la validation de Home Assistant et la validation HACS exigent : un manifeste complet, la description du dépôt pour HACS, les images de marque (icône et logo, en clair et en sombre, en simple et en double densité) et un README qui explique l'usage. (C-03, C-05 à C-07, C-09, C-12, C-13)
- **FR-020**: La version minimale de Home Assistant DOIT être écrite à l'identique partout où elle figure. Sa valeur suit la décision « Version minimale de Home Assistant » d'`AGENTS.md` : la version stable du jour de la première release, jamais en dessous de 2026.11. (C-04)
- **FR-021**: Tout nom que le socle introduit et qui deviendra définitif une fois publié (adresse du panneau, nom de son élément, chemin de ses fichiers) DOIT être listé dans le plan et relu par le mainteneur avant toute publication. (A-22, B-11)

**Vérifications automatiques**

- **FR-022**: Chaque pull request et chaque changement de la branche principale DOIT déclencher ces contrôles : la validation de Home Assistant (hassfest) ; la validation HACS, sans aucun contrôle ignoré ; le style et la mise en forme du code du backend (Ruff) ; les tests du backend avec leur couverture ; les vérifications de l'interface (style, types, tests) et sa construction ; le budget de poids. (C-16 à C-18, C-26, A-42, B-33)
- **FR-023**: La validation de Home Assistant et la validation HACS DOIVENT aussi tourner une fois par jour, sans changement du dépôt. (A-43, C-16)
- **FR-024**: Les tests DOIVENT couvrir 100 % du flux de configuration et au moins 95 % du reste du backend. En dessous, le contrôle échoue. Les tests DOIVENT passer par les interfaces de Home Assistant, pas par les fonctions internes de Zellige. (A-42)
- **FR-025**: Tout ce qu'un panneau télécharge pour s'ouvrir DOIT peser au plus 200 ko une fois compressé, dont au plus 100 ko de code. Au-delà, le contrôle échoue.
- **FR-026**: Une pull request NE DOIT PAS pouvoir être fusionnée dans la branche principale tant qu'un contrôle échoue.
- **FR-027**: Les automatisations du dépôt DOIVENT déclarer leurs droits au plus juste et épingler sur un commit précis chaque action qu'elles utilisent. (C-24, C-25)

**Outillage de développement**

- **FR-028**: Le dépôt DOIT documenter, dans la section « Commandes » d'`AGENTS.md`, une commande pour chacune de ces tâches : installer ce qu'il faut, lancer chaque contrôle, construire l'interface, démarrer un Home Assistant de développement.
- **FR-029**: Les contrôles lancés sur une machine de développement DOIVENT être les mêmes que ceux de l'intégration continue et donner le même verdict.
- **FR-030**: Le Home Assistant de développement DOIT démarrer avec Zellige disponible. Ses données NE DOIVENT jamais entrer dans git.
- **FR-031**: Après une reconstruction de l'interface, recharger le panneau DOIT suffire pour voir le changement.

### Key Entities

- **Entrée de configuration Zellige** : unique et sans réglage. Sa présence signifie que Zellige est activé dans ce Home Assistant.
- **Onglet Zellige** : l'entrée de la barre latérale et le panneau qu'elle ouvre. Il a un titre, une icône et une adresse, et n'existe que tant que l'entrée de configuration est chargée.
- **Paquet de l'interface** : les fichiers construits que l'intégration sert au navigateur. Il a un poids borné et une version que l'on peut lire.
- **Textes** : tout ce que Zellige écrit à l'écran, en anglais et en français.
- **Images de marque** : l'icône et le logo de Zellige, tels que Home Assistant et HACS les montrent.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un administrateur ajoute Zellige et ouvre son onglet en moins d'une minute, sans rien saisir et sans modifier aucun fichier.
- **SC-002**: Le panneau s'affiche en moins de 2 secondes après l'appui sur l'entrée de la barre latérale.
- **SC-003**: 100 % des textes que Zellige montre existent en anglais et en français ; aucun identifiant brut n'apparaît à l'écran.
- **SC-004**: Dix cycles ajouter, recharger, supprimer de suite ne laissent aucune erreur, aucun avertissement de Zellige dans les journaux et aucune donnée de Zellige dans le stockage de Home Assistant.
- **SC-005**: Chaque pull request reçoit le verdict de tous les contrôles en moins de 10 minutes, et aucune pull request dont un contrôle échoue ne peut être fusionnée.
- **SC-006**: Les tests couvrent 100 % du flux de configuration et au moins 95 % du reste du backend.
- **SC-007**: À son ouverture, le panneau télécharge au plus 200 ko compressés, dont au plus 100 ko de code, et n'envoie aucune requête vers Internet.
- **SC-008**: Un contributeur passe d'une copie neuve du dépôt au panneau vide ouvert dans un Home Assistant de développement en moins de 15 minutes, en ne suivant que la documentation du dépôt.
- **SC-009**: La version que le panneau affiche est celle de la page des intégrations dans 100 % des cas, y compris après une mise à jour suivie d'un simple rechargement.

## Assumptions

- **Hors périmètre.** Aucun écran, aucun carreau, aucun thème, aucun stockage d'écrans, aucune commande d'édition, aucune publication. Ils viennent avec les spécifications suivantes.
- **Qui installe.** L'administrateur sait ajouter une intégration depuis la page des intégrations de Home Assistant.
- **Aucune publication.** Le socle ne publie aucune version installable par HACS. La décision « Livraison du paquet construit » d'`AGENTS.md` dit comment l'interface sera livrée, dans l'archive de chaque version publiée ; préparer cette archive et la vérifier viennent avec la première publication, pas avec le socle. Le socle se vérifie dans un Home Assistant de développement. Le README continue de dire que rien n'est encore installable.
- **Une seule entrée.** C'est l'avis de la question ouverte 8 et la position « par défaut » d'`AGENTS.md`. Le mainteneur la confirme en acceptant cette spécification.
- **Trois ajouts au « panneau vide ».** La version, le navigateur et la taille de la zone (parcours 5) ne figuraient pas dans la description de départ. Ils sont proposés parce qu'ils servent à l'essai sur un vrai panneau mural. Le mainteneur peut les retirer sans toucher au reste.
- **Le budget de poids est une proposition.** La constitution demande que cette spécification le fixe. Le repère est Spook, qui limite le paquet de ses cartes à 51 ko compressés, hors polices. Zellige embarquera en plus ses polices et ses icônes, d'où 200 ko en tout et 100 ko de code. La spécification de l'affichage mural pourra le revoir, en le justifiant.
- **Pas de thème.** Le panneau vide n'applique ni Citron ni Lin : ils arrivent avec le système de thèmes. Il se contente de rester lisible en clair et en sombre (FR-011).
- **Les images de marque sont à dessiner.** Le socle en a besoin, sinon la validation HACS échoue. Leur dessin se valide avec le mainteneur ; une première version provisoire est acceptable.
- **Des réglages du dépôt GitHub reviennent au mainteneur.** La description, les mots-clés du dépôt et la protection de la branche principale (FR-026) se règlent dans GitHub, pas dans le code.
- **Les mesures de temps** (SC-002, SC-005, SC-008) se prennent sur un ordinateur de développement et un réseau local. Le temps d'ouverture se mesurera aussi sur un vrai panneau mural dès qu'il y en aura un.
- **Les dépendances.** Le socle introduit les premières dépendances de développement. Chacune est justifiée dans le plan et acceptée par le mainteneur (constitution, principe IV).

### Deferred Decisions

Cette spécification ne tranche aucune question de `docs/architecture/questions-ouvertes.md`. Elle est écrite pour rester vraie quelle que soit la réponse.

Les questions 2 à 7, à trancher avant le plan du socle, l'ont été par le mainteneur le 2026-12-21, après l'écriture de cette spécification. Elles sont notées dans le cadre technique d'`AGENTS.md` :

- module ou iframe (ancienne question 2) : l'affichage mural se charge dans un iframe, sous réserve de l'essai sur un vrai panneau ; pour l'éditeur, le choix se fait dans sa spécification ;
- la bibliothèque de l'interface (ancienne question 3) : Lit pour l'affichage mural ; pour l'éditeur, le choix se fait dans sa spécification ;
- les navigateurs visés (ancienne question 4) : le panneau s'affiche jusqu'aux navigateurs embarqués de 2018 ;
- la livraison du paquet construit (ancienne question 5) : dans l'archive de chaque version publiée, pas dans git ;
- la version minimale de Home Assistant (ancienne question 6, FR-020) ;
- les comptes et les adresses (ancienne question 7) : l'éditeur est réservé aux administrateurs, et l'affichage mural a sa propre adresse, ouverte à tous les comptes et absente de la barre latérale.

Ces décisions portent sur l'affichage mural et sur l'éditeur. Elles laissaient deux points au plan du socle, que le mainteneur a tranchés le 2026-12-21 (« Onglet du socle » dans `AGENTS.md`) :

- le socle ne crée que l'onglet de la barre latérale, réservé aux administrateurs ; l'adresse de l'affichage mural arrive avec la spécification de l'affichage mural ;
- le panneau vide se charge dans un iframe et s'écrit avec Lit, comme l'affichage mural, pour que l'essai sur un vrai panneau porte sur ce qui a été retenu.

Les questions qui revenaient au plan du socle ont été tranchées le même jour :

- question 15 : l'outillage, le harnais de tests, les contrôles, la version du manifeste et le robot de dépendances (« Outils Python », « Contrôles en intégration continue », « Version du manifeste », « Robot de dépendances ») ;
- question 16 : la catégorie de l'intégration dans son manifeste (« Catégorie de l'intégration ») ;
- question 17, pour les images de marque : une image provisoire d'abord, l'image définitive avant la première version publiée (« Images de marque »).

Reste aussi l'essai sur un vrai panneau mural, attaché aux décisions « Affichage mural », « Module ou iframe » et « Navigateurs visés » d'`AGENTS.md`. Le parcours 5 en fournit l'outil.
