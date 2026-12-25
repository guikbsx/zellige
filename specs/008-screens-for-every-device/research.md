# Research : des écrans pour chaque appareil

Vérifié le 2026-12-24 dans le code de Home Assistant installé par le dépôt. Le plan de chaque vague relit la documentation et les règles de `docs/home-assistant/` avant d'écrire.

| # | Sujet | Constat | Décision |
|---|---|---|---|
| R1 | Installer une mise à jour | `update.install`, `skip` et `clear_skipped` sont des services réservés aux administrateurs. Les notes de version (`update/release_notes`) aussi. | Le mur ne contourne pas ce droit : jauge pour un administrateur, explication sinon. Résumé de version lu dans l'attribut `release_summary`. |
| R2 | Pièces d'un aspirateur | `vacuum/get_segments` est réservé aux administrateurs. Le service `vacuum.clean_area` prend des identifiants de pièces de Home Assistant (`cleaning_area_id`). | Le serveur de Zellige donne au mur les pièces que la personne a associées à l'aspirateur dans Home Assistant ; à confirmer dans la documentation (source de cette association) avant la vague 5. Sans association : pas de choix de pièces. |
| R3 | Énergie | `energy/get_prefs` et `recorder/statistics_during_period` sont ouverts à tout compte ; seuls l'écriture et quelques diagnostics sont réservés. | Le mur les lit directement. Rien n'est recopié. |
| R4 | Prévisions, agenda, tâches, médias | `weather/subscribe_forecast`, `calendar/event/subscribe`, `todo/item/subscribe`, `media_player/browse_media` existent. | Lectures directes par le mur, abonnements libérés à la fermeture (B-19). Ce que fait déjà la 0.5.0 est repris. |
| R5 | Appareils rattachés (pages Réglages, Infos, segments) | Le mur ne lit pas les registres (décidé, `AGENTS.md`). | Nouvelle commande `zellige/device/get` (contracts). |
| R6 | Poids du mur | Le script compressé du mur pèse 79 ko sur un budget de 100 ko. La version ajoute une trentaine de pleins écrans, l'énergie et la barre : le budget sera dépassé. | Mesurer à chaque vague. Relevé à 160 ko de code et 260 ko en tout le 2026-12-25, avec une alerte à 144 ko (voir `specs/001-foundation/contracts/checks.md`). |
| R7 | Dépendances | Aucune nouvelle dépendance nécessaire : dessins en SVG et CSS, comme aujourd'hui. | Rien à demander. |
| R8 | Tables des domaines | Un test tient `domains.json` égal aux tableaux de `domaines.md`. | Chaque vague modifie les deux ensemble. |
| R9 | Capteurs en masse | Une installation compte des centaines de capteurs ; le catalogue les envoie déjà pour l'en-tête. | `find: hand`, sections repliées, jamais cochés d'avance ; essai de la recherche avec au moins 500 capteurs inventés. |
| R10 | Maquettes manquantes | Aucune maquette de case de capteur ni de détecteur. | Maquettes à dessiner et faire approuver avant la vague 7 (question 3). |

## Questions au mainteneur

1. **Poids de l'écran mural** : tranché le 2026-12-25 par le mainteneur : 160 ko de code, 260 ko en tout (comme l'éditeur), alerte à 144 ko.
2. **Mises à jour depuis le mur** : Home Assistant réserve l'installation aux administrateurs, et une tablette au mur tourne avec un compte ordinaire. Conseillé : la jauge seulement pour un administrateur, une explication sinon.
3. **Cases de capteurs** : elles n'ont pas été dessinées. Je propose des maquettes avant la vague 7.
