# Contrat : navigation et transitions de l'éditeur

## Deux moyens, tous deux en CSS

- **Ce qui apparaît** (menu, fenêtre, « Nouvel écran », feuille, colonne) joue une animation d'entrée, écrite dans `motion.ts` et ajoutée aux styles de l'élément. Rien à appeler à l'ouverture.
- **Ce qui change ou disparaît** passe par `panel/src/motion.ts` : `withMotion(kind, change, hero)`. Il appelle `change()` tout de suite quand le navigateur n'a pas `document.startViewTransition` ou demande moins de mouvement ; sinon il nomme ce qui bouge (`data-motion` dans les vues, `::part` depuis le document, research.md R10), note `kind` sur la racine du document (`data-moving`) et lance la transition. Aucun autre fichier n'appelle `startViewTransition`.

## Les mouvements

| Mouvement | Ce qui bouge |
| --- | --- |
| `push` | la vue entre par la droite ; l'ancienne recule de 30 % et s'assombrit |
| `pop` | l'inverse |
| `grow`, `shrink` | l'aperçu entre sa carte et l'éditeur, le reste en fondu |
| `new-down` | « Nouvel écran » redescend, la page revient en avant (à l'entrée, en CSS : il monte et la page recule) |
| `sheet-down` | une feuille du téléphone redescend |
| `window-out` | une fenêtre s'en va (à l'entrée, en CSS, avec un ressort) |
| `menu-out` | un menu se replie vers son bouton |
| `column` | le réglage d'une case, la rangée ou les suggestions quittent la colonne |

Un menu remplacé par ce qu'on a choisi dedans disparaît sans se replier. Un écran et ses suggestions sont deux faces d'une même vue : la page ne pousse pas.

Durée 0,5 s, courbe `cubic-bezier(0.32, 0.72, 0, 1)`, celles du mur ; le ressort des fenêtres et des menus est `cubic-bezier(0.34, 1.4, 0.64, 1)`, celui des maquettes. Position, taille et opacité seulement. Tout est sous `@media (prefers-reduced-motion: no-preference)`.

Une vue s'ouvre en haut de la page ; au retour, elle revient où on l'avait laissée, ce qui remet la carte d'un écran sous les yeux.

## Le retour

`go(element, route)` ne change pas. `zellige-panel` tient la pile (`visit`, dans `route.ts`), donne à chaque vue `backName`, le nom à écrire, et écoute `goBack(element)`, ce qu'un appui fait. Tout changement de vue passe par `show()` ; une pile plus courte après `visit` est un retour.

Le nom s'écrit en entier, à la ligne s'il est long. Au téléphone, le retour, le nom de l'écran et « … » tiennent sur une ligne : le nom de l'écran va à la ligne dans sa place, « Enregistré » passe dessous. Un lecteur d'écran entend « Retour » puis le nom.

| Vue | Retour |
| --- | --- |
| écran | d'où l'on vient (« Écrans » le plus souvent) |
| réglages d'un écran, suggestions | le nom de l'écran |
| réglages de l'installation, « Maison » | « Écrans » |
| panneaux | la vue qui les a ouverts ; « Plus tard » et « Terminé » y ramènent aussi |
| liste | aucun |
| « Nouvel écran » | « Annuler » |

Le brouillon d'une proposition garde « Retour à la proposition ». La proposition elle-même fait partie de « Nouvel écran » et garde son en-tête.
