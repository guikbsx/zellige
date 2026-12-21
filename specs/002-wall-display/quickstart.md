# Vérifier l'affichage mural

## Préparer

```bash
script/setup
```

```bash
script/build
```

```bash
script/develop
```

Puis, Home Assistant lancé, dans un autre terminal :

```bash
script/examples
```

La commande crée les comptes d'essai (administrateur et panneau), ajoute Zellige, crée les pièces et enregistre les écrans d'exemple. Les mots de passe sont dans `config/test-accounts.txt` de la copie principale du dépôt, hors git, là où vit le Home Assistant d'essai partagé. S'il a déjà des comptes, y écrire d'abord leurs lignes, `admin <nom> <mot de passe>` et `wall <nom> <mot de passe>`. Tout est local ; supprimer ce `config/` repart de zéro.

## Regarder

Ouvrir `http://127.0.0.1:8123/zellige_wall` avec le compte du panneau, dans une zone de 480 × 480 px.

| Histoire | Essai | Attendu |
| --- | --- | --- |
| 1 | Toucher une lumière éteinte | elle s'allume, le carreau le montre |
| 1 | Glisser de bas en haut sur la grande lumière | la jauge suit, l'intensité change au relâcher |
| 1 | Poser le doigt puis le déplacer | rien ne part |
| 1 | Allumer une lumière depuis Home Assistant | le carreau suit seul |
| 1 | Toucher le rond du radiateur | il s'allume ou s'éteint, sans sous-écran |
| 2 | Appui long sur chaque carreau | le sous-écran s'ouvre et se referme dans son carreau |
| 3 | Appui, rond, frôlement sur une serrure verrouillée | elle reste verrouillée ; la jauge poussée jusqu'en haut déverrouille |
| 4 | Couper Home Assistant, puis le relancer | « Connexion perdue », puis retour seul en moins de 30 s |
| 5 | Choisir un écran, recharger la page | le même écran revient |
| 6 | Glisser d'une page à l'autre, ouvrir « Maison » | points de page, pièces, retour |
| 7 | Déclencher un détecteur d'exemple : Outils de développement de Home Assistant, onglet États, mettre `binary_sensor.basement_floor_wet` à `on` | alerte « Fuite d'eau » sur tous les panneaux en moins de 2 s ; « J'ai vu » la ferme et laisse une pastille rouge |
| 8 | Faire défiler les pages de Salon et de Chambre : chaque domaine à chacune de ses tailles (`script/examples` les crée tous, sauf l'image) | conforme à sa ligne de `domaines.md` ; la liste de courses, l'agenda et la météo se remplissent à l'ouverture, la caméra se rafraîchit, « Nettoyer cette pièce » n'apparaît que sur la page Salon de l'aspirateur du rez-de-chaussée |
| 9 | Attendre la veille (1 minute), toucher ; essayer des zones de 480 × 480, 720 × 720, 1280 × 800 et 480 × 854 ; changer la couleur et le style d'icônes avec `script/examples --color '#3366FF' --icons home_assistant` | l'écran noir montre l'heure, la date, la température et les lumières ; le toucher réveille sans agir, sur la première page ; deux pages côte à côte à 1280 × 800, l'une sous l'autre à 480 × 854 ; le texte reste lisible sur toute couleur ; les icônes de Home Assistant remplacent celles de Zellige |

## Vérifier

```bash
script/check
```

`hassfest` demande Docker, `hacs` ne tourne que sur GitHub.

Sur un vrai panneau, dès qu'il y en a un : ce qui s'affiche autour du mur, la version du navigateur, la fluidité des ressorts et de l'ouverture d'un carreau, la mesure de SC-001.
