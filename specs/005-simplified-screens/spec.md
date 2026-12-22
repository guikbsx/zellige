# Feature Specification: Des écrans plus simples

**Feature Branch**: `005-simplified-screens` (un lot pour le mur, un pour l'éditeur)

**Created**: 2026-12-22

**Status**: à coder

**Input**: « Il faut un peu simplifier chaque écran pour que ça aille mieux et que ce soit plus clair, je trouve que les informations sont peu hiérarchisées. » Les maquettes, hors dépôt, ont été approuvées le 2026-12-22.

Version visée : 0.3.0.

## Trois règles

1. Une seule chose mise en avant par écran : un seul bouton plein à la couleur.
2. La couleur veut surtout dire « allumé ».
3. On ne dit pas deux fois la même chose, et le détail se replie.

## Le mur

**Les carreaux**

- **FR-001** Un carreau allumé est rempli de la couleur de l'écran, et son rond s'inverse (rond foncé, icône à la couleur). « Allumé » est ce qui colore le rond aujourd'hui. Le texte posé sur la couleur passe en noir ou en blanc selon sa clarté, comme ailleurs.
- **FR-002** Un carreau éteint est neutre, son nom atténué, son rond en contour. Un carreau d'action (« Tout éteindre », scène, bouton) est neutre, son nom normal, son rond en contour.
- **FR-003** La ligne d'état disparaît quand elle ne fait que répéter la couleur (allumé, éteint, activé, désactivé). Elle reste quand elle apprend quelque chose (verrouillée, ouvert, lecture en cours, sur sa base…). Les lecteurs d'écran continuent d'entendre l'état.
- **FR-004** Sur la page d'une pièce, le nom de la pièce est retiré du nom d'un appareil de cette pièce (« Plafonnier du salon » devient « Plafonnier »). Jamais d'un nom choisi dans l'éditeur, jamais sur la page « Maison », jamais s'il ne reste rien.

**La jauge**

- **FR-005** La jauge s'arrête sous le titre : à 100 %, le remplissage arrive au bas de la ligne du rond et du nom, qui restent toujours lisibles. Le geste suit la même course, pour que la poignée reste sous le doigt.
- **FR-006** Le remplissage garde ses hachures, aux rayures de la couleur quand il est allumé, grises sinon ; elles restent fixes pendant qu'il bouge. Plus de mot sous le chiffre (« Intensité », « Consigne »). La poignée reste toujours visible, à droite, et la bande grise à zéro reste.

**L'en-tête d'une pièce**

- **FR-007** Il montre le nom, la température et l'heure. La ligne « N lumières allumées » disparaît. Le badge « N ouvertes » et les alertes restent.
- **FR-008** L'humidité n'apparaît que sous 35 % ou au-dessus de 65 %. Le CO₂ n'apparaît qu'au-dessus de 1 000 ppm. Elles s'affichent alors en couleur d'avertissement. Une troisième mesure d'un autre genre (puissance, luminosité…) reste affichée comme avant, puisqu'elle a été choisie. Les mesures n'ont plus de pastille ronde colorée.
- **FR-009** L'en-tête de la page « Maison » ne change pas.

**L'appui long**

- **FR-010** Le titre est le nom seul ; une ligne dessous ne reste que si elle apprend quelque chose (même règle que FR-003).
- **FR-011** La jauge est grande, avec ses hachures, sans étiquette « Intensité » ni « À glisser » ; les boutons − et + sont empilés en bas à droite de la jauge.
- **FR-012** Lumière : les trois blancs en colonne, et un bouton « Couleurs » qui montre les couleurs à leur place, avec le retour. Les autres sous-écrans suivent les mêmes principes : aucune étiquette redondante, le secondaire replié.

## L'éditeur

- **FR-020** Liste des écrans : de grands aperçus ; sous chacun, le nom et l'état du panneau ; le nombre de suggestions en pastille sur l'aperçu ; toute la carte ouvre l'écran. « Nouvel écran » est le seul bouton à la couleur, les réglages sont une icône. Disparaissent : les filtres, la ligne de compte, le mode, le nombre de pages, « Modifier ».
- **FR-021** Un écran : en haut, retour, nom, « Enregistré », puis « Voir sur le panneau », les réglages et un menu « … » qui porte « Supprimer cette page ». Les pages en un sélecteur au-dessus de l'aperçu, l'aperçu au centre. La bascule clair et sombre disparaît : l'aperçu suit le mode de l'écran.
- **FR-022** La colonne de droite montre une seule chose à la fois. Sans case choisie : la carte des suggestions s'il y en a, puis « Ajouter un appareil » (recherche, appareils pas encore placés), et « Sur une autre page » replié. Avec une case choisie : son icône et son nom, le champ « Nom », la taille en trois formes, une ligne courte, l'icône, et « Retirer de l'écran » en bas. L'identifiant de l'entité disparaît.
- **FR-023** Réglages d'un écran : une colonne étroite de lignes groupées. « Écran » (nom, pièce), « Apparence » (format en quatre formes, couleur en pastilles, mode), « Le reste » (en-tête, panneau, appareil Home Assistant, dépliés à la demande), puis « Supprimer l'écran ». Les paragraphes d'explication disparaissent ; les confirmations restent.
- **FR-024** Nouvel écran : « Quelle pièce ? » en grille, « Quel format ? » en quatre formes, un seul bouton « Créer l'écran avec N appareils », et « Ou partir d'un écran vide » en lien. Le mode n'est plus demandé : il part sur « Auto ».
- **FR-025** Les réglages de l'installation, le branchement d'un panneau et les suggestions suivent les trois règles : textes courts, une seule action mise en avant.

## Ce qui ne change pas

La grille, les formats, les trois tailles, les gestes, le sens sûr et le sens risqué, ce que le rond de l'icône fait, les données enregistrées (aucune migration : on revient à la 0.2.0 sans rien perdre), le budget de poids et le plancher des navigateurs (Chrome 67 pour le mur).
