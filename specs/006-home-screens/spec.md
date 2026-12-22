# Feature Specification: Actions, pièces, « Maison », formes et panneaux

**Feature Branch**: `006-home-screens` (un lot de fondations, puis le mur et l'éditeur)

**Created**: 2026-12-22

**Status**: à coder

**Input**: demandes après l'essai en vrai de la 0.3.0, validées sur maquettes le 2026-12-22 (« lance »). Les maquettes sont hors dépôt.

Version visée : 0.4.0. Des écrans enregistrés par la 0.3.0 existent : ils doivent s'ouvrir sans rien perdre.

## La rangée d'actions

- **FR-001** Entre le titre et les cases, chaque écran peut porter une rangée d'actions en **capsules** : icône et nom côte à côte. Au plus trois sur un écran carré, davantage quand la largeur le permet. Les cases gardent leur taille.
- **FR-002** Par défaut, un écran qui a des lumières porte « Tout éteindre », qui devient « Tout allumer » quand tout est éteint. Elle vaut pour les lumières des pièces de l'écran, ou de toute la maison s'il n'en a aucune. La petite case « Tout éteindre » existante devient cette capsule.
- **FR-003** On peut y mettre : cette action sur les lumières, une scène, un script, une automatisation (la lancer), un bouton, ouvrir ou fermer les volets des pièces de l'écran, mettre la musique en pause. L'éditeur propose ce qui va avec les pièces de l'écran.
- **FR-004** Jamais d'action à sens risqué dans la rangée : ni serrure, ni garage, portail ou vanne à ouvrir, ni alarme à désarmer, ni sirène.
- **FR-005** Une rangée vide ne prend aucune place.

## Les pièces d'un écran

- **FR-010** Un écran se crée depuis **aucune, une ou plusieurs pièces**. Sans pièce, c'est un écran libre pour toute la maison.
- **FR-011** Avec plusieurs pièces, la proposition fait au moins une page par pièce, et les noms d'appareils gardent ce qui les distingue. L'en-tête montre le nom de l'écran ; température, humidité et CO₂ ne viennent que de capteurs choisis.
- **FR-012** La liste « Quelles pièces ? » est à choix multiple ; une pièce qui a déjà un écran reste proposée. Le nom de l'écran est proposé d'après les pièces et se modifie.
- **FR-013** Les suggestions suivent toutes les pièces de l'écran ; un écran sans pièce n'en a pas.

## L'écran « Maison »

- **FR-020** La page « Maison » disparaît des écrans. À sa place, l'application génère **un écran « Maison »**, géré toute seule : on ne le retouche pas. On peut y masquer une pièce, ou le dupliquer pour en faire un écran à soi.
- **FR-021** Il montre, par pièce, ses appareils recommandés : ce qui sert le plus d'après l'usage, les lumières, le chauffage, les volets, la musique, les ouvertures. En-tête : qui est à la maison, la météo, l'heure. Rangée d'actions de la maison.
- **FR-022** Sur un petit écran fixe (le panneau carré), un **résumé par pièce** : nom, température, les lumières en un seul bouton, puis deux lignes au plus, ce qui ne va pas d'abord. Chaque carte porte un chevron et ouvre la pièce ; les cartes se feuillettent sur le côté.
- **FR-023** Sur un écran qui défile (tablette, ordinateur, téléphone), une **section par pièce** avec ses appareils, qu'on fait défiler de haut en bas. Le titre de la section ouvre la pièce. Cette vue n'a pas de grande jauge ni de forme haute : un appui agit, un appui long ouvre le contrôle en plein écran, pour que le doigt fasse défiler sans rien régler.
- **FR-024** Toucher une pièce ouvre son écran, avec une flèche de retour. S'il n'y a pas d'écran pour elle, l'application le compose avec les appareils recommandés.
- **FR-025** L'ouverture et le retour glissent comme sur iOS : la nouvelle vue entre par la droite pendant que l'ancienne recule et s'assombrit ; l'inverse au retour. Seuls la position et l'opacité bougent ; rien ne bouge quand l'appareil demande moins de mouvement.
- **FR-026** Chaque écran de pièce porte dans son en-tête un bouton « maison » qui ouvre « Maison » ; on revient à son écran par le retour, ou tout seul après un moment sans toucher.
- **FR-027** Une page « Maison » que la personne avait retouchée est gardée comme un écran à part : rien n'est perdu.

## Les formes

- **FR-030** Quatre formes : petit 1×1, large 2×1, **haut 1×2**, grand 2×2.
- **FR-031** La forme haute est une jauge fine, à la manière du centre de contrôle de l'iPhone : le rond et le nom en haut, la jauge dessous, ses hachures, sa poignée **sur le côté droit** comme sur le grand carreau.
- **FR-032** La forme large porte des boutons quand l'appareil s'y prête : volet (monter, arrêter, descendre), thermostat (moins, plus), musique (précédent, pause, suivant), lumière (moins, plus). Aucun curseur horizontal.
- **FR-033** Seules les formes utiles à un appareil sont proposées.

## L'éditeur

- **FR-040** Une case choisie dans l'aperçu montre **quatre poignées**. Tirer un côté agrandit ou réduit la case de ce côté et l'accroche à une forme permise. Si la place est prise, rien ne bouge et la case qui gêne s'entoure. Rien ne se réarrange tout seul. Un appui simple sur une poignée bascule la dimension. Zone tactile d'au moins 44 px ; le choix de la forme par boutons reste, pour le clavier et les petits écrans.
- **FR-041** La rangée d'actions se règle en la touchant dans l'aperçu : actions choisies (ordre, retirer) et actions proposées.
- **FR-042** « Nouvel écran » : « Quelles pièces ? » à choix multiple, nom, format.

## Les panneaux

- **FR-050** Un panneau se **supprime même branché**, après confirmation. Il affiche alors « Panneau supprimé », avec « Le rebrancher » ; il ne revient pas tout seul dans la liste. « Oublier » disparaît au profit de « Supprimer ».
- **FR-051** À côté de « Brancher un panneau », un bouton **« Dissocier le panneau »** : le panneau reste connu et revient à la liste des écrans.

## Ce qui ne change pas

Les gestes, le sens sûr et le sens risqué, les formats, Citron et les hachures, le plancher des navigateurs (Chrome 67 pour le mur), le budget de poids.

## Ce qui change dans les règles

La constitution dit qu'une page ne défile jamais de haut en bas : la vue en sections de « Maison » fait exception, faute de jauge à glisser (FR-023). Ses tailles de carreaux gagnent le 1×2, et le 2×1 peut porter des boutons. À amender dans sa propre pull request.

## Choix par défaut

| Sujet | Choix |
| --- | --- |
| Téléphone | Les sections, comme la tablette. |
| Panneau carré | Le résumé par pièce. |
| Retour automatique à son écran | Au même délai que la veille. |
| Actions de « Maison » | « Tout éteindre », puis les scènes et scripts de la maison que la personne ajoute. |
