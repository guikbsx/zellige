# Couverture des maquettes de l'éditeur

Les quinze maquettes de l'éditeur, ED-1 à ED-15, ont été validées. Elles ne sont pas dans le dépôt public (voir [decisions.md](../../docs/produit/decisions.md), « Maquettes ») : ce tableau dit, pour chacune, ce qu'elle montre et quelle histoire et quelles exigences de la [spécification](./spec.md) la couvrent. Aucune n'est laissée sans couverture.

## Une maquette, ses histoires, ses exigences

| Maquette | Ce qu'elle montre | Histoires | Exigences | Écart signalé |
| --- | --- | --- | --- | --- |
| **ED-1** Liste | La liste des écrans en cartes (aperçu, nom, état du panneau, thème et mode, pages, suggestions), le filtre « Avec suggestions », « Nouvel écran », le bandeau « Brancher un panneau » | 3, 8, 9 | FR-009, FR-010, FR-012, FR-047, FR-052 | Choix de thème (Lin) ; « chaque écran apparaît aussi comme un appareil » (histoire 11) |
| **ED-2** Nouvel écran | La fenêtre de création : « Depuis une pièce » ou « Écran vide », les pièces sans écran, le mode, le résumé de ce qui sera placé | 1, 7 | FR-013, FR-014, FR-015 | Choix de thème (Lin) |
| **ED-3** Éditeur | Trois colonnes : appareils de la pièce, aperçu 480 × 480 clair ou sombre, réglages du carreau (nom, taille, icône, retirer) ; indicateur « Enregistré » ; « Voir sur le panneau » et « Réglages » ; bannière de suggestions | 2, 9 | FR-003, FR-023 à FR-026, FR-029, FR-031 | « Voir sur le panneau » : lecture posée par défaut |
| **ED-4** Suggestions | Le panneau de suggestions : un appareil nouveau (Ajouter, Autre taille, Ignorer), un appareil injoignable (Retirer, Garder), « suggestions ignorées », la place en pointillés dans l'aperçu | 9 | FR-049 à FR-052 | Fonction à part dans `AGENTS.md` |
| **ED-5** Réglages | Les réglages d'un écran : apparence (thème, mode), veille et rappel des lumières, en-tête, panneau (état, adresse, compte), appareil Home Assistant, régénérer, supprimer | 5, 8, 11, 3 | FR-040 à FR-042, FR-046, FR-047, FR-053, FR-020, FR-022 | Thème ; adresse par écran ; compte « Changer » ; appareil avec trois entités ; troisième mesure absente |
| **ED-6** Déplacer | Un carreau en déplacement : les quatre règles (place libre, même taille, autre taille, autre page), la place visée, « Annuler le déplacement » | 2 | FR-027 | |
| **ED-7** Page pleine | La fenêtre « Salon 1 est pleine » et ses trois choix | 2, 9 | FR-028 | |
| **ED-8** Proposition | La proposition de génération : les pages en aperçu, comment les tailles sont choisies (usage des 30 derniers jours), pourquoi chaque taille, « Annuler », « Retoucher d'abord », « Valider » | 1, 3 | FR-016 à FR-020 | |
| **ED-9** Maison | La page « Maison » : « Pièces et scènes », la pièce masquée, « Commune » ou « Propre à cet écran », « Affichée sur » | 4 | FR-036 à FR-039 | Page propre à un écran ; pièces sans écran dans l'exemple |
| **ED-10** Brancher | Le guide « Brancher un panneau » en quatre étapes : compte, écran à afficher, adresse, attente | 8 | FR-046 à FR-048 | Adresse par écran ; compte |
| **ED-11** Vide | L'état sans écran : « Aucun écran mural pour l'instant », « Créer mon premier écran », les trois étapes | 1 | FR-011 | |
| **ED-12** Fenêtres | Quatre petites fenêtres : ajouter une scène ou une action, choisir une icône, supprimer l'écran, régénérer depuis la pièce | 7, 2, 3 | FR-031, FR-033, FR-022, FR-020 | Texte de suppression sur la page « Maison » |
| **ED-13** Sombre | L'éditeur dans le thème sombre de Home Assistant | 10 | FR-055 | |
| **ED-14** Téléphone, liste | La liste des écrans sur téléphone | 10, 3 | FR-054, FR-009 | Choix de thème (Lin) |
| **ED-15** Téléphone, éditeur | L'éditeur sur téléphone : aperçu réduit, feuille du carreau, barre du bas, appui long qui déplace | 10, 2 | FR-054, FR-056, FR-024 | |

## Ce qui est décidé mais qu'aucune maquette ne montre

| Sujet | Source | Histoire | Exigence |
| --- | --- | --- | --- |
| Couleur de Citron, dans une liste ou libre, et style d'icônes | `decisions.md` (Thème et couleur, Icônes) | 6 | FR-043 à FR-045 |
| Troisième mesure de l'en-tête (CO₂, puissance, luminosité) | `domaines.md` (sensor) | 5 | FR-040, FR-042 |
| Météo de l'en-tête « Maison » | Spécification 002 (hypothèses) | 4 | FR-037 |
| Les trois niveaux de ce que l'éditeur propose | `domaines.md`, règle 7 | 1, 7 | FR-015, FR-032, FR-034 |
| Dupliquer un écran | Aucune source ; posé par défaut | 3 | FR-021 |
| Supprimer une page, réordonner les pages | Aucune source ; posé par défaut | 4 | FR-036 |
| Fenêtre entre téléphone et ordinateur | `decisions.md` (« petite fenêtre ») | 10 | FR-054 |
| Droits d'administrateur | `AGENTS.md` (Comptes et adresses) | 1 | FR-001 |

## Relecture du lot 15 (T172, SC-014)

Le 2026-12-22, chaque maquette a été relue contre ce qui est écrit **et contre l'éditeur construit** : les textes de chaque maquette ont été comparés un à un au catalogue de textes (`fr.json`), puis les écrans qui prêtaient à doute (ED-3, ED-5, ED-9) ont été regardés côte à côte dans un navigateur, avec un faux serveur. Ce n'est pas la relecture d'un vrai panneau ni d'un vrai Home Assistant : voir « Ce que seule la personne… » dans [quickstart.md](./quickstart.md).

Trois mots : **couvert** (la maquette et l'éditeur disent la même chose), **couvert autrement** (la fonction est là, sous une autre forme ou avec d'autres mots), **pas couvert** (absent, avec la raison : **décision** écrite, ou **oubli**). Les noms et les chiffres des maquettes (Salon, Cuisine, Interrupteur du salon, les pourcentages) sont des exemples : aucun n'est comparé.

| Maquette | Couvert | Couvert autrement | Pas couvert | Corrigé au lot 15 |
| --- | --- | --- | --- | --- |
| **ED-1** Liste | Les cartes (aperçu, nom, état du panneau, mode, pages, suggestions), le filtre « Avec suggestions », « Nouvel écran », le bandeau « Brancher un panneau » | « Citron · mode auto » est devenu « Mode auto » (un seul thème) ; le bandeau parle de « l'adresse du mur », une seule pour tous les panneaux (R15), et non de « l'adresse de l'écran » | Le choix de thème Lin (**décision** : Lin est abandonné, `decisions.md`) ; « Chaque écran apparaît aussi comme un appareil dans Home Assistant » (**décision** : histoire 11, lot 16, qui attend l'accord du mainteneur) | |
| **ED-2** Nouvel écran | « Depuis une pièce » et « Écran vide », les pièces sans écran, le mode, « Seront placés : … », « Annuler » et « Générer l'écran » | La phrase de l'écran vide (« Une page blanche que tu remplis toi-même » au lieu de « Tu poses les cellules une par une ») : un mot différent, pas une fonction | Le choix de thème (**décision**, comme ED-1) | |
| **ED-3** Éditeur | Les trois colonnes, l'aperçu clair ou sombre, les réglages de la cellule (nom, taille, icône, retirer), « Enregistré », « Voir sur le panneau », « Réglages », la bannière de suggestions | Les trois phrases de taille sont dites **par domaine** (`editor_size_<gabarit>_<taille>`) et non les mêmes pour tous, de même que ce que fait un appui long (`editor_tile_press_*`) : le niveau de contrôle dépend du domaine (FR-025) ; « Appareils · Salon » au lieu de « Appareils du Salon » | La pastille « Citron · auto » près du titre (**décision** : un seul thème, le mode est dans les réglages) | La ligne « 1 nouvel appareil, 1 injoignable » de la bannière manquait : **oubli**, ajouté (`editor_suggest_banner_*`) |
| **ED-4** Suggestions | Le panneau, la carte d'un appareil nouveau (« Ajouter », « Autre taille », « Ignorer »), celle d'un appareil injoignable (« Retirer de la page », « Garder »), « suggestions ignorées » et leur reprise, la place en pointillés | « Injoignable » pour « Indisponible » ; « Dans la pièce depuis 2 jours » pour « Une lumière a rejoint la pièce Salon il y a 2 jours » : des mots, pas une fonction | | |
| **ED-5** Réglages | Le mode, la veille, le rappel des lumières, l'en-tête (température, humidité, troisième mesure), l'état du panneau, « Régénérer depuis la pièce », « Supprimer l'écran » (et « Dupliquer l'écran » en plus) | Le thème est retiré (**décision**, Lin abandonné) ; les capteurs de l'en-tête sont montrés par leur nom, et non par leur identifiant ; l'adresse à copier et le compte « panneaux · Changer » deviennent le bouton « Brancher un panneau », qui ouvre le guide d'ED-10 (**décision** : une seule adresse pour tous les panneaux et pas de compte créé par l'éditeur, R15, R70, FR-047) ; l'aide du rappel des lumières dit ce que fait le mur (« une phrase dit combien de lumières sont allumées »), et non « un point de couleur » : le mur fait foi | Le bloc « Appareil Home Assistant » et ses trois entités (**décision** : histoire 11, lot 16, qui attend l'accord du mainteneur) | |
| **ED-6** Déplacer | Le déplacement, les quatre cas, la place visée, « Annuler le déplacement » | « Le Chauffage viendra ici » et « Relâche pour échanger… » sont dits par `editor_drag_now_*` | | La phrase « Les autres cellules ne se réorganisent jamais toutes seules » manquait : **oubli**, ajoutée (`editor_drag_rules_note`) |
| **ED-7** Page pleine | La fenêtre « {page} est pleine » et ses trois choix (une autre page, réduire une cellule, une nouvelle page) | « Réduire {cellule} » dit ce qui se perd (la jauge, l'état écrit) avec d'autres mots | | |
| **ED-8** Proposition | Les pages en aperçu, les cinq premières cellules avec leur raison, l'usage des 30 derniers jours, « Annuler », « Retoucher d'abord », « Valider » | Les raisons sont dites avec les chiffres réels (« Réglé 23 fois en 30 jours ») | | La phrase « Après validation » disait « rien ne bouge » parce que les suggestions n'existaient pas au lot 6 : elle dit maintenant « tu reçois une suggestion », comme la maquette (**oubli** laissé par l'ordre des lots) |
| **ED-9** Maison | « Pièces et scènes », la pièce masquée, « Commune » ou « Propre à cet écran », « Affichée sur », le nombre d'autres écrans | L'en-tête de la page dans l'aperçu : la maquette écrit « 4 autres écrans », le mur dessine qui est à la maison et ce qui est ouvert, et l'éditeur dessine ce que le mur dessine (**décision** du lot 15, R130) ; le nombre d'autres écrans est dit dans les réglages de la page | Le sous-titre « Une page pour toute la maison » (un mot, **oubli** sans effet : le titre « Réglages de la page Maison » le dit) | La phrase « Chaque panneau masque sa propre pièce. Ici c'est le Salon : le bouton en haut y ramène » manquait : **oubli**, ajoutée (`editor_home_hidden_hint`) |
| **ED-10** Brancher | Les quatre étapes (compte, écran à afficher, adresse, attente), la mise à jour dès que le panneau se connecte | Le compte n'est ni nommé ni créé : l'éditeur dit seulement s'il en existe un sans droits d'administration (**décision**, FR-047) ; une adresse pour tous les panneaux, le panneau choisit son écran (R15) | | |
| **ED-11** Vide | « Aucun écran mural pour l'instant », « Créer mon premier écran », les trois étapes | | | |
| **ED-12** Fenêtres | Les quatre fenêtres (scène ou action, icône, suppression, régénération) | La suppression dit « le panneau X devra choisir un autre écran » (le mur revient à « Choisis un écran », R90) ; le choix d'icône offre les 275 icônes avec une recherche, la maquette en montre vingt | | |
| **ED-13** Sombre | Le thème sombre de Home Assistant, lu par `hass.themes.darkMode` avec repli (lot 14) : testé (`contrast.test.ts`, `domains-text.test.ts`), pas vu dans un vrai Home Assistant | | | |
| **ED-14** Téléphone, liste | La liste en une colonne | | | |
| **ED-15** Téléphone, éditeur | L'aperçu réduit, la feuille de la cellule, la barre du bas avec ses deux pastilles, l'appui long qui déplace | La phrase d'aide dit « Touche une cellule pour la régler, appuie longuement pour la déplacer », plus courte que celle de la maquette | | |

**Résultat** : les quinze maquettes sont couvertes (SC-014), par au moins une histoire et une exigence (premier tableau). Quatre oublis ont été corrigés (ED-3, ED-6, ED-8, ED-9). Il reste :

- **Des décisions écrites** que la personne peut rouvrir : Lin abandonné, l'adresse unique du mur, pas de compte créé, la page « Maison » du mur dessinée par le mur ; et un travail attendu, l'écran comme appareil (ED-1, ED-2, ED-5), qui est le lot 16.
- **Un oubli sans effet**, laissé : le sous-titre d'ED-9.
- **Des mots qui diffèrent** (ED-2, ED-3, ED-4, ED-5, ED-7, ED-15, ci-dessus). Ce n'est pas un défaut à corriger : les libellés se relisent en entier avec la personne, T177.

## Ce que les maquettes montrent et que les décisions écartent ou changent

Voir le tableau « Écarts entre les maquettes et les décisions écrites » dans la [spécification](./spec.md).
