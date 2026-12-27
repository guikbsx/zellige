# Zellige Dashboard

Des tableaux de bord en carreaux pour les écrans muraux Home Assistant.

> **Version 0.5.** Une seule recherche d'appareils avec des filtres, un écran qui devient un tableau de bord de Home Assistant, et des transitions dans l'éditeur. L'éditeur, le mur et les tableaux de bord ont été essayés dans un Home Assistant de développement, pas encore sur un vrai panneau mural.

Zellige est une intégration personnalisée pour [Home Assistant](https://www.home-assistant.io/). Elle remplace les cartes libres par une grille fixe de carreaux, pensée pour les écrans tactiles posés au mur. Chaque carreau a une taille, et sa taille décide de ce qu'on peut y faire : un appui, un état, une jauge.

## Usage

Zellige ajoute un onglet « Zellige » dans la barre latérale de Home Assistant, réservé aux administrateurs. C'est l'éditeur : on y voit la liste des écrans muraux, on crée un écran depuis une, plusieurs ou aucune pièce (Zellige place les appareils des pièces et propose une taille à chacun d'après l'usage des trente derniers jours) ou on part d'un écran vide, puis on retouche : forme, nom et icône de chaque cellule, rangée d'actions, ordre des pages, mode clair, sombre ou automatique, veille, capteurs de l'en-tête. L'éditeur propose aussi des suggestions quand un appareil rejoint ou quitte une pièce, sans jamais changer un écran de lui-même, et montre quels panneaux sont branchés ; on peut en dissocier un de son écran, ou le supprimer. Il s'enregistre à chaque geste et fonctionne aussi sur un téléphone.

L'éditeur demande un navigateur récent : Chrome 100, Safari 15.4 ou Firefox 98 et plus. Le mur, lui, s'ouvre sur les navigateurs embarqués de 2018 (Chrome 67).

L'affichage mural est une page de Home Assistant à l'adresse `/zellige_wall`, absente de la barre latérale et ouverte à tous les comptes : une tablette au mur ou un interrupteur à écran l'ouvre avec un compte sans droits d'administrateur, par l'application compagnon ou un navigateur en mode kiosque. Au premier affichage, le panneau propose les écrans et se souvient de son choix ; on peut aussi le brancher depuis l'éditeur (« Brancher un panneau »). `/zellige_wall/<identifiant de l'écran>` (ou `/zellige_wall?screen=<identifiant de l'écran>`) ouvre un écran précis sans rien enregistrer : c'est ce que fait « Voir sur le panneau ». Sur la page d'une pièce, l'en-tête montre le nom, au plus trois informations choisies pour la pièce et l'heure ; une humidité sous 35 % ou au-dessus de 65 %, ou un CO₂ au-dessus de 1 000 ppm, passe en orange. Les écrans d'exemple de `script/examples` servent à essayer le tout dans le Home Assistant de développement ; avec `--formats`, il y en a aussi un en portrait, un en paysage et un adaptatif.

### Les actions, « Maison » et les formes (à partir de la version 0.4.0)

- **La rangée d'actions.** Sous le titre, des capsules lancent ce qu'on fait souvent : « Tout éteindre » (qui devient « Tout allumer »), une scène, un script, une automatisation, les volets, la pause. Aucune action à sens risqué n'y est proposée : ni serrure, ni garage, ni alarme. On les choisit en touchant la rangée dans l'aperçu.
- **Les pièces.** Un écran a aucune, une ou plusieurs pièces.
- **« Maison ».** Zellige compose tout seul un écran de la maison : un résumé par pièce sur le panneau carré, une section par pièce sur une tablette, un ordinateur ou un téléphone, où l'on fait défiler. Toucher une pièce ouvre son écran, avec un retour. On ne le retouche pas : on peut y masquer une pièce, y ajouter une action, ou le dupliquer.
- **Les formes.** Petit (1 × 1), large (2 × 1, avec des boutons quand l'appareil s'y prête), haut (1 × 2, une jauge fine) et grand (2 × 2). Dans l'éditeur, la case choisie porte quatre poignées pour changer sa forme ; si la place est prise, rien ne bouge.

### Chercher et se déplacer dans l'éditeur (à partir de la version 0.5.0)

- **Une seule recherche.** Pour ajouter un appareil ou une action de la rangée : un champ de recherche, des filtres avec les mots de Home Assistant (pièces par étage, domaine, classe d'appareil, appareil, intégration, étiquette, état) et une ligne de types. Les pièces de l'écran sont cochées d'avance, et ce qu'on tape est aussi cherché ailleurs dans la maison. Une entité masquée dans Home Assistant ne sort que si « Cachée » est cochée.
- **Des transitions.** L'aperçu d'un écran grandit depuis la liste, les vues glissent, les fenêtres et les menus arrivent en douceur, et chaque retour porte le nom d'où l'on vient. Rien ne bouge quand l'appareil demande moins de mouvement. Les transitions demandent Chrome 111, Safari 18 ou Firefox 144 et plus ; avant, l'éditeur fonctionne de la même façon, sans elles.
- On déplace une case en la tirant (appui long au téléphone, touche M au clavier) : le bouton « Déplacer vers… » a disparu.

### En faire un tableau de bord (à partir de la version 0.5.0)

Un écran peut devenir un tableau de bord de Home Assistant, pour les téléphones et les ordinateurs de la maison. Depuis les réglages de l'écran (ou le menu « … »), « En faire un tableau de bord » demande un titre, une icône, l'ajout à la barre latérale et « Administrateur uniquement ». On peut aussi passer par Home Assistant : **Paramètres**, **Tableaux de bord**, « Ajouter un tableau de bord », puis « Zellige » sous « Tableaux de bord communautaires ». Le tableau se gère ensuite dans Home Assistant comme les autres : le renommer, le réserver, le supprimer.

- Le tableau montre l'écran comme au mur, sans se mettre en veille et sans compter comme un panneau. Pour un panneau posé au mur, garder `/zellige_wall`.
- **« Administrateur uniquement » masque le tableau, sans protéger les appareils** : chaque compte les pilote selon ses droits dans Home Assistant.
- **Après la désinstallation de Zellige, le tableau reste, en erreur.** Le supprimer dans **Paramètres**, **Tableaux de bord**.
- À la suppression d'un écran, Zellige propose de supprimer aussi les tableaux qui ne montrent que lui. Un tableau où l'on a ajouté autre chose est gardé, et dit « Cet écran n'existe plus ».

### Les formats d'écran (à partir de la version 0.2.0)

Chaque écran a son format, choisi à sa création et modifiable dans ses réglages. Les cellules restent carrées.

| Format | Grille | Pour | Ce que fait la page |
| --- | --- | --- | --- |
| Carré | 4 colonnes × 3 rangées | Un panneau mural carré | Comme en 0.1.0. |
| Portrait | 4 × 6 | Une tablette debout | Elle grandit jusqu'à remplir la place ; la grille reste centrée. |
| Paysage | 6 × 3 | Une tablette couchée | De même. |
| Adaptatif | Selon la fenêtre | Tablette, téléphone, ordinateur | Les cellules gardent leur taille et leur ordre ; la fenêtre décide du nombre de colonnes, et la suite se balaie sur le côté. |

Hormis la vue en sections de « Maison », aucune page ne défile de haut en bas. En carré, portrait et paysage, les cellules ont la même place sur tous les appareils. En adaptatif, on ne les place pas : on les met dans l'ordre, avec un aperçu aux largeurs d'un téléphone, d'une tablette et d'un ordinateur.

Passer à un format plus grand garde chaque cellule à sa place. Passer à un format plus petit nomme d'abord les cellules qui ne tiennent plus, et ne change rien sans confirmation ; les appareils retirés retournent dans « Pas encore placés ».

### La couleur d'un écran (à partir de la version 0.2.0)

Dans les réglages d'un écran, on lui donne sa couleur, ou « Celle de l'installation ». Elle colore les cellules allumées et les jauges de cet écran, sur le mur, sur la pièce qu'on visite et dans l'aperçu. La couleur est celle de l'écran, pas du panneau : deux panneaux qui montrent le même écran ont la même.

### Sur une tablette

Home Assistant garde sa barre latérale, qui prend de la largeur au mur. Pour la masquer sur une tablette, ouvrir son profil **sur cette tablette** et, dans « Ce navigateur » (« Cette application mobile » dans l'application compagnon), activer « Toujours masquer la barre latérale » ([documentation de Home Assistant](https://github.com/home-assistant/home-assistant.io/blob/08fc5a5d5d5e0d9ecaf0efc3299faf8a9bb6dc11/source/dashboards/customizing-the-sidebar.markdown?plain=1#L92)). Le mur n'a pas le bouton qui la rouvre : dans l'application compagnon, on peut donner à un geste l'action « Show sidebar » ([documentation de l'application](https://github.com/home-assistant/companion.home-assistant/blob/5ef79e19e20c2a6e1beafdc02ced23129deb88be/docs/integrations/gestures.md?plain=1#L29)). Le réglage ne vaut que pour l'appareil sur lequel on le fait.

L'application Android peut servir d'écran d'accueil et garder l'écran allumé ([documentation](https://github.com/home-assistant/companion.home-assistant/blob/5ef79e19e20c2a6e1beafdc02ced23129deb88be/docs/integrations/android-home-app-launcher.md?plain=1#L56)). Son réglage « Fullscreen » masque les barres d'Android, pas celle de Home Assistant. Sur iPad et iPhone, l'application a un [mode kiosque](https://github.com/home-assistant/companion.home-assistant/blob/5ef79e19e20c2a6e1beafdc02ced23129deb88be/docs/integrations/ios-kiosk-mode.md?plain=1#L54) qui masque la barre. Rien de cela n'a encore été essayé sur une vraie tablette.

### Ce que la version 0.6.0 ajoute

- **Des cases et des pleins écrans par appareil.** Chaque famille montre ce que l'appareil déclare : lumières (blancs, couleurs, effets, segments, lampes d'un groupe), chauffage, ventilation, volets, serrures et alarmes, médias, robots, minuteurs, listes. Les réglages et les mesures de l'appareil sont sur des pages « Réglages » puis « Infos », qu'on balaie.
- **Capteurs, détecteurs, compteurs et mises à jour** ont des cases, ajoutées à la main.
- **La barre de capsules.** La rangée d'actions défile et dit d'abord qui est là et ce qui se passe : urgence, sonnette, minuteur, ouverture laissée dix minutes. Son ordre et les évènements se règlent dans l'éditeur.
- **L'énergie.** Des cases et des pages à partir du tableau de bord Énergie de Home Assistant, avec trois vues au choix dans les réglages de l'installation.

### Revenir à une version ancienne

Les écrans sont enregistrés dans le dossier `.storage` de Home Assistant.

- **De la 0.6.0 à la 0.5.0.** Un écran sans nouveauté se relit tel quel. Dès qu'on a utilisé une case de la 0.6.0 (énergie, capteur, compteur, mise à jour), réglé la barre ou choisi une autre vue d'énergie, la 0.5.0 ne sait plus lire ce qu'elle ne connaît pas : **ne pas supprimer Zellige**, revenir en 0.6.0, ou restaurer une sauvegarde faite avant la mise à jour.
- **De la 0.5.0 à la 0.4.0.** La forme de ce qui est enregistré n'a pas changé : rien à perdre. Les tableaux de bord créés avec la 0.5.0 restent, en erreur : les supprimer dans **Paramètres**, **Tableaux de bord**, ou revenir en 0.5.0.
- **De la 0.4.0 à la 0.3.0.** À la mise à jour, une copie du fichier d'avant est gardée (`.storage/zellige.layout_before_0_4`). Tant qu'on n'a rien modifié, la 0.3.0 ouvre tout ; une page « Maison » retouchée y reste un écran à part. Une fois les nouveautés utilisées (plusieurs pièces, rangée d'actions réglée), la 0.3.0 refuse le document sans le toucher : **ne pas supprimer Zellige**. Pour retrouver l'état d'avant, Home Assistant arrêté, copier `.storage/zellige.layout_before_0_4` sur `.storage/zellige.layout`.
- **De la 0.3.0 à la 0.2.0.** La forme des écrans enregistrés n'a pas changé : rien à perdre, rien à faire.
- **De la 0.2.0 à la 0.1.0.** Une installation qui n'a utilisé ni format autre que le carré, ni couleur d'écran, ni page « Maison » d'un autre format revient sans rien perdre et sans rien faire. Sinon, la 0.1.0 refuse le document : le mur et l'éditeur ne s'ouvrent plus. Rien n'est effacé, et repasser en 0.2.0 retrouve tout.
- **Attention :** le message que la 0.1.0 affiche alors (« Les écrans Zellige enregistrés sont illisibles ») propose entre autres de supprimer Zellige. **Ne pas le faire** : cela efface vos écrans.
- **Vers une version sans l'éditeur**, ce n'est pas pris en charge : il faut restaurer une sauvegarde de Home Assistant faite avant la mise à jour.

Version minimale : Home Assistant 2026.12.3.

<!-- ha-marketplace:exclude-start -->
## Installation

Zellige n'est pas encore dans le catalogue de la Marketplace (HACS) : il s'ajoute comme dépôt personnalisé. La Marketplace est dans les **Paramètres** de Home Assistant, et demande de connecter un compte GitHub pour ajouter un dépôt personnalisé. Seul un administrateur peut le faire, et les mises à jour ne sont cherchées que tant que ce compte reste connecté.

[![Ouvrir Zellige dans la Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=guikbsx&repository=zellige&category=integration)

Sans ce bouton :

1. Dans la Marketplace de Home Assistant, ajouter `https://github.com/guikbsx/zellige` comme dépôt personnalisé, de type intégration.
2. Installer « Zellige Dashboard », puis redémarrer Home Assistant.
3. [Ajouter l'intégration](https://my.home-assistant.io/redirect/config_flow_start/?domain=zellige) : **Paramètres**, **Appareils et services**, **Ajouter une intégration**, puis « Zellige Dashboard ».

Pour la retirer, la supprimer dans **Appareils et services**, puis dans la Marketplace.

L'interface est livrée dans l'archive de chaque version : copier le dossier du dépôt à la main ne la donne pas.
<!-- ha-marketplace:exclude-end -->

## Contribuer

Il faut [uv](https://docs.astral.sh/uv/) et Node 24. Docker ne sert qu'au contrôle `hassfest`.

| Commande | Ce qu'elle fait |
| --- | --- |
| `script/setup` | Installe les paquets Python et npm aux versions fixées. |
| `script/build` | Construit l'interface dans `custom_components/zellige/static/`. |
| `script/develop` | Lance un Home Assistant d'essai sur `http://127.0.0.1:8123`, visible de cet ordinateur seulement. Au premier lancement, il télécharge depuis PyPI les paquets de ses composants. Toutes les copies de travail du dépôt partagent le même, avec son compte et ses réglages. |
| `script/check` | Lance les contrôles de l'intégration continue. |
| `script/archive [étiquette]` | Construit l'interface et fabrique `zellige.zip` comme une release le fera, puis en vérifie le contenu. Sans rien publier. |

Une branche par changement, une pull request vers `main`. La documentation et les spécifications sont en français ; le code, les commits et les titres de pull request en anglais.

## Où en est le projet

Les maquettes sont dessinées, le socle est fait, l'affichage mural et l'éditeur sont codés et essayés dans un Home Assistant de développement. Il reste l'essai sur un vrai panneau mural et sur un vrai téléphone. Le travail est piloté par des spécifications ([Spec Kit](https://github.com/github/spec-kit)).

- [`AGENTS.md`](AGENTS.md) : l'architecture, les règles à ne pas enfreindre et les conventions du dépôt.
- [`docs/produit/`](docs/produit/) : ce qu'est Zellige, décision par décision, et la forme du carreau de chaque domaine d'entité.
- [`docs/home-assistant/`](docs/home-assistant/) : 120 règles de développement tirées de la documentation de Home Assistant, de HACS et de Spook, chacune avec un lien vers sa source.
- [`docs/architecture/questions-ouvertes.md`](docs/architecture/questions-ouvertes.md) : ce qui n'est pas encore tranché.
- [`.specify/memory/constitution.md`](.specify/memory/constitution.md) : les principes qu'aucune spécification ne peut enfreindre.

Zellige est un projet communautaire. Il ne fait pas partie du projet Home Assistant, qui ne le produit pas et ne le soutient pas.

## Licence

[MIT](LICENSE)
