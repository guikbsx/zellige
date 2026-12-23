# Zellige Dashboard Constitution

Zellige Dashboard est une intégration personnalisée pour Home Assistant, qui affiche des tableaux de bord en carreaux sur des écrans muraux. Cette constitution fixe ce qu'aucune spécification, aucun plan et aucun changement ne peut enfreindre.

## Core Principles

### I. Home Assistant d'abord, sources à l'appui

- Tout code qui touche une API de Home Assistant DOIT suivre la règle correspondante de `docs/home-assistant/`. Un plan DOIT citer les numéros des règles sur lesquelles il s'appuie.
- Une règle DOIT renvoyer à sa source, à un commit précis. Aucune règle ne s'écrit de mémoire.
- Une API que la documentation officielle ne décrit pas DOIT rester dans un seul module, avec un repli et un test.
- Les règles DOIVENT être remises à jour avant chaque nouvelle spécification et avant chaque release, avec la compétence `veille-home-assistant`.

Pourquoi : Home Assistant change tous les mois. Une intégration qui suit ses règles survit aux mises à jour ; une intégration écrite de mémoire casse chez l'utilisateur.

### II. Grille figée, gestes simples

- Une page DOIT être donnée par le format de l'écran : une grille fixe de 4 colonnes sur 3 rangées (carré), 4 sur 6 (portrait) ou 6 sur 3 (paysage), ou, en adaptatif, une liste ordonnée que la fenêtre répartit en colonnes et en rangées. Les carreaux ont quatre formes : 1 × 1, 2 × 1, 1 × 2 et 2 × 2.
- La forme d'un carreau DOIT fixer son niveau de contrôle : un appui (1 × 1) ; un appui, un état et, quand l'appareil s'y prête, des boutons (2 × 1) ; une jauge verticale (1 × 2 et 2 × 2). Un appui long ouvre le contrôle en plein écran.
- La grille NE DOIT PAS contenir de curseur horizontal.
- Le sens sûr d'une action DOIT partir au premier appui. Le sens risqué DOIT demander une confirmation dans le sous-écran. Seule exception : sur le grand carreau d'une ouverture fermée (garage, portail, vanne), la jauge poussée jusqu'en haut vaut confirmation ; relâchée avant, rien ne part.
- Un écran NE DOIT PAS se réorganiser tout seul : sur une grille fixe aucun carreau ne change de place, en adaptatif aucun ne change de rang. Une page NE DOIT PAS défiler de haut en bas. Seule exception : la vue en sections de l'écran « Maison », sur un écran qui défile ; elle NE DOIT porter ni jauge verticale ni forme haute, pour que le doigt fasse défiler sans rien régler.
- L'écran « Maison » est généré et suit la maison : ce n'est pas un écran que la personne a composé. L'ordre de ses appareils DOIT être fixé par leur sorte et leur nom, jamais par leur usage.
- Une spécification NE DOIT PAS redécider un point marqué « Décidé » dans `docs/produit/decisions.md`. Elle DOIT faire valider par le mainteneur toute « Hypothèse » sur laquelle elle s'appuie.

Pourquoi : c'est la promesse du produit. Sur un petit écran au mur, on agit d'un geste, sans chercher.

### III. Une seule source par sujet

- Le lien entre un domaine d'entité et son gabarit de carreau DOIT vivre dans une seule table du code, égale à `docs/produit/domaines.md`.
- Un thème DOIT être un module de code livré avec l'intégration, avec sa variante claire et sa variante sombre.
- Un carreau NE DOIT PAS dépendre des composants ni des variables de style de l'interface de Home Assistant.
- Les textes de l'interface DOIVENT venir des fichiers de traduction de l'intégration, en anglais et en français.

Pourquoi : chaque forme se dessine et se code une fois. Un thème ou un domaine s'ajoute sans toucher au reste.

### IV. Léger et local

- L'interface NE DOIT charger aucune ressource depuis Internet à l'exécution.
- Le poids du paquet de l'interface DOIT avoir un budget, fixé par la spécification du socle et vérifié en intégration continue.
- Un carreau NE DOIT se redessiner que si l'état de son entité a changé.
- Le backend NE DOIT faire aucune entrée-sortie bloquante dans la boucle d'événements.
- Les animations DOIVENT rester sobres, sans flou en direct, et se couper quand l'utilisateur demande moins de mouvement.
- Toute nouvelle dépendance, Python ou npm, DOIT être justifiée dans le plan et acceptée par le mainteneur.

Pourquoi : un panneau mural a un petit processeur, un vieux navigateur embarqué, et parfois pas d'accès à Internet.

### V. Vérifié avant fusion

- Une pull request NE DOIT être fusionnée que si l'intégration continue est verte : hassfest, validation HACS sans contrôle ignoré, Ruff, tests.
- Le flux de configuration DOIT être couvert à 100 % par les tests, le reste du backend à 95 % au moins.
- Les tests DOIVENT passer par les interfaces de Home Assistant, pas par les fonctions internes de l'intégration.
- Ce qui se voit DOIT être regardé dans un vrai Home Assistant avant d'être déclaré terminé.
- Les animations et la vidéo en direct DOIVENT être essayées sur un vrai panneau mural avant d'être figées.

Pourquoi : une intégration personnalisée n'est relue par personne chez Home Assistant. Les contrôles sont les seuls relecteurs.

### VI. Ce qui est publié ne casse pas

- Le domaine, les noms de commandes WebSocket, les noms d'éléments personnalisés, les clés de stockage, l'adresse du panneau et les identifiants de thème et de gabarit NE DOIVENT PAS changer une fois publiés.
- Tout changement de forme des données stockées DOIT passer par une migration versionnée, testée avec des données de l'ancienne version.
- Une version DOIT être publiée par une release GitHub dont le tag est égal à la version du manifeste.
- La version minimale de Home Assistant DOIT être la même dans `hacs.json`, dans les dépendances de développement et dans le README.

Pourquoi : une tablette au mur reste allumée des mois avec l'interface qu'elle a chargée. Les écrans d'un utilisateur sont son travail.

### VII. Décider au grand jour

- Une question de `docs/architecture/questions-ouvertes.md` NE DOIT PAS être tranchée dans du code. Le mainteneur décide ; la décision DOIT être notée dans `AGENTS.md` dans le même changement.
- Le dépôt est public : il NE DOIT contenir aucune donnée personnelle ni aucun détail d'une installation réelle.
- Un agent NE DOIT ouvrir ni ticket ni pull request, et ne poster aucun commentaire, dans les dépôts de Home Assistant ou de HACS.

Pourquoi : un choix fait en passant devient une contrainte que personne n'a voulue.

## Contraintes techniques

- Zellige est une intégration personnalisée, de domaine `zellige`, distribuée par HACS depuis un dépôt GitHub public, sous licence MIT.
- Le backend est en Python 3.14. Il se configure par un flux de configuration, sans YAML.
- L'interface est en TypeScript. Son point d'entrée est un élément personnalisé écrit en vraies classes JavaScript, construit dans le dossier de l'intégration et servi par elle.
- La documentation et les spécifications sont en français. Le code, les identifiants, les commentaires, les messages de commit et les titres de pull request sont en anglais.
- « Home Assistant » s'écrit en entier dans tout texte.

## Flux de travail

- Chaque fonction suit le parcours Spec Kit : spécification, clarification si besoin, plan, tâches, analyse, puis implémentation.
- La section « Constitution Check » d'un plan DOIT passer chaque principe en revue. Un écart DOIT y être justifié et accepté par le mainteneur avant toute implémentation.
- Chaque changement arrive par une branche et une pull request vers `main`. Une fois la pull request ouverte, les commits poussés ne se réécrivent pas.
- Un changement qui modifie une règle, une décision ou l'architecture DOIT mettre à jour `AGENTS.md` et `docs/` dans la même pull request.

## Governance

- Cette constitution prime sur toute autre pratique du dépôt. `AGENTS.md` en est le guide d'application au quotidien : en cas de contradiction, la constitution l'emporte et `AGENTS.md` se corrige.
- Un amendement passe par une pull request qui ne contient que lui, avec la raison du changement et l'accord du mainteneur. Les spécifications en cours sont relues à la lumière de l'amendement.
- La version suit trois niveaux. Majeur : un principe retiré ou redéfini. Mineur : un principe ou une section ajoutés. Correctif : une précision de rédaction.
- Chaque plan et chaque pull request vérifient leur conformité. `/speckit-analyze` se lance avant `/speckit-implement`.

**Version**: 3.0.0 | **Ratified**: 2026-12-21 | **Last Amended**: 2026-12-22
