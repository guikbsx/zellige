# Ce que le mur lit et fait de plus

Cinq choses changent pour le mur (spécification 003, « Ce que le mur lit déjà, et ce qui change »). Quatre sont ici, la cinquième (l'écran comme appareil) est le lot 16. Le mur reste ouvert à tous les comptes, absent de la barre latérale, dans un iframe (contrat de la [spécification 002](../../002-wall-display/contracts/wall.md), inchangé).

## 1. Une page « Maison » propre à un écran

`pagesOf(layout, own, shown)` choisit la page « Maison » de l'écran : `own.home` quand il n'est pas `null`, sinon `layout.home`. Il en va de même pour la météo de son en-tête. Le carreau de pièce de l'écran affiché reste masqué, qu'il soit sur la page commune ou sur la page propre. Rien d'autre ne change : l'en-tête de la page « Maison » reste celui que le mur dessine (qui est à la maison, ce qui est ouvert, la météo, le retour vers la pièce du panneau et l'heure ; il ne dit pas combien d'autres écrans existent, `research.md`, R80 et R130).

## 2. Rappeler les lumières allumées

La veille ne dessine plus le point de couleur ni le nombre de lumières quand `remind_lights` vaut `false` (ED-5). Absent ou `true` : comme aujourd'hui. L'heure, elle, reste, avec la date et la température. (La veille de la spécification 002 n'a pas de point de couleur : ce qui disparaît est la phrase du nombre, « 2 lumières allumées » ou « Tout est éteint ».) Les lumières elles-mêmes ne changent rien à l'alerte ni à « Tout éteindre ».

## 3. S'ouvrir sur l'écran demandé : `/zellige_wall/<id>`

Home Assistant pose `route` sur l'élément du mur (B-02). Quand `route.path` est `/<id>` et que cet écran existe, le mur s'ouvre sur lui, pour cette fenêtre seulement :

- il n'écrit **pas** `zellige.wall.screen` : ce que les vrais panneaux ont retenu, et ce que le navigateur de l'administrateur avait retenu, ne change pas ;
- il ne se signale **pas** (voir 4) : une fenêtre de contrôle n'est pas un panneau ;
- il ne propose pas de liste d'écrans à toucher : c'est un aperçu, il n'y a rien à retenir ;
- un `<id>` inconnu donne l'écran d'attente, comme un écran supprimé.

Si l'essai dans le Home Assistant de développement montre que Home Assistant ne transmet pas les sous-chemins d'un panneau personnalisé, le repli est le même comportement lu dans la requête de l'adresse (`?screen=<id>`), par le module `parent.ts`, qui est le seul à toucher à la fenêtre parente (B-24). La tâche de vérification du lot 4 (T054) tranche.

**Le repli est déjà écrit** : le mur lit les deux, le chemin de `route` d'abord, puis `?screen=<id>` (`screenInAddress` de `parent.ts`, qui lit l'adresse de la page autour de l'iframe, et à défaut la sienne). Les deux ouvrent le mur de la même façon, sans rien écrire ni se signaler. L'essai ne change donc rien au mur : il dit laquelle des deux adresses l'éditeur écrit dans « Voir sur le panneau » (lot 7), et laquelle des deux lignes de [names.md](./names.md) reste. Une seule des deux est publiée ; l'autre se retire (un fichier, `frontend/wall/src/address.ts`, et sa ligne de test).

## 4. Se signaler

Le mur envoie `zellige/panels/ping` ([websocket.md](./websocket.md)) :

| Quand | Avec |
| --- | --- |
| au démarrage, dès que la connexion est établie | l'écran retenu, ou `null` |
| à chaque fois que l'écran affiché change | le nouvel écran, ou `null` |
| à chaque fois que la page en vue change, ou que le panneau s'endort ou se réveille (lot 16) | la page et la veille de maintenant |
| toutes les 30 s, y compris pendant la veille | l'écran affiché, la page et la veille |

Depuis le lot 16 chaque signal porte aussi `page` (`"1"` à `"5"`, `"home"`, ou `null`) et `asleep` ([websocket.md](./websocket.md)). `page` est celle **de gauche en vue** quand plusieurs pages sont côte à côte, et `null` tant que le panneau ne montre pas une page de son propre écran (il visite une autre pièce, la liste des écrans est ouverte). Au démarrage deux signaux partent : l'un tout de suite (`page: null`, les écrans ne sont pas arrivés), l'autre dès qu'ils sont là.

Il n'envoie rien : sans connexion (le prochain signal part à la reconnexion), quand l'adresse portait un écran (point 3), ou quand la commande répond `not_loaded` ou `limit_reached` (il n'insiste pas avant 30 s). Un échec est silencieux : le mur n'affiche jamais d'erreur à cause d'un signal. L'identifiant du panneau (`zellige.wall.panel`) est tiré au hasard au premier démarrage, avec `crypto.getRandomValues` quand il existe et un tirage de repli sinon (Chrome 67 l'a), jamais dérivé d'une adresse ou d'un compte.

Aucune donnée personnelle ne part : l'identifiant est un hasard, l'écran est un identifiant du document, l'heure est celle du serveur.

## 5. Ce que le mur ne fait toujours pas

- Il n'écrit rien dans Home Assistant, sauf ce signal (spécification 002, FR-027 : les actions sur les appareils sont celles de l'utilisateur).
- Il ne règle pas la luminosité du matériel (spécification 002, R26) ; la veille reste un fond noir.
- **Lot 16 : le voile.** Il dessine un voile noir par-dessus lui-même, plus ou moins dense selon le niveau de « Luminosité » de l'écran du panneau (`zellige/display/subscribe`, [websocket.md](./websocket.md)) : 100 ne change rien, 0 est la densité de `MAX_VEIL` (0,35), jamais plus, pour que l'heure reste lisible (`wall/test/dimming.test.ts`). Le voile couvre tout, la veille et l'alerte comprises ; il laisse passer les touches ; il n'a pas de flou ; il change en 0,8 s, ou d'un coup sous `prefers-reduced-motion`. Il suit l'écran **retenu par le panneau**, même pendant qu'il visite une autre pièce. **Une fenêtre ouverte sur l'adresse d'un écran** (point 3) **n'est pas assombrie** : c'est un coup d'œil, pas un panneau.
- Il ne charge rien d'Internet.

## Un mur de l'ancienne version

Un panneau reste sur son ancien script tant qu'il n'a pas rechargé en veille. Il reçoit alors le document enrichi sans erreur : il ignore `rev`, `remind_lights` et `home`, il montre la page commune et toujours les lumières, et il ne se signale pas (l'éditeur le dit « Aucun panneau » jusqu'à son rechargement). Rien ne casse. L'empreinte `wall` de l'événement `layout/subscribe` le fait recharger à sa prochaine veille.
