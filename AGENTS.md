# Zellige Dashboard

Zellige est une intégration personnalisée pour Home Assistant (domaine `zellige`). Elle affiche des tableaux de bord en carreaux, sur une grille fixe, pour les écrans muraux : des interrupteurs à écran et des tablettes Android. Elle se configure depuis son propre onglet dans Home Assistant et se distribue par la Marketplace de Home Assistant (l'ancien HACS).

Le socle est en place : l'intégration, son onglet, l'outillage et les contrôles. L'affichage mural est codé, histoire par histoire (`specs/002-wall-display/tasks.md`), en pull requests empilées ; il reste à l'essayer sur un vrai panneau. L'éditeur est codé (`specs/003-editor/`, lots 1 à 15) : il reste à l'essayer dans un vrai Home Assistant et sur un vrai téléphone (lot 15, T175 à T179), et le lot 16, l'écran comme appareil, attend l'accord du mainteneur. Le dépôt contient aussi ce qu'il faut savoir avant de le faire : les décisions de produit, les règles de Home Assistant avec leurs sources, le cadre d'architecture et les questions encore ouvertes.

## Où est quoi

| Chemin | Contenu |
| --- | --- |
| `docs/produit/decisions.md` | Ce qu'est Zellige : grille, gestes, navigation, thèmes, éditeur. Chaque point porte son statut. |
| `docs/produit/domaines.md` | Les 59 domaines de Home Assistant passés en revue : lesquels ont un carreau, sous quelle forme. |
| `docs/home-assistant/backend.md` | Règles `A-01` à `A-47` : l'intégration Python. |
| `docs/home-assistant/frontend.md` | Règles `B-01` à `B-40` : l'interface. |
| `docs/home-assistant/depot.md` | Règles `C-01` à `C-36` : dépôt, HACS, intégration continue, versions. |
| `docs/home-assistant/sources.md` | D'où viennent les règles, à quel commit, et comment les tenir à jour. |
| `docs/architecture/questions-ouvertes.md` | Ce qui n'est pas tranché, avec les options. |
| `docs/publier-une-version.md` | Les étapes, dans l'ordre, pour publier une version. |
| `specs/004-screen-formats/` | Les formats d'écran (carré, portrait, paysage, adaptatif) et la couleur par écran : spécification, plan et lots. Les fondations sont faites ; le mur et l'éditeur restent. |
| `specs/003-editor/` | L'éditeur : la spécification, ses maquettes et leur couverture, son plan, `research.md` (chaque précision et chaque écart, R1 à R130), ses contrats (`contracts/`, dont `names.md` pour les noms), `quickstart.md` (quoi regarder, les mesures) et ses tâches, en seize lots. Lots 1 à 14 faits, le 15 en cours, le 16 en attente. |
| `specs/007-search-dashboards-motion/` | La 0.5.0 : recherche à filtres, tableaux de bord, navigation animée. Spécification, plan et lots ; codés et essayés dans un Home Assistant de développement. Restent Chrome 67 pour la carte, Safari, un vrai panneau et la publication. |
| `specs/008-screens-for-every-device/` | La 0.6.0 : cases et pleins écrans par appareil, barre de capsules, énergie. Vagues 0 à 11 codées et essayées dans un Home Assistant de développement ; pas publiée. Restent les maquettes des cases de capteur et de détecteur à approuver, la relecture de code, Chrome 67 et un vrai panneau. |
| `specs/002-wall-display/` | L'affichage mural : la spécification, son plan et ses tâches. |
| `.specify/` et `.claude/skills/speckit-*` | Spec Kit : constitution, gabarits, commandes. |
| `specs/001-foundation/` | La spécification du socle, première fonction, son plan et ses tâches. Les cases cochées disent ce qui est fait. |
| `custom_components/zellige/` | L'intégration, ses textes et ses images de marque. `static/` reçoit l'interface construite, hors git. |
| `frontend/` | Les sources de l'interface : `shared/`, ce que les surfaces partagent, `panel/`, l'onglet (l'éditeur), `wall/`, le mur, et `card/`, la carte et la stratégie de tableau de bord. |
| `tests/` | Les tests Python. Ceux de l'interface sont à côté de son code. |
| `.github/` | Les six contrôles et Dependabot. |
| `.pre-commit-config.yaml` | Les contrôles rapides avant un commit, lancés par `prek`. |
| `.claude/skills/veille-home-assistant/` | La veille : remettre les règles à jour. |
| `script/` | Installer, construire, essayer, remplir d'exemples (`script/examples`), fabriquer l'archive d'une release, vérifier, et la veille. Voir « Commandes ». |

## Avant d'écrire du code

1. Lire la spécification en cours dans `specs/` et la constitution, `.specify/memory/constitution.md`.
2. Avant de toucher à une API de Home Assistant, ouvrir la page de règles concernée et suivre le lien de la règle. Ne pas écrire une API de Home Assistant de mémoire : elles changent tous les mois, et plusieurs sont plus récentes que ce qu'un assistant connaît (Probatio a remplacé voluptuous en 2026.9, par exemple).
3. Si la documentation actuelle contredit une règle, corriger la règle d'abord, avec la compétence `veille-home-assistant`, puis écrire le code.
4. Si le travail touche une question de `docs/architecture/questions-ouvertes.md`, ne pas la trancher en passant : la poser au mainteneur, noter sa décision ici, retirer la question de la page.
5. Une API que la documentation officielle ne décrit pas (voir « Non documenté » plus bas) reste dans un seul module, avec un repli et un test.

## Architecture

### Le produit, décidé

Détail et statuts dans `docs/produit/decisions.md`.

- Des carreaux carrés, disposés selon le format de l'écran : carré 4 × 3, portrait 4 × 6, paysage 6 × 3 (colonnes × rangées), grilles fixes et les mêmes sur tous les appareils ; ou adaptatif, où les carreaux gardent leur ordre et la fenêtre décide des colonnes et des rangées. Sur un écran de 480 × 480 px, les maquettes donnent des carreaux de 104 px et une gouttière de 10 px. En dehors du carré, la page remplit l'appareil sans déformer les carreaux. Jamais de défilement de haut en bas.
- Quatre formes de carreau : petit (1 × 1, un appui), large (2 × 1, un appui, un état, des boutons), haut (1 × 2, une jauge fine), grand (2 × 2, une jauge verticale).
- Un appui agit, un appui long ouvre un sous-écran plein écran, que le carreau rejoint en s'agrandissant jusqu'aux bords. Aucun curseur horizontal.
- Une jauge montre toujours sa poignée : à zéro ou éteinte, une bande grise reste en bas. Les changements d'état sont animés avec des ressorts.
- Le rond de l'icône allume ou éteint sur chaque carreau, sans ouvrir le sous-écran. Exception : chauffage et climatisation n'ont de marche/arrêt ni sur le grand carreau ni en plein écran, « Éteint » y est un mode.
- Aucun texte ne contient le point séparateur « · ».
- Le sens sûr part au premier appui (verrouiller, fermer, arrêter). Le sens risqué (déverrouiller, ouvrir un garage, déclencher une sirène) ouvre le sous-écran, où il faut pousser la jauge jusqu'en haut. Sur le grand carreau d'une ouverture fermée, pousser jusqu'en haut suffit.
- Un écran a aucune, une ou plusieurs pièces. Un écran « Maison » est généré par l'application, pièce par pièce ; sa vue en sections est la seule qui défile de haut en bas.
- Entre le titre et les carreaux, une rangée d'actions en capsules, sans action à sens risqué. Un panneau choisit son écran sur place et s'en souvient.
- « Tout éteindre » n'éteint que des lumières.
- Un seul thème, Citron, en clair et en sombre. Sa couleur (jaune par défaut) se choisit par écran, parmi une liste ou librement ; un écran sans couleur à lui suit celle de l'installation. Le texte posé dessus passe en noir ou en blanc selon sa clarté.
- Les icônes sont au trait (les nôtres, par défaut) ou celles de Home Assistant, au choix.
- Le navigateur embarqué d'un panneau est parfois lent : pas de flou en direct, animations sobres.
- 36 domaines en première version, dont 33 avec un carreau, répartis en 14 gabarits.
- Avec la 0.6.0 (décidé le 2026-12-24, `specs/008-screens-for-every-device/`) : capteurs, détecteurs, compteurs et mises à jour ont des carreaux, ajoutés à la main, et l'énergie a les siens.

### Le cadre technique

Quatre statuts. **Sourcé** : une règle de Home Assistant l'impose. **Décidé** : tranché par le mainteneur, à la date notée. **Par défaut** : un choix raisonnable, appuyé sur les sources, que la première spécification confirme ou change. **Ouvert** : voir les questions ouvertes.

| Sujet | Position | Statut |
| --- | --- | --- |
| Emplacement | Tout dans `custom_components/zellige/`, paquet construit compris. Le domaine `zellige` est définitif. | Sourcé (A-01, C-02) |
| Configuration | Un flux de configuration. Rien dans `configuration.yaml`. | Sourcé (A-09) |
| Entrées | Une seule entrée de configuration (`single_config_entry`). | Par défaut (A-05) |
| Entités propres | Un appareil par écran (`identifiers` `(zellige, <id de l'écran>)`, de type service) et trois entités : « Page affichée » (`sensor`) et « Veille » (`binary_sensor`), lues du panneau, et « Luminosité » (`number`, de 0 à 100), un niveau d'assombrissement que le mur dessine, pas la luminosité du matériel. Zellige affiche et pilote toujours les entités des autres intégrations. Pas de commutateur qui endort le mur, pas d'appareil par panneau. | Décidé le 2026-12-22, lot 16 de l'éditeur (A-12, A-13, A-35 ; pages « Entity registry », « Naming entities », « Number entity » et règles de qualité `has-entity-name`, `entity-unique-id`, `devices`, `dynamic-devices`, `stale-devices`, `entity-unavailable`) |
| Écrans | Un seul `Store` versionné, `zellige.layout`, pour tous les écrans, la page « Maison » et les réglages communs (couleur, style d'icônes), validé à l'écriture et à la lecture. La forme de la première version est dans `specs/002-wall-display/data-model.md`. | Décidé le 2026-12-21, choix délégué (A-17 à A-20) |
| Dialogue backend et frontend | Des commandes WebSocket `zellige/<zone>/<verbe>`, appelées par `hass.callWS`. | Sourcé (A-21, A-22, B-16) |
| Pièces, appareils, entités | Une commande `zellige/…` du backend rassemble ce que le mur montre des pièces (noms, capteurs de l'en-tête, ouvertures, sécurité, lumières à éteindre) et prévient quand cela change. `zellige/device/get` donne les autres entités de l'appareil d'une entité (réglages, mesures, segments), pour les pages de son plein écran. Le mur ne lit pas les registres. Un compte sans droits d'administrateur y a accès. | Décidé le 2026-12-21, choix délégué (A-22, A-23, A-34, B-19) |
| Données en direct | L'objet `hass` que Home Assistant pose, filtré carreau par carreau. Pas d'abonnement propre aux entités ; à revoir si un vrai panneau le montre trop lent. | Décidé le 2026-12-21, choix délégué (B-12, B-13) |
| Gestes | Appui, appui long, glissé : un module à nous sur les événements de pointeur, sans bibliothèque, avec retour visuel, essayé sur le plus ancien navigateur visé. | Décidé le 2026-12-21, choix délégué |
| Clair ou sombre sur le mur | Le mur applique le mode de son écran (clair, sombre, auto d'après le soleil), jamais le thème du compte connecté ni celui du navigateur. L'éditeur suit le mode de Home Assistant (B-29). | Décidé le 2026-12-21, choix délégué |
| Écran d'un panneau | Le panneau retient lui-même l'écran choisi ; un compte sans droits d'administrateur n'écrit rien dans Home Assistant. | Décidé le 2026-12-21 |
| Piloter une entité | Le frontend appelle `hass.callService`. Le backend n'agit pas à la place de l'utilisateur. | Par défaut (A-25, B-15) |
| Droits | Chaque commande dit si elle est réservée aux administrateurs. Les écritures le sont. | Sourcé (A-23) |
| Fichiers de l'interface | Servis par l'intégration sous `/api/zellige/static`, avec une empreinte du contenu dans l'adresse. Jamais dans `www/`. | Sourcé (A-26) et pratique de Spook (A-27, A-28) |
| Élément du panneau | Un élément personnalisé écrit en vraies classes JavaScript, en TypeScript. | Sourcé (B-01, B-03) |
| Composants de Home Assistant | Zellige ne construit ni sur les composants `ha-*` ni sur les variables `--ha-*` et `--mdc-*`. | Par défaut (B-22, B-23) |
| Domaines | Une seule table domaine vers gabarit et tailles, `custom_components/zellige/domains.json`, lue par le Python et par l'interface, tenue égale à `docs/produit/domaines.md`. | Par défaut |
| Textes | `translations/en.json` et `translations/fr.json`, écrits à la main. Pas de `strings.json`. | Sourcé (A-35, C-20) |
| Python | Python 3.14, Ruff. | Sourcé (A-40, C-26, C-28) |
| Validation | hassfest et l'action de validation de la Marketplace (`hacs/action`, ex-action HACS) en intégration continue, sans contrôle ignoré. | Sourcé (C-16 à C-18) |
| Affichage mural | Un panneau Zellige, ouvert sur le mur par l'application compagnon Android ou un navigateur kiosque. Pas de page autonome servie par l'intégration. Un écran peut aussi devenir un tableau de bord de Home Assistant (depuis Zellige, ou par une stratégie sous « Tableaux de bord communautaires »), que la personne gère là-bas ; le mode mural reste `/zellige_wall`. Reste à regarder sur un vrai panneau ce qui s'affiche autour (barre latérale, marges). | Décidé le 2026-12-21, sous réserve de cet essai ; tableaux de bord décidés le 2026-12-23 (B-26, B-27, B-38 à B-40 ; `specs/007-search-dashboards-motion/`) |
| Comptes et adresses | Deux adresses. L'éditeur est réservé aux administrateurs. L'affichage mural est ouvert à tous les comptes et absent de la barre latérale : une tablette au mur tourne avec un compte sans droits d'administrateur. | Décidé le 2026-12-21 (A-23, B-06) |
| Navigateurs visés | Le panneau s'affiche jusqu'aux navigateurs embarqués de 2018 (Chrome 67), le plancher de la version ancienne de l'interface de Home Assistant. Le plan du socle règle la cible de compilation sur ce plancher. L'éditeur, qui n'est ouvert que par des administrateurs, se compile pour Chrome 100, Safari 15.4 et Firefox 98 ; le code partagé reste écrit pour le mur. | Décidé le 2026-12-21, à revoir après l'essai sur un vrai panneau ; éditeur décidé le 2026-12-22 (B-03, B-34 ; `specs/003-editor/research.md`, R4) |
| Version minimale de Home Assistant | La version stable du jour de la première release, jamais en dessous de 2026.11. | Décidé le 2026-12-21 (C-04) |
| Module ou iframe | L'affichage mural se charge dans un iframe (`embed_iframe`) : il n'a besoin de rien de Home Assistant autour de lui et reste à l'abri des changements de son interface. Les appels vers la fenêtre parente tiennent dans un seul module, avec un repli. L'éditeur est le même panneau, lui aussi dans un iframe. | Décidé le 2026-12-21, sous réserve de l'essai sur un vrai panneau (B-04, B-05, B-24) |
| Bibliothèque de l'interface | Lit pour l'affichage mural, pour le poids, et pour l'éditeur (décidé le 2026-12-22, `specs/003-editor/research.md`, R1). Dans tous les cas, un seul espace de travail npm avec un paquet partagé : types de `hass`, commandes, thème et couleur, table des domaines. | Décidé le 2026-12-21 (B-01, B-05, B-33) |
| Transitions de l'éditeur | Les transitions de vues du navigateur, lancées par le seul `panel/src/motion.ts`, et des animations d'entrée en CSS. Sans la fonction, ou sous « moins de mouvement », le changement est immédiat. Aucune bibliothèque, et le mur garde les siennes. | Décidé le 2026-12-23, choix délégué (B-35 ; `specs/007-search-dashboards-motion/research.md`, R10) |
| Composants dans l'éditeur | Aucun composant de Home Assistant : les sélecteurs d'appareil et d'icône sont des listes avec recherche écrites pour Zellige. La question 14 est tranchée. | Décidé le 2026-12-22, choix délégué (B-22, B-23 ; `specs/003-editor/research.md`, R1) |
| Aperçu de l'éditeur | L'aperçu est le dessin du mur : `zellige-tile` et `zellige-page` vivent dans `frontend/shared/src/draw/`, avec un mode lecture seule qui ne commande jamais un appareil. | Décidé le 2026-12-22 (principe III ; R2) |
| Poids de l'interface | L'éditeur et le mur ont chacun 260 ko compressés dont 160 ko de code, avec une alerte à 144 ko. Un changement de budget passe par `specs/001-foundation/contracts/checks.md`, avec le mainteneur. | Éditeur : décidé le 2026-12-22, relevé de 100 à 160 ko de code le même jour (B-33 ; R3). Mur : relevé de 100 à 160 ko de code avec l'accord du mainteneur le 2026-12-25 (specs/008, R6) |
| Écrans, version 1.2 | `zellige.layout` passe en 1.2 par migration : un `rev` par écran, par page « Maison » commune et par réglages, que l'écriture compare (erreur `conflict`). La présence des panneaux et les suggestions retenues vont dans un second `Store`, `zellige.editor`, écrit en différé. Détail dans `specs/003-editor/data-model.md`. | Décidé le 2026-12-22, choix délégué (A-17 à A-20 ; R6, R7) |
| Catalogue, proposition, suggestions | Calculés par le serveur depuis les registres de Home Assistant et son historique de 30 jours, avec un repli sans historique. L'éditeur ne lit ni `hass.entities`, ni `hass.devices`, ni `hass.areas`, et ne change jamais un écran de lui-même. | Décidé le 2026-12-22, choix délégué (A-31, A-34 ; R9 à R13) |
| Présence d'un panneau | Le mur se signale par `zellige/panels/ping` (identifiant tiré au hasard, écran montré, heure), commande ouverte à tout compte ; rien d'autre n'est gardé. | Décidé le 2026-12-22, choix délégué (A-23 ; R14) |
| Livraison du paquet construit | Le paquet construit n'est pas versionné dans git : il est livré dans l'archive de chaque release (`zip_release` et `filename` dans `hacs.json`), et l'intégration continue vérifie que l'archive le contient. Installer depuis la branche par défaut ne donne pas d'interface. | Décidé le 2026-12-21 (C-21 à C-23) |
| Onglet du socle | Le socle ne crée que l'onglet de la barre latérale, réservé aux administrateurs. L'adresse de l'affichage mural arrive avec sa spécification. Le panneau vide se charge dans un iframe et s'écrit avec Lit, comme l'affichage mural. | Décidé le 2026-12-21 (A-23, B-04, B-06) |
| Outils Python | `uv`, `pyproject.toml` et `prek`. Harnais de tests : `pytest-homeassistant`. | Décidé le 2026-12-21 (C-27, A-42) |
| Home Assistant de développement | Lancé sur l'ordinateur par le dépôt, avec l'intégration `demo` de Home Assistant pour les faux appareils. On ne travaille pas sur une installation réelle. Home Assistant télécharge lui-même depuis PyPI les paquets de ses composants, dans un environnement à part, `config/venv` (accepté le 2026-12-21) : ce ne sont pas des dépendances de Zellige. Un seul pour toutes les copies de travail du dépôt : il vit dans le `config/` de la copie principale et montre le Zellige de la copie d'où on le lance (demandé par le mainteneur le 2026-12-21). | Décidé le 2026-12-21 |
| Contrôles en intégration continue | Dès le premier jour : hassfest, action HACS, Ruff, tests et couverture, interface (style, types, tests, construction), budget de poids, analyse des workflows. | Décidé le 2026-12-21 (C-16 à C-18, C-24, C-26, B-33) |
| Version du manifeste | `0.0.0` dans le dépôt, réécrite depuis le tag au moment de la release. | Décidé le 2026-12-21 (C-06, C-11) |
| Robot de dépendances | Dependabot, en propositions groupées chaque semaine. Il ne touche jamais à la version de `homeassistant`. Depuis le 2026-12-21, il écarte aussi TypeScript 7 et au-delà, tant que `typescript-eslint` ne les accepte pas. | Décidé le 2026-12-21 (C-04) |
| Catégorie de l'intégration | `integration_type: service` et `iot_class: calculated`. Pas de clé `categories` : aucun rayon ne correspond, et la validation HACS n'en fait qu'un avertissement. À revoir si un rayon adapté apparaît. | Décidé le 2026-12-21 (A-03, A-04, C-07) |
| Formats et couleur d'un écran | `square`, `portrait`, `landscape`, `adaptive`, et une `color` facultative, écran par écran. Une page adaptative est une liste ordonnée, sans colonne ni rangée, de 60 places au plus. `zellige.layout` passe en 1.3 ; ni `square`, ni une couleur absente ne s'écrivent dans le fichier, ce qui garde possible un retour en 0.1.0 tant que rien de nouveau n'est utilisé. La page « Maison » d'un autre format est à part (`home.formats`). Détail dans `specs/004-screen-formats/`. | Décidé le 2026-12-22 (A-17 à A-20) |
| Barre du haut | `zellige.layout` passe en 1.5 : par écran, un `bar` facultatif (`order` des familles, `events_off`, `shutoff`), que le fichier n'écrit pas tant qu'il vaut le réglage d'origine. `settings.energy_view` ne s'écrit pas non plus tant que c'est la vue A, que la 0.5.0 ne connaît pas. La barre défile et les évènements passent devant, déduits des états par le mur. Détail dans `specs/008-screens-for-every-device/`. | Décidé le 2026-12-25 (specs/008) |
| Images de marque | La mosaïque : sur un carré sombre, un grand carreau jaune avec son rond et, autour, des petits carreaux jaunes et crème. Le logo ajoute « Zellige » en Onest. Source de l'icône : `docs/produit/marque.svg`. | Décidé le 2026-12-22 (C-12, C-13) |

### L'arborescence

Ce qui existe.

```text
custom_components/zellige/
  __init__.py          mise en place, déchargement et suppression
  manifest.json
  config_flow.py
  const.py             DOMAIN et les constantes partagées
  domains.json         domaine vers gabarit et tailles, lu aussi par l'interface
  domains.py           sa lecture
  layout.py            le schéma des écrans
  storage.py           le Store des écrans et ceux qui le suivent
  edit.py              l'écriture d'un objet à la fois, contre sa révision
  memory.py            ce que l'éditeur retient à part : les panneaux et les marques des suggestions
  catalog.py, usage.py, sizing.py, proposal.py, suggestions.py
                       ce que l'éditeur propose : le catalogue, l'usage sur 30 jours, les tailles, l'écran
                       d'une pièce, les suggestions
  rooms.py             ce que le mur montre des pièces
  mdi.py               les icônes de Home Assistant, lues dans son paquet (non documenté)
  websocket/           une commande par fichier, zellige/<zone>/<verbe>
  panel.py             enregistrement et retrait des deux panneaux
  static_files.py      service du paquet construit, et son suivi pendant le développement
  card.py              le script de la carte de tableau de bord, ajouté aux pages de Home Assistant
  diagnostics.py
  translations/        en.json, fr.json
  brand/               icône et logo
  static/              le paquet construit, hors git
frontend/
  shared/icons/        les icônes au trait, leur correspondance, et celle vers les icônes de Home Assistant
  shared/src/          types de hass, textes, commandes, thème et couleur, icônes, table des domaines,
                       parent.ts (la fenêtre qui entoure l'iframe), dashboards.ts (les tableaux de bord)
  shared/src/draw/     le dessin que le mur et l'éditeur partagent : zellige-tile (avec son mode lecture
                       seule), zellige-page, gabarits (templates/), pages, gestes, ressorts, police
  shared/fonts/        la police Onest et sa licence
  panel/src/           l'onglet, qui est l'éditeur : list/, create/, screen/ (dont home/ et pages/),
                       settings/, installation/, panels/, suggestions/, dashboards/, pickers/, phone/,
                       store/
  panel/test/          ses tests
  wall/src/            le mur : sous-écrans (sheets/), commandes en attente, alertes, veille, disposition
  wall/test/           ses tests
  card/                la carte « custom:zellige-card » et la stratégie « custom:zellige » (src/, test/) :
                       un petit script chargé partout, qui n'importe le mur qu'à la première carte
  scripts/             compression, budget de poids, contrôle des fichiers construits, filtre des textes
tests/                 un fichier de test par module
specs/                 une spécification Spec Kit par fonction
```

### Le chemin d'une action

1. Home Assistant pose l'objet `hass` sur l'élément du panneau à chaque changement d'état.
2. Chaque carreau lit `hass.states[entity_id]` et ne se redessine que si son objet d'état a changé (B-12, B-13).
3. Un appui appelle `hass.callService`. Home Assistant applique les droits de l'utilisateur connecté.
4. La disposition des écrans vient du backend par `zellige/…`, qui la lit dans le `Store`. Seul l'éditeur l'écrit.

## Règles à ne pas enfreindre

Les plus importantes des 123 règles. Le détail et les sources sont dans `docs/home-assistant/`.

### Backend

- Aucune entrée-sortie bloquante dans la boucle d'événements : lecture de fichier, test d'existence et calcul d'empreinte passent par `hass.async_add_executor_job` (A-31).
- L'état vivant va dans `entry.runtime_data`, typé. Pas dans `hass.data[DOMAIN]` (A-12).
- Ne jamais modifier `entry.data` ni `entry.options` directement : `async_update_entry` (A-10).
- `async_unload_entry` retire le panneau et tout ce qui a été inscrit. `async_remove_entry` efface les fichiers de `.storage` (A-13, A-14).
- Une commande WebSocket et un chemin statique s'enregistrent dans `async_setup`, une seule fois par processus, et ne se retirent pas : une commande appelée pendant que l'intégration est déchargée répond par l'erreur `not_loaded` (A-21, A-27, B-18).
- `async_setup_entry`, `async_unload_entry` et `async_migrate_entry` ne renvoient rien. Un échec est une exception `ConfigEntry*` traduite, jamais `return False` (A-46).
- Chaque étape d'un flux passe son `step_id` (A-47).
- Fichiers statiques : uniquement `hass.http.async_register_static_paths` (A-26).
- Erreurs montrées à l'utilisateur : traduites, avec `translation_domain` et `translation_key`, sans le texte de l'exception d'origine (A-35).
- Schémas écrits avec Probatio, en vérifiant son API dans sa documentation (A-39).
- Aucune dépendance Python que le cœur de Home Assistant fournit déjà. Le but est de n'en avoir aucune (A-06, C-08).

### Frontend

- `hass` se reçoit par la propriété de l'élément. Il ne se lit jamais dans le document (B-14).
- Rien ne se charge depuis Internet : polices et icônes sont dans le paquet. Une installation peut être hors ligne (B-33).
- Le poids du paquet a un budget, vérifié en intégration continue (B-33).
- Tout abonnement se libère quand l'élément quitte la page (B-19).
- Les valeurs d'état s'affichent avec les fonctions de mise en forme de `hass`, pas avec un formatage maison (B-31).
- Un texte qui porte `{valeur}` se lit avec ses valeurs, `text(clé, { valeur })` : le `localize` de Home Assistant formate en ICU et, s'il en manque une, renvoie un texte d'erreur et non l'anglais. Les types le refusent ; `TEXT_VALUES` (`shared/src/strings.ts`) tient la liste, et un test la garde égale aux fichiers de traduction.
- Les animations se coupent sous `prefers-reduced-motion` (B-35).
- L'élément se définit une seule fois, protégé par `customElements.get` (B-11).

### Dépôt

- Le dépôt reste public : HACS ne fonctionne pas autrement (C-01).
- Une version se publie par une vraie release GitHub, dont le tag est égal à la `version` du manifeste (C-11).
- Les workflows déclarent leurs permissions au plus juste et épinglent chaque action sur un commit (C-24, C-25).
- La version minimale de Home Assistant est la même partout : `hacs.json`, dépendances de développement, README (C-04).

### Noms définitifs

Une fois publiés, ces noms ne changent plus, parce qu'une tablette au mur ou une configuration enregistrée les appelle par leur nom : le domaine, les commandes WebSocket, les noms d'éléments personnalisés, les clés de stockage, l'adresse du panneau, les identifiants de thème, de gabarit et de format (A-01, A-22, B-11). Un changement de forme des données stockées passe par une migration versionnée.

### Non documenté

Ces points ne figurent dans aucune page officielle et viennent du code de Spook. Chacun reste dans un seul module, avec un repli :

- l'option `config_panel_domain` de `panel_custom.async_register_panel` ;
- le format de la section de traduction `config_panel`, que la documentation cite sans le décrire ;
- `hass.themes.darkMode` ;
- `window.parent.customPanel`, pour naviguer dans Home Assistant depuis un iframe ;
- qu'un panneau enregistré sans titre reste hors de la barre latérale, comme le mur (lu dans le code de Home Assistant, et non chez Spook) ;
- la disposition des icônes du paquet `hass_frontend` (`static/mdi/` : un index et des paquets « nom → tracé »), pour les icônes de Home Assistant du mur (`mdi.py`, R10) ;
- `window.parent.location.reload()`, pour recharger le mur après une mise à jour (`parent.ts`, R26) ;
- l'historique de l'enregistreur (`homeassistant.components.recorder.history.get_significant_states`), pour les tailles que l'éditeur propose d'après l'usage des 30 derniers jours (`usage.py`, `specs/003-editor/research.md`, R11) ;
- les commandes des tableaux de bord (`lovelace/dashboards/list`, `create`, `delete`, `lovelace/config` et
  `lovelace/config/save`), lues dans le code de Home Assistant, pour faire d'un écran un tableau, le
  retrouver et le supprimer (`shared/src/dashboards.ts`, `specs/007-search-dashboards-motion/research.md`, R7) ;
  si l'une échoue, l'éditeur dit comment ajouter le tableau à la main et ne montre pas de pastille ;
- `window.parent.location.assign`, pour ouvrir un tableau et la liste des tableaux depuis l'iframe
  (`parent.ts`).

L'enregistrement et le retrait du panneau, ses autres options et `hass.loadBackendTranslation` sont documentés depuis octobre 2026 (A-29, B-06, B-30).

## Conventions

- **Langues.** La documentation et les spécifications sont en français. Le code, les identifiants, les commentaires, les messages de commit et les titres de pull request sont en anglais. `translations/en.json` est la source des textes de l'interface ; `fr.json` est tenu à la main à côté.
- **Home Assistant** s'écrit en entier dans tout texte, jamais en abrégé.
- **Dépôt public.** Rien de personnel : aucune adresse, aucun nom réel, aucun détail d'une installation réelle. Les exemples et les jeux de test utilisent des prénoms et des pièces inventés.
- **Dépendances.** Toute nouvelle dépendance, npm ou Python, se demande d'abord au mainteneur.
- **Git.** Une branche par changement, une pull request vers `main`. Une fois la pull request ouverte, on ajoute des commits, on ne réécrit pas ceux qui sont poussés.
- **Commentaires.** Courts, pour dire pourquoi. Pas de commentaire qui répète le code, pas de séparateurs de sections (A-41).

## Commandes

| Commande | Ce qu'elle fait |
| --- | --- |
| `script/setup` | Installe les paquets Python (`uv.lock`) et npm (`frontend/package-lock.json`). Demande uv et Node 24. |
| `script/build` | Construit l'interface dans `custom_components/zellige/static/`, avec ses copies compressées. Avec `script/develop` lancé, recharger ensuite la page suffit à voir un changement de code ; un texte changé dans `translations/` demande de redémarrer. |
| `script/develop` | Lance un Home Assistant d'essai sur `http://127.0.0.1:8123`. Au premier lancement, Home Assistant télécharge les paquets de ses composants et fait créer un compte : des identifiants inventés suffisent. Toutes les copies de travail du dépôt partagent le même : il écrit dans le `config/` de la copie principale, hors git, et montre le Zellige de la copie d'où il est lancé. Pour changer de copie, l'arrêter puis le relancer depuis l'autre. Supprimer ce dossier repart de zéro. |
| `script/examples` | Avec `script/develop` lancé : des pièces (deux avec écran, deux sans), des appareils de chaque niveau et deux écrans d'exemple, avec les deux comptes d'essai de `config/test-accounts.txt` (copie principale), créés s'il n'y en a pas. Options : `--rich` (à la place, une maison inventée de quatorze pièces et d'une pièce « Essais » pour déclencher à la main sonnette, fuite ou situation d'énergie, voir [quickstart.md](specs/003-editor/quickstart.md)), `--large-room` (une pièce de soixante-dix interrupteurs), `--no-screens`, `--legacy` et `--unreadable` (le fichier d'un ancien ou d'un document abîmé, lu au redémarrage), `--color` et `--icons`. |
| `script/history` | **Home Assistant arrêté** : donne trente jours de passé simulé à la maison de `script/examples --rich`, dans l'enregistreur. |
| `script/archive [étiquette]` | Construit l'interface et fabrique `zellige.zip` comme une release le fera, puis en vérifie le contenu. Sans rien publier. |
| `script/check` | Tous les contrôles, ou seulement ceux nommés (`ruff`, `tests`, `frontend`, `workflows`, `hassfest`). `hassfest` demande Docker ; `hacs` ne tourne que sur GitHub. |
| `uv run prek install` | Facultatif, une fois : les contrôles rapides tournent ensuite avant chaque commit. |
| `python3 script/watch_home_assistant.py` | Ce qui a changé dans les sources de Home Assistant depuis la dernière lecture. |

`/speckit-specify`, `/speckit-clarify`, `/speckit-plan`, `/speckit-tasks`, `/speckit-analyze` et `/speckit-implement` font le parcours Spec Kit d'une fonction.

## Spec Kit

Chaque fonction passe par une spécification, un plan puis des tâches, dans `specs/`. La constitution fixe ce qu'aucun plan ne peut enfreindre.

Le produit prévoit trois fonctions : l'affichage mural, l'éditeur, les suggestions. L'ordre ci-dessous et le socle qui les précède sont une proposition ; la troisième est entrée dans la spécification de l'éditeur (histoire 9) :

1. le socle : squelette de l'intégration, flux de configuration, panneau vide, outillage, intégration continue (hassfest, action HACS, Ruff, tests) : fait ;
2. l'affichage mural : codé, à essayer sur un vrai panneau ;
3. l'éditeur, suggestions comprises : codé, à essayer dans un vrai Home Assistant et sur un vrai téléphone ; l'écran comme appareil (lot 16) attend l'accord du mainteneur.

Les questions ouvertes 1 à 7 sont tranchées depuis le 2026-12-21 : voir, dans le cadre technique, « Affichage mural », « Comptes et adresses », « Navigateurs visés », « Version minimale de Home Assistant », « Module ou iframe », « Bibliothèque de l'interface » et « Livraison du paquet construit ». Les questions 9 à 13 le sont avec la spécification de l'affichage mural : voir « Écrans », « Pièces, appareils, entités », « Données en direct », « Gestes » et « Clair ou sombre sur le mur ». La question 14 l'est avec le plan de l'éditeur : voir « Composants dans l'éditeur ». Les questions 15 et 16 et les images de marque (question 17) le sont aussi : voir « Outils Python », « Contrôles en intégration continue », « Version du manifeste », « Robot de dépendances », « Catégorie de l'intégration » et « Images de marque ».

## Home Assistant en amont

Home Assistant n'accepte pas les contributions autonomes dans ses dépôts (C-32, C-33). Un agent n'y ouvre ni ticket ni pull request et n'y poste aucun commentaire, pas plus que dans ceux de HACS. S'il faut signaler un problème en amont, l'agent prépare le texte et le mainteneur l'envoie lui-même.

## Tenir ce fichier à jour

Ce fichier se charge à chaque session : il reste court. Une règle détaillée va dans `docs/home-assistant/`, une décision de produit dans `docs/produit/`. Quand une question ouverte est tranchée, la table du cadre technique change dans le même commit.
