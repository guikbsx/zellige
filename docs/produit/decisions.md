# Décisions de produit

État au 2026-12-24. Ce fichier rassemble ce qui a été arrêté. Les spécifications en partent ; elles ne le redécident pas.

Chaque point porte un statut :

- **Décidé** : arrêté par le porteur du projet.
- **Hypothèse** : posée en dessinant les maquettes, jamais confirmée. Une spécification qui s'appuie sur une hypothèse la fait valider avant de la figer.

## Ce qu'est Zellige

| Point | Statut |
|---|---|
| Une intégration personnalisée pour Home Assistant, distribuée par HACS. | Décidé |
| Elle sert à dessiner les écrans d'interrupteurs muraux à écran, sur des panneaux Android. | Décidé |
| Elle remplace les cartes libres par une grille fixe de carreaux, pour favoriser les gestes sur un petit écran. | Décidé |
| Elle a son propre onglet dans la barre latérale de Home Assistant, où l'on crée et règle les écrans. | Décidé |
| Le navigateur embarqué d'un panneau est parfois lent : pas de flou en direct, animations sobres. | Décidé |

## La grille

| Point | Statut |
|---|---|
| Un écran a un format, qui dit comment ses pages se disposent : carré 4 colonnes × 3 rangées, portrait 4 × 6, paysage 6 × 3, ou adaptatif (tablette, ordinateur). Les carreaux sont toujours carrés. | Décidé le 2026-12-22 (remplace « une page reste un carré », du 2026-12-21) |
| Quatre formes de cellule, les mêmes dans tous les formats : petit 1×1, large 2×1, haut 1×2, grand 2×2. Seules les formes utiles à un appareil sont proposées. | Décidé le 2026-12-22 (remplace « trois tailles ») |
| Sur un écran de 480 × 480 px : carreau de 104 px, gouttière de 10 px, en-tête au-dessus. | Valeurs des maquettes |
| En carré, portrait et paysage, la grille d'un format est la même sur tous les appareils : les cellules ne changent jamais de place d'un appareil à l'autre. | Décidé le 2026-12-22 |
| En adaptatif, les cellules gardent leur taille et leur ordre, et la fenêtre décide du nombre de colonnes et de rangées. Dans l'éditeur, on les ordonne au lieu de les placer, avec un aperçu à plusieurs largeurs. | Décidé le 2026-12-22 |
| Une page ne défile jamais de haut en bas, car les jauges se glissent verticalement : ce qui ne tient pas passe sur la page suivante, balayée sur le côté. Seule exception, la vue en sections de l'écran « Maison », qui n'a pas de jauge. | Décidé le 2026-12-22 |
| Le carré ne change pas : un écran plus grand l'agrandit ou en montre deux pages. | Décidé le 2026-12-21 et le 2026-12-22 |
| En portrait et en paysage, les cellules prennent la plus grande taille possible en restant carrées ; la page va jusqu'aux bords (fond, en-tête sur toute la largeur) ; la place qui reste élargit un peu les espaces entre les cellules jusqu'à une limite, puis les marges ; la grille reste centrée. Pas de bandes vides. | Décidé le 2026-12-22 |
| Le format se choisit à la création d'un écran et se change dans ses réglages. Un écran existant est carré. | Décidé le 2026-12-22 |
| Vers un format plus grand, chaque cellule garde sa place. Vers un format plus petit, les cellules qui ne tiennent plus retournent dans « Pas encore placés » après confirmation ; rien ne se réarrange sans le dire. | Décidé le 2026-12-22 |
| Un écran peut avoir plusieurs pages, feuilletées d'un glissé sur le côté. | Valeurs des maquettes |
| « Tout éteindre » est la première capsule de la rangée d'actions (« Tout allumer » quand tout est éteint) : les lumières des pièces de l'écran, ou de la maison s'il n'en a aucune ; jamais les prises, les radiateurs ni les médias. | Décidé le 2026-12-21, en capsule le 2026-12-22 |

## Hiérarchie

Demandé après le premier essai en vrai, sur maquettes. Le détail est dans [specs/005-simplified-screens/spec.md](../../specs/005-simplified-screens/spec.md).

| Point | Statut |
|---|---|
| Une seule chose mise en avant par écran ; la couleur veut surtout dire « allumé » ; rien n'est dit deux fois, et le détail se replie. | Décidé le 2026-12-22 |
| Un carreau allumé est rempli de la couleur de l'écran ; un carreau éteint est neutre. | Décidé le 2026-12-22 |
| L'en-tête d'une pièce montre le nom, la température et l'heure ; l'humidité et le CO₂ n'apparaissent que hors de la normale. | Décidé le 2026-12-22 |
| La jauge s'arrête sous le titre du carreau. | Décidé le 2026-12-22 |
| Le titre d'un carreau tient sur une seule ligne, coupé par « … », quelle que soit sa taille, au mur, dans la carte et dans l'aperçu de l'éditeur. L'état qu'un carreau écrit sous son titre tient aussi sur une ligne. | Décidé le 2026-12-26 |
| Sur un carreau large, « Pousser pour <verbe> » et son chevron sont en haut à droite ; le nom et l'état restent en bas. | Décidé le 2026-12-26 (maquettes) |

## La règle de geste

La taille de la cellule fixe le niveau de contrôle. **Décidé.**

- Petit 1×1 : un appui.
- Large 2×1 : un appui, l'état affiché, et des boutons quand l'appareil s'y prête (volet, thermostat, musique, lumière), décidé le 2026-12-22.
- Haut 1×2 : une jauge verticale fine, sa poignée sur le côté droit, décidé le 2026-12-22.
- Grand 2×2 : une jauge verticale à glisser. Elle part de sa valeur et suit le doigt, sans sauter à l'endroit touché ; un frôlement ne change rien (décidé le 2026-12-21, choix délégué).
- Appui long : le contrôle en plein écran (le sous-écran).
- Pas de curseur horizontal dans la grille.
- Le rond de l'icône agit toujours, quelle que soit la taille de la cellule : un appui allume ou éteint sans ouvrir le sous-écran, radiateur compris (sauf la grande cellule depuis la 0.6.0, voir plus bas). Le reste de la cellule garde son geste.
- Le rond suit le sens sûr et le sens risqué : sur une serrure verrouillée, il ouvre le sous-écran, où il faut pousser la jauge. (Proposé, non contesté.)

Le détail par domaine d'entité, avec le sens sûr et le sens risqué, est dans [domaines.md](domaines.md).

## La jauge et les mouvements

| Point | Statut |
|---|---|
| La poignée d'une jauge se voit toujours. À zéro ou éteinte, la jauge ne disparaît pas : une bande grise reste en bas et porte la poignée, sur le grand carreau comme en plein écran. | Décidé le 2026-12-21 |
| À l'appui long, le carreau s'agrandit jusqu'aux bords de l'écran et son contenu apparaît dedans, à la manière du `matchedGeometryEffect` de SwiftUI. | Décidé le 2026-12-21 |
| À la fermeture, le plein écran revient dans son carreau. | Proposé, non contesté |
| Sur le grand carreau d'un garage, d'un portail ou d'une vanne fermés, le doigt doit monter jusqu'en haut pour ouvrir ; relâché avant, rien. Tout autre sens risqué se confirme en plein écran. | Décidé le 2026-12-21 |
| Sur le grand carreau, le chiffre est aussi près du bas que le rond de l'icône l'est du haut. | Décidé le 2026-12-21 |
| Les changements d'état sont animés avec des ressorts, comme en SwiftUI : à l'extinction d'une lumière, la couleur s'efface en fondu. | Décidé le 2026-12-21 |
| Seuls la taille, la position, l'opacité et la couleur bougent, sans flou. Les animations se coupent quand l'appareil demande moins de mouvement ([B-35](../home-assistant/frontend.md)). | Proposé, non contesté |

## Navigation

| Point | Statut |
|---|---|
| Un écran a aucune, une ou plusieurs pièces ; sans pièce, il est libre, pour toute la maison. | Décidé le 2026-12-22 |
| La page « Maison » faite à la main disparaît : l'application génère un écran « Maison », qu'on ne retouche pas. On peut y masquer une pièce ou le dupliquer. Une page retouchée en 0.3.0 devient un écran à part. | Décidé le 2026-12-22 (remplace les pages « Maison » commune, propre et par format) |
| « Maison » résume chaque pièce en une carte sur le panneau carré, et montre des sections qui défilent ailleurs. Toucher une pièce l'ouvre, composée s'il n'y a pas d'écran pour elle. | Décidé le 2026-12-22 |
| Un bouton « maison » dans l'en-tête ouvre « Maison » ; l'ouverture et le retour glissent comme sur iOS, et l'on revient tout seul après un moment sans toucher. | Décidé le 2026-12-22 |
| Entre le titre et les cases, une rangée d'actions en capsules (lumières, scène, script, automatisation, bouton, volets, musique en pause), jamais d'action à sens risqué. | Décidé le 2026-12-22 |
| Un panneau se supprime même branché (« Panneau supprimé », « Le rebrancher ») ou se dissocie et revient à la liste des écrans. | Décidé le 2026-12-22 |
| Dans l'éditeur, les vues, menus, fenêtres et feuilles s'animent à la manière d'Apple, avec un retour qui porte le nom d'où l'on vient ; rien ne bouge sous « moins de mouvement ». | Décidé le 2026-12-23 |
| Le réglage d'une case n'a pas de bouton « Déplacer vers… » : on tire la case. | Décidé le 2026-12-23 |
| Le geste de retour et le bouton retour du navigateur ne sont pas suivis : l'éditeur n'a ni adresses ni historique de navigateur. | Proposé, non contesté |
| Au téléphone, le retour, le nom de l'écran et « … » tiennent sur une ligne ; « Enregistré » passe dessous. | Proposé, non contesté |
| Un panneau apprend son écran sur place : la première fois, on touche son nom dans une liste. Un appui long sur le nom de la pièce la rouvre. | Décidé le 2026-12-21 |

## Tableau de bord Home Assistant

| Point | Statut |
|---|---|
| Un écran, adaptatif surtout mais quel qu'il soit, peut devenir un tableau de bord de Home Assistant, que la personne gère elle-même (barre latérale, administrateurs, titre, suppression). Il montre l'écran comme au mur ; le mur reste `/zellige_wall`. | Décidé le 2026-12-23 |
| Dans un tableau, l'écran ne se met pas en veille, ne recharge pas la page, n'est pas compté comme un panneau et ne retient rien ; tout compte qui y a accès s'en sert, seul un administrateur en crée depuis Zellige. | Proposé, non contesté |
| À la suppression d'un écran, on propose de supprimer les tableaux qui ne montrent que lui, case décochée ; un tableau où l'on a ajouté autre chose est gardé. | Proposé, non contesté |

## Choisir un appareil

| Point | Statut |
|---|---|
| Une seule recherche, avec les filtres et les mots de Home Assistant, en sections à déplier et cases à cocher ; les pièces de l'écran sont cochées d'avance et ne cachent rien à ce qu'on tape. | Décidé le 2026-12-23 |
| La même recherche sert à la rangée d'actions ; les fenêtres « Scène ou action » et « Appareils d'autres pièces » ont disparu. | Proposé, non contesté |
| Les capteurs et les détecteurs d'ouverture n'ont pas de case : la recherche ne les liste pas. Une entité n'est qu'une fois par écran : placée sur une autre page, on la montre. | Proposé, non contesté |

## Ce que la 0.6.0 change

Détail dans [specs/008-screens-for-every-device/spec.md](../../specs/008-screens-for-every-device/spec.md). Les vagues 0 à 10 sont construites et la vague 11 les a vérifiées dans un Home Assistant d'essai ; la version n'est pas publiée et l'essai sur un vrai panneau reste à faire.

| Point | Statut |
|---|---|
| L'exclusion « un capteur n'a jamais de case, ni cumul ni graphique » est retirée : capteurs et détecteurs se placent comme les autres appareils, ajoutés à la main, et la recherche les liste avec leurs filtres. La génération et les suggestions n'en ajoutent pas. | Décidé le 2026-12-24 (remplace la ligne de « Choisir un appareil ») |
| Compteurs et mises à jour ont des cases, ajoutées à la main ; installer demande la jauge poussée. Pas de case de présence d'une personne. | Décidé le 2026-12-24 |
| La page « Infos » d'un appareil montre ses mesures techniques, en lecture seule. Pas d'image de caméra dans les cases. | Décidé le 2026-12-24 |
| L'énergie a ses cases et ses pages, avec trois vues au choix dans les paramètres. | Décidé le 2026-12-24 |
| L'en-tête d'une pièce montre jusqu'à trois infos choisies, et une valeur anormale en orange. | Décidé le 2026-12-24 (remplace la ligne de « Hiérarchie ») |
| La rangée d'actions devient une barre qui défile : personnes, lumières, scènes et scripts, les évènements du moment devant ; l'ordre se règle dans l'éditeur. | Décidé le 2026-12-24 (remplace « Tout éteindre » en première capsule) |
| Aucun point séparateur « · » dans les textes. | Décidé le 2026-12-24 |
| Chauffage et climatisation n'ont plus de rond marche/arrêt, ni sur la grande cellule ni en plein écran ; « Éteint » est un mode. | Décidé le 2026-12-24 (remplace « radiateur compris ») |
| L'icône d'un ventilateur en marche tourne, sauf sous « moins de mouvement ». | Décidé le 2026-12-24 |
| Le plein écran d'un appareil qui a des réglages ou des mesures a des pages « Réglages » puis « Infos », balayées, avec des points. Les listes plus longues que la place défilent au doigt. | Décidé le 2026-12-24 |

## Créer un écran

| Point | Statut |
|---|---|
| Un écran est généré depuis une pièce puis retouché, ou part de zéro. | Décidé |
| Une fois généré, il est figé : il ne se réorganise pas tout seul. L'onglet propose des suggestions. | Décidé |
| La génération passe par une proposition à valider. | Décidé le 2026-12-22 |
| Les tailles proposées suivent l'usage des 30 derniers jours. | Décidé le 2026-12-22 |
| Un déplacement se pose sur une place libre ou échange avec une cellule de même taille, sans réorganisation automatique. | Décidé le 2026-12-22 |

## Thème et couleur

| Point | Statut |
|---|---|
| Un seul thème : Citron, en clair et en sombre. Le second thème des maquettes, Lin, est abandonné. | Décidé le 2026-12-21 |
| La couleur de Citron se change dans les paramètres : dans une liste de choix, ou en prenant la couleur de son choix. Le jaune reste celle par défaut. | Décidé le 2026-12-21 |
| Le texte posé sur la couleur passe en noir ou en blanc selon sa clarté, et les rayures comme les halos en sont dérivés : une couleur libre reste lisible. | Proposé, non contesté |
| Citron reste un module de code à part, et sa couleur passe par des jetons nommés, jamais écrite en dur dans un carreau. Il n'y a pas de choix de thème en v1 ; un autre thème pourra s'ajouter plus tard. | Proposé, non contesté |
| La couleur se choisit par écran : une pièce peut avoir la sienne. La couleur de l'installation, dans les réglages, est celle des écrans qui n'en ont pas. | Décidé le 2026-12-22 (remplace « la couleur vaut pour toute l'installation », du 2026-12-21) |
| Le mur prend la couleur de l'écran qu'il montre, page « Maison » comprise, et celle d'une autre pièce quand on la visite. L'habillage de l'éditeur garde celle de l'installation ; ses aperçus montrent celle de chaque écran. | Proposé, non contesté |
| Citron s'écrit en Onest, livrée avec l'intégration. | Valeurs des maquettes |
| La planche « Toutes les cellules » sert de référence visuelle, à vérifier avec plusieurs couleurs. | Proposé, non contesté |
| Le mode (clair, sombre, auto) se choisit par écran. | Proposé, non contesté |
| Le mode auto suit le soleil : sombre du coucher au lever. | Décidé le 2026-12-21 |

## Icônes et logo

| Point | Statut |
|---|---|
| Deux styles d'icônes au choix dans les paramètres : les icônes au trait de Zellige, par défaut, ou celles de Home Assistant. | Décidé le 2026-12-21 |
| Les icônes au trait sont publiées dans le dépôt, avec l'affichage mural. | Décidé le 2026-12-21 |
| Le logo : la grille, avec le carreau à poignée dans le grand carré. | Décidé le 2026-12-21 |

## États du mur

| Point | Statut |
|---|---|
| Connexion perdue : le mur garde le dernier état, grisé. | Décidé le 2026-12-21 |
| Une commande s'affiche tout de suite, puis revient en arrière avec « Sans réponse » après 5 s. | Décidé le 2026-12-21 |
| Veille après 1 minute par défaut, sur fond noir. | Décidé le 2026-12-21 |
| Un panneau sans écran attribué affiche un écran d'attente, avec la liste des écrans. | Décidé le 2026-12-21 |

## L'éditeur

Tout ce qui suit vient du premier jet des maquettes, validé avec la spécification de l'éditeur (`specs/003-editor/spec.md`). **Décidé le 2026-12-22.** La spécification dit en plus ce que chaque écran de l'éditeur fait ; le plan en tranche la technique.

- Un habillage clair et neutre plutôt qu'une copie de l'interface de Home Assistant.
- L'aperçu de l'écran en taille réelle, 480 × 480 pour un carré, au format de l'écran sinon, au centre.
- La taille d'une cellule se choisit dans le panneau de droite, ou se tire par quatre poignées sur la case choisie (décidé le 2026-12-22) ; la rangée d'actions se règle en la touchant.
- L'éditeur s'utilise aussi dans une petite fenêtre et au téléphone, et suit le thème sombre de Home Assistant.

Ce que la construction de l'éditeur a fixé, **décidé le 2026-12-22** (détail dans `specs/003-editor/research.md`) :

- Le poids de l'éditeur est limité à 160 ko pour le script et 260 ko en tout, avec une alerte à 144 ko  (R3). Le mur, d'abord à 100 ko et 200 ko, a les mêmes limites depuis le 2026-12-25, pour la 0.6.0.
- La liste de couleurs proposée a huit pastilles provisoires, le jaune de départ d'abord (`#FFE14D`, `#FFB020`, `#FF7A59`, `#F2557A`, `#9B6BFF`, `#4C8DFF`, `#2BB5A0`, `#6CC04A`), plus « Autre couleur » à saisir ; le choix de la liste reste ouvert (R60).
- Il n'y a qu'une adresse pour tous les panneaux, `/zellige_wall` : le panneau retient l'écran qu'on lui a choisi. L'adresse d'un écran précis, `/zellige_wall/<identifiant>` (ou `?screen=<identifiant>`), ouvre cet écran sans rien enregistrer et sans être un panneau de plus : c'est ce que montre « Voir sur le panneau ». Reste à vérifier dans un vrai Home Assistant que le sous-chemin arrive bien au panneau, sinon le repli par `?screen=` suffit (R15, tâche T054).
- La page « Maison » dessinée dans l'aperçu est celle que dessine le mur : qui est à la maison, ce qui est ouvert, la météo, l'heure. Le nombre d'autres écrans est dit dans les réglages de la page (R130).
- Les suggestions sont calculées par le serveur et ne changent jamais un écran toutes seules (R13).

## Découpage prévu

Trois fonctionnalités, à spécifier une par une : l'affichage mural, l'éditeur, les suggestions. Citron arrive avec l'affichage mural, le choix de sa couleur et du style d'icônes avec l'éditeur. **Proposé, non contesté.**

Avant l'éditeur, l'affichage mural se vérifie avec des écrans d'exemple. **Décidé le 2026-12-21.**

## Maquettes

Les maquettes couvrent le mur (pièce, page « Maison », sous-écrans, veille, alerte, connexion perdue, formats), l'éditeur (quinze écrans) et les 33 domaines à cellule dans les deux modes, en Citron et en Lin (abandonné depuis). Elles ne sont pas encore dans ce dépôt public.

## Sur une tablette

Home Assistant garde sa barre latérale autour d'un panneau, et elle prend de la largeur. La voie documentée pour la masquer est le réglage « Always hide the sidebar » du profil, appareil par appareil ; aucun procédé non documenté n'est employé. Détail et sources : [specs/004-screen-formats/spec.md](../../specs/004-screen-formats/spec.md#la-barre-latérale). **Décidé le 2026-12-22.**

## Points ouverts

- Mesurer la fluidité sur un vrai panneau avant de figer les animations (ressorts et ouverture d'un carreau) et la vidéo en direct.
- Regarder sur un vrai panneau ce qui s'affiche autour d'un écran. Le choix est fait depuis le 2026-12-21 : un panneau Zellige, ouvert par l'application compagnon Android ou un navigateur kiosque (voir [AGENTS.md](../../AGENTS.md)). L'essai reste à faire.
- Choisir les couleurs de la liste proposée (les huit pastilles actuelles sont provisoires).
- Confirmer l'écran comme appareil dans Home Assistant (histoire 11 de l'éditeur) : elle change la ligne « Entités propres » d'[AGENTS.md](../../AGENTS.md) et reste dans le dernier lot du plan de l'éditeur, qui ne commence qu'avec cet accord.
- Relire les mots des libellés de l'éditeur, qui sont ceux des maquettes tant qu'on n'en choisit pas d'autres.
