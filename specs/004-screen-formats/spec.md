# Feature Specification: Formats d'écran

**Feature Branch**: `004-screen-formats` (le lot des fondations est sur `formats-foundations`)

**Created**: 2026-12-22

**Status**: Lot des fondations fait ; le mur et l'éditeur restent ([tasks.md](./tasks.md))

**Input**: « Chaque écran doit pouvoir choisir un format, pour les tablettes Android et les autres appareils qui ne sont pas carrés. »

Version visée : 0.2.0. Zellige 0.1.0 est publiée : des écrans enregistrés existent.

## Ce qui est décidé

Décidé le 2026-12-22. Ces points remplacent « une page reste un carré » (décision du 2026-12-21).

1. Trois formats par écran : **carré** 4 colonnes × 3 rangées (inchangé, au pixel près), **portrait** 4 × 6, **paysage** 6 × 3. Les cellules restent carrées, dans les mêmes trois tailles (1×1, 2×1, 2×2).
2. La grille d'un format est la même sur tous les appareils : les cellules ne changent jamais de place d'un appareil à l'autre.
3. Remplissage en portrait et en paysage : les cellules prennent la plus grande taille possible en restant carrées ; la page va jusqu'aux bords (fond, en-tête sur toute la largeur) ; la place qui reste élargit un peu les espaces entre les cellules jusqu'à une limite, puis les marges ; la grille reste centrée. Pas de bandes vides.
4. Le format se choisit à la création d'un écran et se change dans ses réglages. Les écrans existants restent carrés.
5. Vers un format plus grand, chaque cellule garde sa place. Vers un format plus petit, les cellules qui ne tiennent plus retournent dans « Pas encore placés », après confirmation. Jamais de réarrangement silencieux.
6. La page « Maison » a une version par format, remplie au départ comme la carrée. La page commune et la page propre à un écran gardent leur sens, par format.
7. Home Assistant garde sa barre latérale, qui prend de la largeur : on cherche la façon documentée de la masquer (voir plus bas).

## Histoires

### 1. Choisir le format en créant un écran (P1)

En créant un écran (depuis une pièce ou vide), on choisit carré, portrait ou paysage ; carré est proposé. La proposition remplit la grille du format.

**Essai** : créer un écran portrait depuis une pièce de quinze appareils : les appareils tiennent sur une page de 4 × 6.

### 2. Le mur remplit la tablette (P1)

Un écran portrait ou paysage occupe toute la surface que Home Assistant laisse au panneau.

**Essai** : sur 800 × 1280, puis 1280 × 800, aucune bande vide, cellules carrées, mêmes places.

### 3. Changer le format d'un écran (P2)

Dans les réglages d'un écran. Si des cellules ne tiennent pas, l'éditeur les nomme et demande confirmation. Refuser ne change rien.

**Essai** : passer un écran portrait plein en paysage : les cellules des rangées 4 à 6 sont annoncées, et après accord elles sont dans « Pas encore placés » ; les autres n'ont pas bougé.

### 4. La page « Maison » de chaque format (P2)

La page « Maison » d'un écran portrait ou paysage est celle de la carrée tant qu'on ne l'a pas retouchée dans ce format.

**Essai** : ajouter une cellule à la page « Maison » carrée : elle apparaît aussi sur un écran portrait. Retoucher la page « Maison » portrait : la carrée ne bouge pas.

### 5. Masquer la barre latérale sur la tablette (P3)

La personne suit quelques réglages documentés, et la tablette ne montre plus que Zellige.

## Exigences

- **FR-001** : un écran porte un format, `square`, `portrait` ou `landscape` (noms définitifs). Sans format, il est carré.
- **FR-002** : la grille d'un format (4 × 3, 4 × 6, 6 × 3) borne ses pages, sa page « Maison » propre et la page « Maison » de ce format. Le serveur refuse à l'écriture une cellule qui n'y tient pas, et l'écarte à la lecture sans l'effacer du fichier.
- **FR-003** : le carré se dessine comme en 0.1.0, au pixel près.
- **FR-004** : en portrait et en paysage, la page est dessinée aux mesures du carré (cellules de 104 px, gouttière de 10 px, en-tête, points de pages), agrandie d'un seul facteur, le plus grand qui fait tenir la grille. La place qui reste dans un sens va aux espaces entre cellules, jusqu'à 20 px (Par défaut), puis aux marges, par moitiés.
- **FR-005** : en portrait et en paysage, le mur montre une seule page à la fois, qui remplit tout (Par défaut : conséquence de « la page va jusqu'aux bords »).
- **FR-006** : la proposition et les suggestions utilisent la capacité du format (12, 24 ou 18 places). Une page proposée compte au plus une grande cellule pour 6 places : 2, 4 ou 3 (Par défaut ; le carré garde sa règle des deux grandes).
- **FR-007** : la page « Maison » commune garde ses cellules carrées ; chaque autre format a les siennes, qui suivent la carrée tant qu'elles n'ont pas été écrites (Par défaut). La météo est la même pour tous. Une page « Maison » propre est au format de son écran.
- **FR-008** : un changement de format n'enlève des cellules que par une écriture que l'administrateur a confirmée ; le serveur ne déplace ni n'enlève jamais rien de lui-même.
- **FR-009** : un client 0.1.0 resté ouvert, qui n'envoie pas de format, ne change le format d'aucun écran et n'efface aucune page « Maison » d'un autre format.
- **FR-010** : supprimer un écran retire ses cellules de toutes les pages, pages « Maison » de chaque format comprises.

## Cas limites

- Appareil d'une autre forme que le format (écran paysage sur tablette debout) : la page va toujours jusqu'aux bords, la grille est plus petite et centrée.
- Panneau portrait qui visite une pièce carrée : la pièce se dessine dans son propre format (Par défaut).
- Portrait vers paysage : ni l'un ni l'autre ne contient le second ; la règle 5 s'applique.
- Aperçu de l'éditeur : au format de l'écran.

## Revenir à 0.1.0

Le fichier passe de `zellige.layout` 1.2 à 1.3. Vérifié avec le code de Home Assistant 2026.12.3 (`helpers/storage.py`) et le code de 0.1.0 :

- Devant une version mineure plus récente, `Store` ne refuse pas : il appelle la migration de la version ancienne, **réécrit le fichier en 1.2** avec le même contenu, puis le rend à lire. Seule une version majeure plus récente est refusée.
- Zellige 0.2.0 n'écrit ni `format` pour un écran carré, ni `formats` tant qu'aucune page « Maison » d'un autre format n'a été retouchée. **Une installation qui n'a pas utilisé les nouveaux formats revient donc en 0.1.0 sans rien perdre et sans rien faire.**
- Dès qu'un écran portrait ou paysage (ou une page « Maison » d'un autre format) existe, 0.1.0 refuse le document : le mur et l'éditeur ne s'ouvrent pas. Rien n'est effacé ; repasser en 0.2.0 retrouve tout.
- Attention, le message que 0.1.0 affiche alors (« Les écrans Zellige enregistrés sont illisibles ») propose entre autres de supprimer Zellige : **ne pas le faire**, cela efface le fichier.

Une version majeure aurait évité la réécriture de l'en-tête, mais aurait fait refuser le fichier par 0.1.0 même sans aucun nouveau format : écarté.

## La barre latérale

Ce que la documentation dit, lu le 2026-12-22. Rien n'a été essayé sur une vraie tablette.

- **Réglage documenté, par appareil** : profil de l'utilisateur, « This browser » (« This mobile app » dans l'application), « Always hide the sidebar ». La barre ne prend plus de largeur, comme sur un téléphone ([documentation de Home Assistant](https://github.com/home-assistant/home-assistant.io/blob/08fc5a5d5d5e0d9ecaf0efc3299faf8a9bb6dc11/source/dashboards/customizing-the-sidebar.markdown?plain=1#L92)). C'est la voie à conseiller.
- **La rouvrir** : la documentation renvoie au bouton en haut à gauche, qu'ont les pages de Home Assistant mais pas le mur de Zellige. Dans l'application compagnon, on peut donner à un geste l'action « Show sidebar » (Réglages, application compagnon, Gestes) ([documentation de l'application](https://github.com/home-assistant/companion.home-assistant/blob/5ef79e19e20c2a6e1beafdc02ced23129deb88be/docs/integrations/gestures.md?plain=1#L29)).
- **Android, en plus** : l'application peut servir d'écran d'accueil et garder l'écran allumé ([documentation](https://github.com/home-assistant/companion.home-assistant/blob/5ef79e19e20c2a6e1beafdc02ced23129deb88be/docs/integrations/android-home-app-launcher.md?plain=1#L56)). Son réglage « Fullscreen » masque les barres d'Android, pas celle de Home Assistant ; il est dans [l'application](https://github.com/home-assistant/android/blob/f90307c61e8ec6316155ca01911018d12d203817/app/src/main/res/xml/preferences.xml#L44) et la documentation du site ne le décrit pas. Je n'ai trouvé aucun mode kiosque dans l'application Android qui masque la barre de Home Assistant.
- **iPad et iPhone** : l'application a un mode kiosque documenté qui masque la barre ([documentation](https://github.com/home-assistant/companion.home-assistant/blob/5ef79e19e20c2a6e1beafdc02ced23129deb88be/docs/integrations/ios-kiosk-mode.md?plain=1#L54)).
- **Écarté** : les modules tiers « kiosk-mode » (HACS), qui retouchent les pages de Home Assistant par des procédés non documentés.

Aucun code n'est nécessaire. Le mode d'emploi va dans le README (lot D de [tasks.md](./tasks.md)).

## Réussite

- **SC-001** : les écrans d'une installation 0.1.0 sont identiques après la mise à jour, au fichier et à l'image près.
- **SC-002** : sur 800 × 1280 et 1280 × 800, avec et sans barre latérale, la page touche les quatre bords et les cellules sont carrées.
- **SC-003** : aucun changement de format ne perd une cellule sans que l'administrateur l'ait confirmé.
- **SC-004** : le mur reste sous 100 ko de scripts, l'éditeur sous 160 ko.

## À trancher

- La constitution (principe II) impose encore la grille 4 × 3 : un amendement, dans sa propre pull request, est proposé dans [plan.md](./plan.md#constitution-check).
- Les trois « Par défaut » des exigences : la limite de 20 px entre cellules (FR-004), le plafond de grandes cellules (FR-006), la page « Maison » d'un format qui suit la carrée jusqu'à sa première retouche (FR-007).
- Un moyen de rouvrir la barre latérale depuis le mur, en plus du geste de l'application : depuis un iframe, ce serait un procédé non documenté (règle B-24). Rien n'est prévu.
