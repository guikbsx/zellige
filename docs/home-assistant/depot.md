# Règles Home Assistant : le dépôt et la distribution

Ce que les sources demandent au dépôt : structure, HACS, manifeste, images de marque, intégration continue, versions, tests, contributions en amont. La fin de la page décrit ce que fait Spook, dont la page GitHub et le README serviront de modèle le moment venu.

Chaque règle renvoie à la ligne de sa source, au commit noté dans [sources.md](sources.md). Une règle qui vient de Spook ou du gabarit communautaire, et pas de la documentation officielle, le dit. Les numéros ne changent plus : une règle retirée garde le sien, marquée « retirée ». Les questions que ces règles laissent ouvertes sont dans [../architecture/questions-ouvertes.md](../architecture/questions-ouvertes.md).

## Règles

### C-01 Dépôt public sur GitHub

- **Règle.** Le dépôt doit rester public et hébergé sur GitHub, sinon HACS (et la liste par défaut) ne peut pas le prendre.
- **Pourquoi.** HACS ne fonctionne qu'avec des dépôts GitHub publics.
- **Sources.** [doc HACS · publish/start.md, l. 19][c1] · [doc HACS · publish/include.md, l. 17][c2]

### C-02 Une seule intégration, tout dans `custom_components/zellige/`

- **Règle.** Un seul sous-dossier sous `custom_components/`, nommé d'après le domaine (`zellige`). Tout ce dont l'intégration a besoin à l'exécution (y compris le paquet JavaScript construit) doit se trouver dans `custom_components/zellige/`. Ne pas mettre `content_in_root`.
- **Pourquoi.** S'il y a plusieurs sous-dossiers, HACS ne gère que le premier ; il ne copie que ce dossier chez l'utilisateur.
- **Sources.** [doc HACS · publish/integration.md, l. 13][c3] · [doc HACS · publish/integration.md, l. 14][c4]

### C-03 `hacs.json` à la racine, avec au moins `name`

- **Règle.** Créer `hacs.json` à la racine du dépôt (pas dans `custom_components/zellige/`), avec au minimum la clé `name`. Clés reconnues par la doc : `name`, `content_in_root`, `zip_release`, `filename`, `hide_default_branch`, `country`, `homeassistant`, `hacs`, `persistent_directory`.
- **Pourquoi.** C'est le manifeste que HACS lit pour l'affichage et les chemins ; la vérification « HACS manifest » exige `name`.
- **Sources.** [doc HACS · publish/start.md, l. 35][c5] · [doc HACS · publish/include.md, l. 79][c6]

### C-04 Déclarer la version minimale de Home Assistant dans `hacs.json`

- **Règle.** Renseigner `homeassistant` (version minimale) et le garder égal à la version de `homeassistant` utilisée en développement et en tests. Suffixe `b0` seulement si l'on veut autoriser les bêtas. Ne pas laisser un robot de dépendances monter `homeassistant` tout seul.
- **Pourquoi.** HACS refuse l'installation en dessous ; le gabarit désactive Renovate/Dependabot pour `homeassistant` afin qu'il reste aligné sur `hacs.json`.
- **Sources.** [doc HACS · publish/start.md, l. 77][c7] · [gabarit · .github/renovate.json, l. 13][c8]

### C-05 Clés minimales de `manifest.json`

- **Règle.** `custom_components/zellige/manifest.json` doit définir au moins `domain`, `documentation`, `issue_tracker`, `codeowners`, `name`, `version`.
- **Pourquoi.** L'action de validation de la Marketplace (contrôle `integration_manifest`) et la revue du catalogue exigent ces clés.
- **Sources.** [doc développeurs · marketplace/guides/catalog.md, l. 70][c123] · [doc HACS · publish/integration.md, l. 52][c9] · [doc développeurs · marketplace/reference/validation.md, l. 61][c141]

### C-06 `version` obligatoire et au format AwesomeVersion

- **Règle.** `version` est obligatoire pour une intégration personnalisée, en SemVer ou CalVer lisible par AwesomeVersion. Sans elle, la Marketplace refuse l'installation.
- **Pourquoi.** Elle aide au support et permet à Home Assistant de bloquer une version vulnérable.
- **Sources.** [doc développeurs · core/integrations/manifest.md, l. 220][c10] · [doc développeurs · blog/2021-01-29-custom-integration-changes.md, l. 33][c11]

### C-07 `integration_type` explicite

- **Règle.** Poser explicitement `integration_type` dans le manifeste (sinon `hub` par défaut).
- **Pourquoi.** Seul le cœur y est obligé, mais la doc conseille de la poser dans tous les cas.
- **Source.** [doc développeurs · core/integrations/manifest.md, l. 69][c12]

### C-08 `requirements` : seulement ce que le cœur n'apporte pas

- **Règle.** Ne lister dans `requirements` que les paquets Python absents des dépendances du cœur, épinglés (`paquet==x.y.z`).
- **Pourquoi.** Consigne de la doc du manifeste pour les intégrations personnalisées.
- **Source.** [doc développeurs · core/integrations/manifest.md, l. 151][c13]

### C-09 Description, topics, README, issues : réglages GitHub obligatoires

- **Règle.** Dans les réglages GitHub, renseigner une description courte, des topics, garder les issues activées, et fournir un README qui explique l'usage.
- **Pourquoi.** La description est affichée dans HACS ; les topics servent à la recherche ; ces trois points sont vérifiés (contrôles `description`, `topics`, `issues`).
- **Sources.** [doc HACS · publish/start.md, l. 23][c14] · [doc HACS · publish/start.md, l. 31][c15] · [doc HACS · publish/include.md, l. 109][c16]

### C-10 Licence reconnue par GitHub et approuvée par l'OSI

- **Règle.** Ajouter un fichier de licence OSI standard (le gabarit et Spook sont en MIT). Pas de licence maison ni non commerciale.
- **Pourquoi.** Une licence non identifiée (`NOASSERTION`) ou restrictive fait échouer le contrôle `license`.
- **Source.** [doc HACS · publish/include.md, l. 96][c17]

### C-11 Publier de vraies releases GitHub, pas seulement des tags

- **Règle.** Chaque version passe par une release GitHub publiée ; le nom du tag de la dernière release devient la version distante vue par HACS. Garder tag et `version` du manifeste alignés.
- **Pourquoi.** Sans release, HACS prend les 7 premiers caractères du dernier commit ; avec releases, il propose les 5 dernières.
- **Sources.** [doc HACS · publish/start.md, l. 90][c18] · [doc HACS · publish/integration.md, l. 73][c19]

### C-12 Images de marque dans `custom_components/zellige/brand/`

- **Règle.** Mettre les images de marque dans `custom_components/zellige/brand/`, au minimum `icon.png`. Ne plus passer par le dépôt `home-assistant/brands` (possible depuis Home Assistant 2026.3). Les images locales priment sur celles du dépôt brands.
- **Pourquoi.** HACS exige des images de marque (contrôle `brands`) et Home Assistant sert désormais les images locales.
- **Sources.** [doc développeurs · core/integrations/brands.md, l. 50][c20] · [doc HACS · publish/integration.md, l. 66][c21] · [doc HACS · publish/include.md, l. 59][c22]

### C-13 Noms et tailles des fichiers de marque

- **Règle.** Noms acceptés : `icon.png`, `dark_icon.png`, `logo.png`, `dark_logo.png` et leurs variantes `@2x`. Spook fournit les huit et vérifie par un test : icône carrée 256 px (512 en @2x), logo de 128 px de petit côté (256 en @2x).
- **Pourquoi.** Seuls ces noms sont servis. La doc donne désormais ces tailles, et accepte un logo de 128 à 256 px de petit côté (256 à 512 en @2x). Elle interdit d'utiliser les images de Home Assistant.
- **Sources.** [doc développeurs · core/integrations/brands.md, l. 35][c124] · [doc développeurs · core/integrations/brands.md, l. 36][c125] · [doc développeurs · blog/2026-02-24-brands-proxy-api.md, l. 28][c23] · [Spook · tests/test_brand.py, l. 33][c24] · [Spook · tests/test_brand.py, l. 34][c25]

### C-14 Ne jamais construire d'URL de marque vers le CDN à la main côté frontend

- **Règle.** Les images de marque passent par l'API locale `/api/brands/integration/{domain}/{image}`, authentifiée ; dans le frontend, ne pas coder en dur `brands.home-assistant.io`.
- **Pourquoi.** Depuis 2026.3 le navigateur ne va plus chercher le CDN ; les points d'accès exigent un jeton.
- **Sources.** [doc développeurs · blog/2026-02-24-brands-proxy-api.md, l. 39][c26] · [doc développeurs · core/integrations/brands.md, l. 61][c27]

### C-15 Domaine unique, sans conflit avec le cœur

- **Règle.** `zellige` ne doit pas être (ni devenir) le domaine d'une intégration du cœur ; ne jamais surcharger une intégration du cœur.
- **Pourquoi.** Contrôle « core domain conflict » à l'inclusion ; les surcharges du cœur sont refusées dans la liste par défaut.
- **Sources.** [doc HACS · publish/include.md, l. 66][c28] · [doc développeurs · core/integrations/file-structure.md, l. 53][c29]

### C-16 Action de validation de la Marketplace (`hacs/action`) en intégration continue

- **Règle.** Un workflow `.github/workflows/` avec `hacs/action`, `category: integration`, déclenché sur `push`, `pull_request`, un `schedule` quotidien et `workflow_dispatch`, avec `permissions` minimales (`permissions: {}` dans l'exemple officiel).
- **Pourquoi.** L'action vérifie le dépôt contre ce que demande le catalogue de la Marketplace, et l'exécution quotidienne détecte les casses dues à une évolution des règles. Elle garde son nom de l'époque de HACS.
- **Sources.** [doc développeurs · marketplace/reference/validation.md, l. 23][c126] · [doc HACS · publish/action.md, l. 8][c30] · [doc HACS · publish/action.md, l. 84][c31] · [gabarit · .github/workflows/validate.yml, l. 36][c32]

### C-17 Contrôles de l'action de validation et pas d'`ignore` durable

- **Règle.** Contrôles ignorables : `archived`, `brands`, `description`, `hacsjson`, `images`, `information`, `integration_categories`, `integration_connectivity`, `integration_manifest`, `issues`, `license`, `topics`. La clé `categories` absente ne donne qu'un avertissement, `connectivity` absente rien du tout ; une valeur inconnue fait échouer l'action. Ne garder aucun `ignore` (le gabarit ignore `brands` en attendant les images : à retirer dès qu'elles existent).
- **Pourquoi.** Pour entrer dans la liste par défaut, l'action doit passer sans erreur ni ignore. Depuis le 2026-12-24, la doc de la Marketplace cite aussi `integration_manifest` et `license`.
- **Sources.** [doc développeurs · marketplace/reference/validation.md, l. 44][c127] · [doc développeurs · marketplace/reference/validation.md, l. 59][c128] · [doc développeurs · marketplace/reference/validation.md, l. 61][c141] · [doc développeurs · marketplace/reference/validation.md, l. 63][c142] · [doc HACS · publish/action.md, l. 30][c33] · [doc HACS · publish/include.md, l. 19][c34] · [gabarit · .github/workflows/validate.yml, l. 37][c35]

### C-18 Hassfest en intégration continue

- **Règle.** Un job qui fait `actions/checkout` puis `home-assistant/actions/hassfest`, sur push, PR et une exécution quotidienne.
- **Pourquoi.** Exigé pour l'inclusion des intégrations ; l'action suit le canal bêta et prévient donc avant qu'une version de Home Assistant casse l'intégration.
- **Sources.** [doc HACS · publish/include.md, l. 20][c36] · [doc développeurs · blog/2020-04-16-hassfest.md, l. 39][c37] · [gabarit · .github/workflows/validate.yml, l. 27][c38]

### C-19 Ce que hassfest vérifie (d'après les sources)

- **Règle.** S'attendre à ce que hassfest valide les données de l'intégration : manifeste (dont `version`), fichiers de traduction, schémas d'actions (`services.yaml`, par exemple le filtre `device` interdit dans un sélecteur `target`). La liste détaillée des contrôles n'est pas dans ces sources.
- **Pourquoi.** C'est l'outil interne qui valide toutes les intégrations, ouvert aux intégrations personnalisées.
- **Sources.** [doc développeurs · blog/2020-04-16-hassfest.md, l. 11][c39] · [doc développeurs · core/integrations/translations.md, l. 352][c40] · [doc développeurs · blog/2025-10-14-device-filter-removed-from-target-selector.md, l. 13][c41]

### C-20 Traductions : `translations/en.json` écrit à la main, jamais `strings.json`

- **Règle.** Pour une intégration personnalisée, écrire directement `custom_components/zellige/translations/en.json` en texte complet, sans `strings.json` ni références `[%key:...%]`.
- **Pourquoi.** `strings.json` et les références sont une étape de construction propre au cœur ; sinon l'interface affiche des clés brutes.
- **Sources.** [doc développeurs · core/integrations/translations.md, l. 337][c42] · [Spook · AGENTS.md, l. 51][c43]

### C-21 Paquet frontend construit : `zip_release` + `filename`

- **Règle.** Si le paquet JavaScript construit n'est pas commité, livrer l'intégration en archive de release : `"zip_release": true` et `"filename": "zellige.zip"` dans `hacs.json`, archive contenant le contenu de `custom_components/zellige/` (bundle compris) jointe à chaque release.
- **Pourquoi.** C'est la voie documentée par HACS et par la Marketplace pour des fichiers construits à la release, et elle exige `filename`. Committer le paquet construit est l'autre voie admise.
- **Sources.** [doc développeurs · marketplace/guides/releases.md, l. 63][c129] · [doc HACS · publish/start.md, l. 43][c44] · [Spook · hacs.json, l. 7][c45]

### C-22 Vérifier en CI que l'archive contient bien le bundle

- **Règle.** Rejouer à chaque PR qui touche le frontend ce que fait la release (construire, zipper, lister le zip avec `unzip -Z1`, `grep` des fichiers attendus), et refaire le même contrôle dans le workflow de release avant l'envoi.
- **Pourquoi.** Le workflow de release ne peut pas être essayé sans release ; ce que Home Assistant doit charger doit être dans le zip.
- **Sources.** [Spook · .github/workflows/frontend.yaml, l. 90][c46] · [Spook · .github/workflows/release.yaml, l. 239][c47]

### C-23 Construire dans un job séparé, en lecture seule

- **Règle.** Dans le workflow de release, construire le frontend dans un job `contents: read`, passer le résultat en artefact, et ne donner `contents: write` qu'au job qui zippe et envoie ; installer avec `npm ci --ignore-scripts`, sans cache.
- **Pourquoi.** Le code des outils de build ne doit jamais approcher un jeton qui peut écrire dans le dépôt.
- **Sources.** [Spook · .github/workflows/release.yaml, l. 11][c48] · [Spook · .github/workflows/release.yaml, l. 62][c49]

### C-24 Workflows durcis : permissions minimales, pas d'identifiants persistés, zizmor

- **Règle.** Chaque workflow déclare `permissions` au plus juste (`{}` ou `contents: read`), chaque `actions/checkout` met `persist-credentials: false`, et `zizmor` analyse `.github/workflows/` en CI.
- **Pourquoi.** Pratique commune au gabarit et à Spook ; Spook en fait un contrôle CI et un hook prek.
- **Sources.** [gabarit · .github/workflows/lint.yml, l. 21][c50] · [Spook · AGENTS.md, l. 17][c51]

### C-25 Épingler les actions sur un SHA

- **Règle.** Épingler chaque `uses:` sur un SHA de commit avec la version ou la branche en commentaire (`@<sha> # main`), jamais sur une branche nue ; activer Dependabot ou Renovate pour les mettre à jour. Option Spook : `.github/workflows/actions.lock` régénéré par `gh actions-lock --no-narrow`, jamais édité à la main.
- **Pourquoi.** HACS demande un outil de mise à jour si l'on épingle ; Spook bloque en CI les références de branche.
- **Sources.** [doc HACS · publish/action.md, l. 52][c52] · [Spook · .github/workflows/actions-lock.yaml, l. 38][c53] · [Spook · AGENTS.md, l. 56][c54]

### C-26 Ruff : lint et format vérifiés en CI

- **Règle.** `ruff check` et `ruff format --check` en CI (le gabarit et Spook partent de `select = ["ALL"]` avec quelques exclusions incompatibles avec le formateur).
- **Pourquoi.** La liste de contrôle Home Assistant demande un code formaté par Ruff.
- **Sources.** [doc développeurs · core/development/checklist.md, l. 12][c55] · [gabarit · .github/workflows/lint.yml, l. 41][c56]

### C-27 prek plutôt que pre-commit

- **Règle.** Pour les hooks locaux, utiliser `prek` avec un `.pre-commit-config.yaml` (Spook : ruff, check-json/toml/yaml, zizmor, pylint…).
- **Pourquoi.** Home Assistant a remplacé pre-commit par prek, compatible avec le même fichier et plus rapide.
- **Sources.** [doc développeurs · blog/2026-01-13-replace-pre-commit-with-prek.md, l. 11][c57] · [Spook · AGENTS.md, l. 16][c58]

### C-28 Python 3.14 comme cible

- **Règle.** Cibler Python 3.14 (ruff `target-version = "py314"`, CI en 3.14) ; ne pas écrire de contournements pour des versions plus anciennes.
- **Pourquoi.** C'est le minimum officiel de Home Assistant.
- **Sources.** [cœur · AGENTS.md, l. 36][c59] · [gabarit · .ruff.toml, l. 3][c60]

### C-29 Conventions de tests reprises du cœur

- **Règle.** Paramètres de test annotés avec des types concrets, `pytest.mark.parametrize` avec `pytest.param(id=...)` plutôt que des tests dupliqués, pas de branches dans les tests, instantanés Syrupy (`.ambr`).
- **Pourquoi.** Consignes que l'équipe Home Assistant donne aux agents dans son dépôt.
- **Sources.** [cœur · AGENTS.md, l. 44][c61] · [cœur · AGENTS.md, l. 49][c62]

### C-30 Commits et PR : historique lisible, gabarit intact

- **Règle.** Une fois la PR ouverte, ne pas amender, écraser ni rebaser les commits déjà poussés ; remplir le gabarit de PR sans rien en retirer, cases non cochées comprises.
- **Pourquoi.** Les relecteurs doivent suivre l'historique et voir ce qui n'a pas été coché.
- **Sources.** [cœur · AGENTS.md, l. 7][c63] · [cœur · AGENTS.md, l. 12][c64]

### C-31 Labels de PR obligatoires et Release Drafter

- **Règle (pratique Spook).** Chaque PR porte un label de la liste (`breaking-change`, `bugfix`, `new-feature`, `enhancement`, `maintenance`, `ci`, `dependencies`, `documentation`, …), vérifié en CI ; Release Drafter construit le brouillon de release et choisit major/minor/patch d'après ces labels, tag `v$RESOLVED_VERSION`.
- **Pourquoi.** Les notes de version et le numéro sont produits sans saisie manuelle.
- **Sources.** [Spook · .github/workflows/pr-labels.yaml, l. 21][c65] · [Spook · .github/release-drafter.yml, l. 3][c66]

### C-32 Politique IA d'Open Home Foundation : à qui elle s'applique

- **Règle.** Elle s'applique aux dépôts des organisations `home-assistant` et `home-assistant-libs`, donc à toute contribution que Zellige ferait en amont (core, frontend, brands, docs), pas à notre propre dépôt. Pour ces contributions : un humain relit, comprend et sait expliquer chaque changement ; aucun agent autonome.
- **Pourquoi.** Le temps des mainteneurs ; les PR et issues jugées autonomes sont fermées.
- **Sources.** [doc développeurs · blog/2026-07-20-ai-policy.md, l. 13][c67] · [doc développeurs · start/ai-policy.md, l. 24][c68] · [doc développeurs · start/ai-policy.md, l. 57][c69]

### C-33 Agents : ne rien publier au nom de l'utilisateur

- **Règle.** Un agent ne crée pas d'issue ni de PR de lui-même et ne poste ni commentaire ni revue sans que l'utilisateur ait demandé l'envoi de ce texte ; il propose le texte et laisse l'envoi à l'humain. Tout contexte IA cité dans un commentaire va dans un bloc de citation, signalé comme tel.
- **Pourquoi.** Consigne de l'`AGENTS.md` du cœur et de la politique IA.
- **Sources.** [cœur · AGENTS.md, l. 82][c70] · [doc développeurs · start/ai-policy.md, l. 34][c71]

### C-34 L'échelle de qualité comme repère, sans note officielle

- **Règle.** L'échelle de qualité ne note pas les intégrations personnalisées (catégorie « Custom ») ; s'en servir comme liste de contrôle, en visant au moins le bronze, sans prétendre à un niveau officiel. Ne pas compter sur une entrée dans le cœur.
- **Pourquoi.** La doc présente l'échelle comme un bon guide pour elles, et le bronze est le minimum du cœur. Depuis le 2026-12-01, le cœur n'accepte plus de nouvelle intégration : il choisit lui-même celles qu'il invite.
- **Sources.** [doc développeurs · blog/2026-12-01-new-integrations-go-to-the-marketplace.md, l. 13][c130] · [doc développeurs · marketplace/guides/integrations.md, l. 225][c72] · [doc développeurs · core/quality-scale/index.md, l. 32][c73]

### C-35 Inclusion dans la liste par défaut (plus tard)

- **Règle.** Quand le projet sera prêt : dépôt ajoutable comme dépôt personnalisé, actions HACS et hassfest au vert sans ignore, puis release complète (un tag ne suffit pas), puis PR dans `hacs/default` (fichier `integration`, ordre alphabétique, nouvelle branche, pas depuis un compte d'organisation, gabarit rempli). Il faut au moins une release.
- **Pourquoi.** Les PR qui ne respectent pas ces points sont mises en brouillon ou fermées sans préavis. La revue prend des mois ; en attendant, on installe depuis un lien.
- **Sources.** [doc développeurs · marketplace/guides/catalog.md, l. 47][c131] · [doc HACS · publish/include.md, l. 21][c74] · [doc HACS · publish/include.md, l. 35][c75] · [doc HACS · publish/include.md, l. 87][c76]

### C-36 HACS est devenu la Marketplace de Home Assistant

- **Règle.** Depuis Home Assistant 2026.11, HACS est intégré sous le nom « Marketplace » ; dans le README, proposer le lien My Home Assistant vers la Marketplace (`marketplace_repository`, comme Spook). Entourer les étapes d'installation des marqueurs `ha-marketplace:exclude-start` et `ha-marketplace:exclude-end`. Tant que le dépôt n'est pas au catalogue, le README dit qu'il faut un compte administrateur et un compte GitHub connecté pour l'ajouter, et que sans ce compte les mises à jour ne sont plus cherchées.
- **Pourquoi.** À partir de 2026.11, Home Assistant bloque l'intégration HACS, remplacée par la Marketplace. Celle-ci affiche le README sous son propre bouton d'installation et, depuis 2026.12, en retire les passages marqués. L'action `hacs/action`, le catalogue `hacs/default` et `hacs.json` restent valables : seuls leurs noms disent encore HACS, ils appartiennent à la Marketplace.
- **Sources.** [doc développeurs · marketplace/guides/catalog.md, l. 33][c132] · [doc développeurs · marketplace/reference/repository-structure.md, l. 120][c133] · [doc développeurs · marketplace/reference/repository-structure.md, l. 25][c134] · [doc développeurs · marketplace/how-it-works.md, l. 10][c143] · [doc développeurs · marketplace/guides/catalog.md, l. 18][c144] · [doc développeurs · marketplace/guides/catalog.md, l. 19][c145] · [doc HACS · publish/index.md, l. 8][c77] · [Spook · README.md, l. 56][c78]

## Ce que fait Spook

### Livraison du frontend construit

- Le frontend (dossier `frontend/`, Lit pour le tableau de bord, Vue/Nuxt UI pour le panneau) est construit dans `custom_components/spook/static/`, ignoré par git : rien de construit n'est commité. ([Spook · AGENTS.md, l. 38][c79] · [Spook · .gitignore, l. 131][c80])
- `hacs.json` déclare `zip_release` et `filename: spook.zip` ; la release zippe tout `custom_components/spook/` après y avoir déposé les frontends construits. ([Spook · hacs.json, l. 6][c81] · [Spook · .github/workflows/release.yaml, l. 237][c82])
- Pour une préversion qui ne livre que l'intégration, le zip est vérifié (bundle `.js` et copie `.br` précompressée, panneau JS/CSS), signé avec sigstore, puis envoyé par `gh release upload`. La signature n'est pas jointe, car elle pose problème à HACS. Depuis le 2026-12, une version stable ou bêta livre aussi une extension VS Code : le zip est alors construit par un script dans le job en lecture seule, essayé, signé dans un job à part, puis publié. ([Spook · .github/workflows/release.yaml, l. 278][c83] · [Spook · .github/workflows/release.yaml, l. 247][c84] · [Spook · .github/workflows/release.yaml, l. 81][c146])
- Le panneau doit tenir en un seul fichier JS (contrôle CI), sinon un second exemplaire serait chargé. ([Spook · .github/workflows/frontend.yaml, l. 160][c85])
- CI frontend : `npm ci --ignore-scripts`, lint, typecheck, test, build, `npm run size` (taille du bundle du tableau de bord). ([Spook · .github/workflows/frontend.yaml, l. 87][c86])

### Tests et environnement de développement

- Spook : `uv` partout (`uv sync`, `uv run pytest`), harnais `pytest-homeassistant` épinglé, `pytest-cov`, `asyncio_mode = "auto"`, couverture branche sur `custom_components/spook`, exécution parallèle (`--numprocesses logical`), envoi à Codecov. ([Spook · pyproject.toml, l. 176][c87] · [Spook · pyproject.toml, l. 124][c88] · [Spook · .github/workflows/tests.yml, l. 46][c89])
- Version ciblée : Python `>=3.14.2`, Home Assistant `>=2026.12.1` (même valeur dans `hacs.json` et le badge du README) ; CI en Python 3.14. ([Spook · pyproject.toml, l. 41][c90] · [Spook · pyproject.toml, l. 39][c91])
- Canari quotidien contre la branche `dev` de Home Assistant, avec le harnais de test pris dans le dépôt du cœur ; un échec y est un avertissement, pas un blocage de release. ([Spook · .github/workflows/tests-ha-dev.yml, l. 6][c92] · [Spook · .github/workflows/tests-ha-dev.yml, l. 84][c93])
- Les dépendances de développement que les tests tirent d'intégrations du cœur sont listées une à une dans `[dependency-groups] dev`, chacune avec sa raison en commentaire. ([Spook · pyproject.toml, l. 154][c94])
- Arborescence des tests : `tests/conftest.py`, des tests transverses à la racine (`test_setup.py`, `test_translations.py`, `test_brand.py`, `test_layout.py`…) et un sous-dossier par paquet de l'intégration (`tests/<package>/test_<module>.py`), imposé par `tests/test_layout.py`. ([Spook · AGENTS.md, l. 48][c95])
- Conteneur : `.devcontainer/` avec Dockerfile (image `devcontainers/python:3.15`, paquets système pour Home Assistant), fonctionnalités `github-cli`, `node`, `uv`, ports 8123 et 3000, `uv sync` puis `prek install`. Pour le frontend, une instance Home Assistant sous Docker. ([Spook · .devcontainer/Dockerfile, l. 1][c96] · [Spook · .devcontainer/devcontainer.json, l. 22][c97] · [Spook · AGENTS.md, l. 39][c98])
- Gabarit (pour comparaison) : pas de tests du tout ; il renvoie vers `pytest-homeassistant-custom-component`. Environnement : `.devcontainer.json` (Python 3.14), `scripts/setup` (pip), `scripts/develop` (lance `hass` avec `config/` et `PYTHONPATH` vers `custom_components`), `scripts/lint`, `homeassistant==2026.6.4` épinglé dans `requirements_dev.txt`. ([gabarit · README.md, l. 56][c99] · [gabarit · scripts/develop, l. 17][c100] · [gabarit · requirements_dev.txt, l. 3][c101] · [gabarit · config/configuration.yaml, l. 12][c102])

### Version et release

- Spook : `version` vaut `0.0.0` dans le dépôt ; à la publication d'une release, le workflow `release.yaml` (déclenché par `release: published`) réécrit `version` dans chaque `manifest.json` avec le nom du tag, sans le `v`. ([Spook · spook/manifest.json, l. 104][c103] · [Spook · .github/workflows/release.yaml, l. 200][c104])
- Le brouillon de release est tenu par Release Drafter à chaque push sur `main` ; catégories et niveau de version déduits des labels des PR, `default: patch`. ([Spook · .github/workflows/release-drafter.yaml, l. 21][c105] · [Spook · .github/release-drafter.yml, l. 57][c106])
- Après la release, le site de documentation est reconstruit (page « what's new » tirée des releases). ([Spook · .github/workflows/release.yaml, l. 625][c107])
- Gabarit : `version` à `0.1.0` dans le manifeste, aucun workflow de release ; le README dit seulement de créer une première release. ([gabarit · integration_blueprint/manifest.json, l. 11][c108] · [gabarit · README.md, l. 58][c109])

### `AGENTS.md` et `CLAUDE.md` de Spook

- Ouverture : ce qu'est Spook et où vit chaque partie (`custom_components/spook/`, `tests/`, `documentation/` en Nuxt, `frontend/` avec renvoi à `frontend/README.md`). ([Spook · AGENTS.md, l. 6][c110])
- « Commands » : commandes exactes, une ligne chacune, groupées en intégration (uv, pytest, ruff, pylint via prek, zizmor, scripts maison qui régénèrent des fichiers avec « un test échoue s'ils sont périmés »), site (`npm ci`, `npm run dev`, `npm run build`) et frontends (lint, typecheck, test, build, size, Home Assistant en Docker). ([Spook · AGENTS.md, l. 37][c111])
- « Rules » : règles courtes et impératives : emplacement des modules et des tests, l'anglais comme langue source, titres de doc qui ne changent jamais, seul `en.json` édité à la main, « Home Assistant » écrit en entier, icônes, toute nouvelle dépendance npm demandée d'abord, différentiel des lecteurs de templates, lockfile des actions. ([Spook · AGENTS.md, l. 54][c112] · [Spook · AGENTS.md, l. 52][c113])
- « Website translations » : trois dossiers, trois règles (sortie générée jamais éditée, corpus édité à la main, pipeline), contrôle CI et commande locale. ([Spook · AGENTS.md, l. 62][c114])
- `CLAUDE.md` tient en une ligne qui importe `AGENTS.md` : une seule source de vérité pour tous les agents. ([Spook · CLAUDE.md, l. 1][c115])
- L'`AGENTS.md` de Spook ne dit rien de la politique IA ni des commits/PR (contrairement à celui du cœur).

### Structure du README de Spook

1. Bannière (logo et slogan), puis un titre qui promet quelque chose plutôt que de décrire.
2. Deux phrases de bénéfice, puis une ligne de trois affirmations très courtes : gratuit, sans YAML, en place en quelques minutes.
3. Quatre badges shields.io : étoiles, téléchargements, dernière release, version minimale de Home Assistant.
4. Capture d'écran du panneau avec texte alternatif descriptif, et une phrase + lien.
5. Une section « ça vous dit quelque chose ? » : trois situations vécues, puis une chute en trois phrases très courtes.
6. « Ce que vous obtenez » : un paragraphe par fonction, avec un emoji, une phrase en gras, deux ou trois phrases concrètes et un lien vers la documentation.
7. « Sans risque à essayer » : gratuit, ne modifie rien sans demander, facile à retirer ; un encadré dit que le projet ne fait pas partie de Home Assistant.
8. « Obtenir Spook » : version minimale, bouton My Home Assistant vers la Marketplace, trois étapes numérotées.
9. « Vous aimez Spook ? » (étoile, sponsor, lettre d'information), puis « Plus » : aide, documentation, traduction (Weblate), contribution, compétence pour agents de code, licence.
10. Ton : phrases courtes, deuxième personne, concret, humour léger ; mur des contributeurs (contrib.rocks) en pied.

Sources : [Spook · README.md, l. 7][c116] · [Spook · README.md, l. 50][c117] · [Spook · README.md, l. 12][c118]

## Changements récents

- **2026-01-13, « Replacing pre-commit with prek »** : le cœur passe de `pre-commit` à `prek`, avec le même `.pre-commit-config.yaml`. Pas d'échéance. ([doc développeurs · blog/2026-01-13-replace-pre-commit-with-prek.md, l. 11][c57])
- **2026-02-24, « Custom integrations can now ship their own brand images »** : à partir de Home Assistant 2026.3, dossier `brand/` dans l'intégration ; les images passent par une API locale authentifiée (`/api/brands/...`). Effet depuis 2026.3. ([doc développeurs · blog/2026-02-24-brands-proxy-api.md, l. 11][c119])
- **2025-10-14, filtre `device` retiré du sélecteur `target`** : hassfest échoue sur les actions qui l'utilisent ; la validation échoue dans le cœur à partir de 2026.11 (échéance passée). ([doc développeurs · blog/2025-10-14-device-filter-removed-from-target-selector.md, l. 15][c120])
- **2026-07-20, politique IA d'Open Home Foundation** : s'applique à tous les dépôts `home-assistant` et `home-assistant-libs`, qui reçoivent un `AI_POLICY.md` et une référence dans leurs `AGENTS.md`. Pas d'échéance. ([doc développeurs · blog/2026-07-20-ai-policy.md, l. 22][c121])
- **2026-09-30, Probatio remplace voluptuous** (depuis 2026.9) : rien à changer pour les intégrations personnalisées (`import voluptuous as vol` reste résolu), mais les messages d'erreur changent et la validation est plus stricte par endroits. Les tests qui comparent ces messages sont à revoir. ([doc développeurs · blog/2026-09-30-probatio-validation-engine.md, l. 29][c122])
- **HACS devient la Marketplace (Home Assistant 2026.11)** : annoncé par l'encadré de `publish/index.md` dans la doc de HACS, qui renvoie vers les guides de contributors.home-assistant.io/marketplace/, lus le 2026-12-21.
- **2026-10-16, la documentation des développeurs déménage** vers `contributors.home-assistant.io`, avec de nouveaux guides pour la Marketplace. Les liens de cette page y mènent depuis le 2026-12-21. Règles corrigées à cette occasion : C-05, C-06, C-07, C-13, C-16, C-17, C-21, C-34, C-35 et C-36.
- **2026-10-20 et 2026-12-03, clés `categories` et `connectivity`** : facultatives dans le manifeste, mais une valeur inconnue fait échouer l'action HACS. ([doc développeurs · blog/2026-10-20-integration-categories.md, l. 36][c136] · [doc développeurs · blog/2026-12-03-marketplace-connectivity.md, l. 32][c140])
- **2026-11-25, parties du README réservées à GitHub** : la Marketplace les retire à partir de 2026.12. ([doc développeurs · blog/2026-11-25-leave-readme-sections-out-of-the-marketplace.md, l. 13][c135])
- **2026-12-01, le cœur ferme ses portes aux nouvelles intégrations** : elles vont à la Marketplace. ([doc développeurs · blog/2026-12-01-new-integrations-go-to-the-marketplace.md, l. 13][c130])
- **2026-12-24, les noms « HACS » dans la documentation** : l'action, le catalogue et `hacs.json` sont désormais présentés comme ceux de la Marketplace. La même mise à jour ajoute `integration_manifest` et `license` aux contrôles cités, et décrit les dépôts personnalisés (C-05, C-16, C-17, C-36). Pas d'échéance. ([doc développeurs · marketplace/reference/validation.md, l. 11][c147] · [doc développeurs · marketplace/guides/catalog.md, l. 14][c148])
- À regarder côté frontend : 2026-04-21 « Registering custom dashboard strategies » (2026.5) et 2026-05-27 « Custom card suggestions in the card picker » (2026.6), qui concernent directement un tableau de bord personnalisé.

## Non trouvé

- Aucune règle sur le nombre ou le choix des topics, ni sur la longueur de la description. La clé `render_readme` utilisée par Spook n'est dans aucune table de clés, et la Marketplace ignore les clés qu'elle ne connaît pas ([doc développeurs · marketplace/reference/hacs-json.md, l. 33][c139]).
- Rien sur ce que télécharge HACS pour la branche par défaut quand `zip_release` est actif (Spook n'a pas `hide_default_branch`).
- Pas de liste détaillée des contrôles de hassfest pour une intégration personnalisée. Seuls sont documentés : « valid data », traductions, `version`, filtre `device` des sélecteurs. Rien sur une éventuelle validation de `quality_scale` pour une intégration personnalisée.
- Rien sur l'application de la politique IA aux dépôts tiers ni à HACS (qui n'est pas dans les organisations nommées).
- Le gabarit cite encore `pytest-homeassistant-custom-component`. La doc officielle le remplace par `pytest-homeassistant` ([doc développeurs · marketplace/guides/testing.md, l. 10][c137], règle A-42).
- Aucune consigne officielle sur la manière d'injecter la version dans le manifeste. La doc demande seulement qu'elle soit égale au tag ([doc développeurs · marketplace/guides/releases.md, l. 20][c138]).

[c1]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/start.md?plain=1#L19
[c2]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/include.md?plain=1#L17
[c3]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/integration.md?plain=1#L13
[c4]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/integration.md?plain=1#L14
[c5]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/start.md?plain=1#L35
[c6]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/include.md?plain=1#L79
[c7]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/start.md?plain=1#L77
[c8]: https://github.com/ludeeus/integration_blueprint/blob/cd399dac2a7e88d899dd62b3f5d8bbf91f1adadd/.github/renovate.json#L13
[c9]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/integration.md?plain=1#L52
[c10]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/core/integrations/manifest.md?plain=1#L220
[c11]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2021-01-29-custom-integration-changes.md?plain=1#L33
[c12]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/core/integrations/manifest.md?plain=1#L69
[c13]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/core/integrations/manifest.md?plain=1#L151
[c14]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/start.md?plain=1#L23
[c15]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/start.md?plain=1#L31
[c16]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/include.md?plain=1#L109
[c17]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/include.md?plain=1#L96
[c18]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/start.md?plain=1#L90
[c19]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/integration.md?plain=1#L73
[c20]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/brands.md?plain=1#L50
[c21]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/integration.md?plain=1#L66
[c22]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/include.md?plain=1#L59
[c23]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-02-24-brands-proxy-api.md?plain=1#L28
[c24]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/tests/test_brand.py#L33
[c25]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/tests/test_brand.py#L34
[c26]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-02-24-brands-proxy-api.md?plain=1#L39
[c27]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/brands.md?plain=1#L61
[c28]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/include.md?plain=1#L66
[c29]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/file-structure.md?plain=1#L53
[c30]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/action.md?plain=1#L8
[c31]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/action.md?plain=1#L84
[c32]: https://github.com/ludeeus/integration_blueprint/blob/cd399dac2a7e88d899dd62b3f5d8bbf91f1adadd/.github/workflows/validate.yml#L36
[c33]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/action.md?plain=1#L30
[c34]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/include.md?plain=1#L19
[c35]: https://github.com/ludeeus/integration_blueprint/blob/cd399dac2a7e88d899dd62b3f5d8bbf91f1adadd/.github/workflows/validate.yml#L37
[c36]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/include.md?plain=1#L20
[c37]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2020-04-16-hassfest.md?plain=1#L39
[c38]: https://github.com/ludeeus/integration_blueprint/blob/cd399dac2a7e88d899dd62b3f5d8bbf91f1adadd/.github/workflows/validate.yml#L27
[c39]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2020-04-16-hassfest.md?plain=1#L11
[c40]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/translations.md?plain=1#L352
[c41]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2025-10-14-device-filter-removed-from-target-selector.md?plain=1#L13
[c42]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/translations.md?plain=1#L337
[c43]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/AGENTS.md?plain=1#L51
[c44]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/start.md?plain=1#L43
[c45]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/hacs.json#L7
[c46]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/.github/workflows/frontend.yaml#L90
[c47]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/.github/workflows/release.yaml#L239
[c48]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/.github/workflows/release.yaml#L11
[c49]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/.github/workflows/release.yaml#L62
[c50]: https://github.com/ludeeus/integration_blueprint/blob/cd399dac2a7e88d899dd62b3f5d8bbf91f1adadd/.github/workflows/lint.yml#L21
[c51]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/AGENTS.md?plain=1#L17
[c52]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/action.md?plain=1#L52
[c53]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/.github/workflows/actions-lock.yaml#L38
[c54]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/AGENTS.md?plain=1#L56
[c55]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/development/checklist.md?plain=1#L12
[c56]: https://github.com/ludeeus/integration_blueprint/blob/cd399dac2a7e88d899dd62b3f5d8bbf91f1adadd/.github/workflows/lint.yml#L41
[c57]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-01-13-replace-pre-commit-with-prek.md?plain=1#L11
[c58]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/AGENTS.md?plain=1#L16
[c59]: https://github.com/home-assistant/core/blob/454105a479c32624746b2b963a4a0a572799637b/AGENTS.md?plain=1#L36
[c60]: https://github.com/ludeeus/integration_blueprint/blob/cd399dac2a7e88d899dd62b3f5d8bbf91f1adadd/.ruff.toml#L3
[c61]: https://github.com/home-assistant/core/blob/454105a479c32624746b2b963a4a0a572799637b/AGENTS.md?plain=1#L44
[c62]: https://github.com/home-assistant/core/blob/454105a479c32624746b2b963a4a0a572799637b/AGENTS.md?plain=1#L49
[c63]: https://github.com/home-assistant/core/blob/454105a479c32624746b2b963a4a0a572799637b/AGENTS.md?plain=1#L7
[c64]: https://github.com/home-assistant/core/blob/454105a479c32624746b2b963a4a0a572799637b/AGENTS.md?plain=1#L12
[c65]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/.github/workflows/pr-labels.yaml#L21
[c66]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/.github/release-drafter.yml#L3
[c67]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-07-20-ai-policy.md?plain=1#L13
[c68]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/start/ai-policy.md?plain=1#L24
[c69]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/start/ai-policy.md?plain=1#L57
[c70]: https://github.com/home-assistant/core/blob/454105a479c32624746b2b963a4a0a572799637b/AGENTS.md?plain=1#L82
[c71]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/start/ai-policy.md?plain=1#L34
[c72]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/guides/integrations.md?plain=1#L225
[c73]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/quality-scale/index.md?plain=1#L32
[c74]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/include.md?plain=1#L21
[c75]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/include.md?plain=1#L35
[c76]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/include.md?plain=1#L87
[c77]: https://github.com/hacs/documentation/blob/4f06a5bd11088a21a453fdcb3eda1603353e6c8a/source/docs/publish/index.md?plain=1#L8
[c78]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/README.md?plain=1#L56
[c79]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/AGENTS.md?plain=1#L38
[c80]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/.gitignore#L131
[c81]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/hacs.json#L6
[c82]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/.github/workflows/release.yaml#L237
[c83]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/.github/workflows/release.yaml#L278
[c84]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/.github/workflows/release.yaml#L247
[c85]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/.github/workflows/frontend.yaml#L160
[c86]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/.github/workflows/frontend.yaml#L87
[c87]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/pyproject.toml#L176
[c88]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/pyproject.toml#L124
[c89]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/.github/workflows/tests.yml#L46
[c90]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/pyproject.toml#L41
[c91]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/pyproject.toml#L39
[c92]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/.github/workflows/tests-ha-dev.yml#L6
[c93]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/.github/workflows/tests-ha-dev.yml#L84
[c94]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/pyproject.toml#L154
[c95]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/AGENTS.md?plain=1#L48
[c96]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/.devcontainer/Dockerfile#L1
[c97]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/.devcontainer/devcontainer.json#L22
[c98]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/AGENTS.md?plain=1#L39
[c99]: https://github.com/ludeeus/integration_blueprint/blob/cd399dac2a7e88d899dd62b3f5d8bbf91f1adadd/README.md?plain=1#L56
[c100]: https://github.com/ludeeus/integration_blueprint/blob/cd399dac2a7e88d899dd62b3f5d8bbf91f1adadd/scripts/develop#L17
[c101]: https://github.com/ludeeus/integration_blueprint/blob/cd399dac2a7e88d899dd62b3f5d8bbf91f1adadd/requirements_dev.txt#L3
[c102]: https://github.com/ludeeus/integration_blueprint/blob/cd399dac2a7e88d899dd62b3f5d8bbf91f1adadd/config/configuration.yaml#L12
[c103]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/custom_components/spook/manifest.json#L104
[c104]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/.github/workflows/release.yaml#L200
[c105]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/.github/workflows/release-drafter.yaml#L21
[c106]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/.github/release-drafter.yml#L57
[c107]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/.github/workflows/release.yaml#L625
[c108]: https://github.com/ludeeus/integration_blueprint/blob/cd399dac2a7e88d899dd62b3f5d8bbf91f1adadd/custom_components/integration_blueprint/manifest.json#L11
[c109]: https://github.com/ludeeus/integration_blueprint/blob/cd399dac2a7e88d899dd62b3f5d8bbf91f1adadd/README.md?plain=1#L58
[c110]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/AGENTS.md?plain=1#L6
[c111]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/AGENTS.md?plain=1#L37
[c112]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/AGENTS.md?plain=1#L54
[c113]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/AGENTS.md?plain=1#L52
[c114]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/AGENTS.md?plain=1#L62
[c115]: https://github.com/frenck/spook/blob/78bfe5bc8e9f96097c12e7a22443daa1c4f28b35/CLAUDE.md?plain=1#L1
[c116]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/README.md?plain=1#L7
[c117]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/README.md?plain=1#L50
[c118]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/README.md?plain=1#L12
[c119]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-02-24-brands-proxy-api.md?plain=1#L11
[c120]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2025-10-14-device-filter-removed-from-target-selector.md?plain=1#L15
[c121]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-07-20-ai-policy.md?plain=1#L22
[c122]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-09-30-probatio-validation-engine.md?plain=1#L29
[c123]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/guides/catalog.md?plain=1#L70
[c124]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/brands.md?plain=1#L35
[c125]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/core/integrations/brands.md?plain=1#L36
[c126]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/reference/validation.md?plain=1#L23
[c127]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/reference/validation.md?plain=1#L44
[c128]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/reference/validation.md?plain=1#L59
[c129]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/guides/releases.md?plain=1#L63
[c130]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-12-01-new-integrations-go-to-the-marketplace.md?plain=1#L13
[c131]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/guides/catalog.md?plain=1#L47
[c132]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/guides/catalog.md?plain=1#L33
[c133]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/reference/repository-structure.md?plain=1#L120
[c134]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/reference/repository-structure.md?plain=1#L25
[c135]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-11-25-leave-readme-sections-out-of-the-marketplace.md?plain=1#L13
[c136]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-10-20-integration-categories.md?plain=1#L36
[c137]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/docs/marketplace/guides/testing.md?plain=1#L10
[c138]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/guides/releases.md?plain=1#L20
[c139]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/reference/hacs-json.md?plain=1#L33
[c140]: https://github.com/home-assistant/contributors.home-assistant.io/blob/353bcaf2663b037d4702c8daf67c04608ef8836b/src/content/blog/2026-12-03-marketplace-connectivity.md?plain=1#L32
[c141]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/reference/validation.md?plain=1#L61
[c142]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/reference/validation.md?plain=1#L63
[c143]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/how-it-works.md?plain=1#L10
[c144]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/guides/catalog.md?plain=1#L18
[c145]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/guides/catalog.md?plain=1#L19
[c146]: https://github.com/frenck/spook/blob/3745013ed32ab223afe933f4895ac378559dfef2/.github/workflows/release.yaml#L81
[c147]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/reference/validation.md?plain=1#L11
[c148]: https://github.com/home-assistant/contributors.home-assistant.io/blob/7e756f322df106f32ae6646adbec82b367c77bb5/src/content/docs/marketplace/guides/catalog.md?plain=1#L14
