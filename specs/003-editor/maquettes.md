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

## Ce que les maquettes montrent et que les décisions écartent ou changent

Voir le tableau « Écarts entre les maquettes et les décisions écrites » dans la [spécification](./spec.md).
