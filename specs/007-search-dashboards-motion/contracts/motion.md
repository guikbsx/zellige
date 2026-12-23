# Contrat : navigation et transitions de l'éditeur

## Un seul point d'entrée

`panel/src/motion.ts` : `withMotion(kind, change)`. Il appelle `change()` tout de suite quand le navigateur n'a pas `document.startViewTransition` ou demande moins de mouvement ; sinon il note `kind` sur la racine du document, lance la transition, et `change` rend la promesse du dessin fini. Aucun autre fichier n'appelle `startViewTransition`.

## Les mouvements

| `kind` | Ce qui bouge |
| --- | --- |
| `push` | la vue entre par la droite ; l'ancienne recule de 30 % et s'assombrit |
| `pop` | l'inverse |
| `grow`, `shrink` | l'aperçu entre sa carte et l'éditeur, le reste en fondu |
| `sheet-up`, `sheet-down` | « Nouvel écran » et les feuilles du téléphone ; la page recule sous « Nouvel écran » |
| `window-in`, `window-out` | une fenêtre, avec un ressort à l'entrée |
| `menu-in`, `menu-out` | un menu, depuis son bouton |
| `column` | le réglage d'une case, dans la colonne |

Durée 0,5 s, courbe `cubic-bezier(0.32, 0.72, 0, 1)`, celles du mur. Position, taille et opacité seulement. Les styles sont posés dans le document de l'iframe, sous `@media (prefers-reduced-motion: no-preference)`.

## Le retour

`go(element, route)` ne change pas. `zellige-panel` tient la pile (`visit`, dans `route.ts`), donne à chaque vue `backName`, le nom à écrire, et écoute `goBack(element)`, ce qu'un appui fait. Tout changement de vue passe par `show()` ; une pile plus courte après `visit` est un retour.

Le nom s'écrit en entier, à la ligne s'il est long. Un lecteur d'écran entend « Retour » puis le nom.

| Vue | Retour |
| --- | --- |
| écran | d'où l'on vient (« Écrans » le plus souvent) |
| réglages d'un écran, suggestions | le nom de l'écran |
| réglages de l'installation, « Maison » | « Écrans » |
| panneaux | la vue qui les a ouverts ; « Plus tard » et « Terminé » y ramènent aussi |
| liste | aucun |
| « Nouvel écran » | « Annuler » |

Le brouillon d'une proposition garde « Retour à la proposition ». La proposition elle-même fait partie de « Nouvel écran » et garde son en-tête.
