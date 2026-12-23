# Publier une version

Une version de Zellige existe quand une release est publiée sur GitHub. Le reste se fait tout seul : GitHub construit l'interface, fabrique l'archive `zellige.zip` et l'attache à la release. C'est cette archive que HACS installe ; sans elle, l'installation ne donne pas d'interface, parce que l'interface n'est pas dans git (C-21 à C-23).

Cette page suit les décisions d'[AGENTS.md](../AGENTS.md) et n'en prend aucune.

## Avant la première version

1. **Les contrôles de `main` sont verts**, y compris le contrôle `archive`, qui fabrique et vérifie à chaque pull request l'archive que la release attachera.
2. **La version minimale de Home Assistant passe à la version stable du jour**, jamais en dessous de 2026.11. Elle s'écrit pareil à trois endroits : `hacs.json`, `pyproject.toml` (avec les dépendances de développement qui la suivent, notées dans ce fichier) et le README. Le test `tests/test_repository.py` refuse qu'elles diffèrent. Une seule pull request.
3. **Les images de marque sont définitives.** La mosaïque, choisie le 2026-12-22 : les huit images de `custom_components/zellige/brand/`, et le dessin de l'icône dans [marque.svg](produit/marque.svg).
4. **Le README dit que c'est installable.** Il dit encore « En construction. Rien n'est encore installable. » et « Aucune version n'est encore publiée. À la première : » : à corriger dans la même pull request.
5. **Vous décidez si l'essai sur un vrai panneau passe avant.** Trois décisions en dépendent (voir [questions ouvertes](architecture/questions-ouvertes.md)) ; elles peuvent changer d'après cet essai.
6. **Les réglages du dépôt sur GitHub.** Les « releases immuables » doivent rester désactivées : le fichier est attaché après la publication, et elles l'interdiraient.

## Publier

1. Sur GitHub, dans le dépôt : **Releases**, puis **Draft a new release**.
2. **Choose a tag** : écrire le numéro, par exemple `0.1.0` (`v0.1.0` marche aussi), puis **Create new tag on publish**. Branche cible : `main`.
   Le numéro a trois nombres séparés par des points, éventuellement suivis d'un suffixe d'essai (`0.1.0-beta.1`). Autre chose est refusé : la release existera, sans archive.
3. Un titre, puis ce qui change, en quelques lignes. Pour une version d'essai, cocher **Set as a pre-release**.
4. **Publish release**.

## Ce que fait GitHub ensuite

Le workflow **Release** démarre (onglet **Actions**). Il compte deux étapes et dure quelques minutes.

1. Il construit l'interface à partir du code de la release, écrit le numéro de la release dans le manifeste **de l'archive seulement** (dans git, il reste `0.0.0`), fabrique `zellige.zip` et en vérifie le contenu : les fichiers de l'intégration, ceux de l'interface, le numéro de version. Cette étape n'a aucun droit d'écriture.
2. Une seconde étape, la seule qui peut écrire, attache `zellige.zip` à la release.

## Vérifier

1. Dans **Actions**, le workflow **Release** est vert, avec ses deux étapes.
2. Sur la page de la release, `zellige.zip` figure dans **Assets**.
3. Télécharger le fichier, puis `unzip -Z1 zellige.zip` : `manifest.json` doit être à la racine, et la liste doit contenir `static/panel/zellige-panel.js`, `static/wall/zellige-wall.js` et `static/card/zellige-card.js`. `unzip -p zellige.zip manifest.json` montre le numéro de version.
4. Installer par la Marketplace de Home Assistant en suivant l'installation du [README](../README.md), choisir la version, redémarrer, ajouter l'intégration. L'onglet « Zellige » s'ouvre, et `/zellige_wall` affiche le mur.

## Si le workflow échoue

La release reste publiée, sans archive : HACS ne pourrait pas l'installer.

- Si la cause est passagère (un téléchargement qui a échoué), ouvrir le workflow dans **Actions**, puis **Re-run failed jobs**. Il rejoue le workflow tel qu'il était à la release.
- Si la cause est dans le code ou le workflow, supprimer la release **et** son étiquette, corriger par une pull request, puis publier de nouveau, avec un nouveau numéro de préférence. Ceux qui ont déjà installé gardent leurs fichiers.

Pour voir ce que fabrique le workflow sans rien publier : `script/setup frontend`, puis `script/archive 0.1.0`. Le script écrit `zellige.zip` à la racine du dépôt (ignoré par git) et en liste le contenu.
